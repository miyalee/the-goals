import { Router } from "express";
import { z } from "zod";
import { pool } from "./db.ts";
import { demandPoints, marketShares } from "./demand.ts";
import type { DemandMean, DemandRow } from "./demand.ts";
import { householdScores, scoreCities } from "./scores.ts";
import type { City, CityMetrics, DemandResponse, MarketShareResponse, MemberScores, Occupation, ScoresResponse } from "./types.ts";

export const routes = Router();

// Public data can remain cached for one day. Dataset or scoring changes must ship with a
// changed frontend data-version query parameter, or wait out this TTL before expecting fresh results.
const PUBLIC_CACHE = "public, max-age=86400";

// Check process liveness only; use a data endpoint to verify database access.
routes.get("/health", (_req, res) => {
    res.json({ ok: true });
});

routes.get("/cities", async (_req, res) => {
    // The generic describes each row; result.rows contains the query results.
    const result = await pool.query<City>("SELECT id, name, state, lat, lng FROM cities ORDER BY name");
    res.set("Cache-Control", PUBLIC_CACHE).json(result.rows);
});

routes.get("/occupations", async (_req, res) => {
    const result = await pool.query<Occupation>("SELECT code, title FROM occupations ORDER BY title");
    res.set("Cache-Control", PUBLIC_CACHE).json(result.rows);
});

async function findOccupation(code: string): Promise<Occupation | undefined> {
    // Pass user input separately as the $1 parameter instead of interpolating it into SQL.
    const result = await pool.query<Occupation>(
        "SELECT code, title FROM occupations WHERE code = $1",
        [code],
    );
    return result.rows[0];
}

// Aggregate all eight cities per occupation; frontend selection does not affect queries or normalisation.
// GROUP BY combines months per city; FILTER selects the 2025 and 2019 monthly averages.
// CV is sample standard deviation / mean; lower means less relative variation. NULLIF avoids division by zero.
// Scores end at December 2025 so the incomplete 2026 year does not affect comparisons.
const METRICS_SQL = `
    SELECT
        city_id AS "cityId",
        AVG(value) FILTER (WHERE month >= '2025-01-01' AND month < '2026-01-01') AS "current2025",
        AVG(value) FILTER (WHERE month >= '2019-01-01' AND month < '2020-01-01') AS "baseline2019",
        STDDEV_SAMP(value) FILTER (WHERE month < '2026-01-01')
            / NULLIF(AVG(value) FILTER (WHERE month < '2026-01-01'), 0) AS cv
    FROM demand
    WHERE occupation_code = $1
    GROUP BY city_id
    ORDER BY city_id
`;

const scoresQuery = z.object({
    // Parse "2H,26" into ["2H", "26"]; allow one or two members, including duplicate occupations.
    occupations: z.string()
        .transform((value) => value.split(",").map((code) => code.trim()))
        .pipe(z.array(z.string().min(1).max(16)).min(1).max(2)),
});

routes.get("/scores", async (req, res) => {
    // 1. Validate input. Return 400 for malformed queries and stop before accessing the database.
    const query = scoresQuery.safeParse(req.query);
    if (!query.success) {
        res.status(400).json({ error: "occupations must be 1–2 comma-separated ANZSCO codes" });
        return;
    }

    const members: MemberScores[] = [];
    // 2. Query and score in request order to preserve the frontend member order.
    for (const code of query.data.occupations) {
        const occupation = await findOccupation(code);
        if (!occupation) {
            res.status(404).json({ error: `Unknown occupation code: ${code}` });
            return;
        }

        const metrics = await pool.query<CityMetrics>(METRICS_SQL, [code]);
        if (metrics.rows.length === 0) {
            throw new Error("Occupation has no demand data");
        }
        members.push({ occupation, cities: scoreCities(metrics.rows) });
    }

    // 3. Combine household scores; res.json sets the content type and sends the response.
    const response: ScoresResponse = {
        members,
        household: householdScores(members.map((member) => member.cities)),
    };
    res.set("Cache-Control", PUBLIC_CACHE).json(response);
});

const occupationQuery = z.object({
    occupation: z.string().trim().min(1).max(16).refine((code) => !code.includes(",")),
});

// Include every configured city, even if a later import accidentally omits its series.
// Keeping the date conditions in ON preserves those missing rows for validation.
const DEMAND_SQL = `
    SELECT c.id AS "cityId", to_char(d.month, 'YYYY-MM') AS month, d.value
    FROM cities c
    LEFT JOIN demand d ON d.city_id = c.id AND d.occupation_code = $1
        AND d.month >= '2015-01-01' AND d.month < '2026-01-01'
    ORDER BY c.id, d.month
`;

routes.get("/demand", async (req, res) => {
    const query = occupationQuery.safeParse(req.query);
    if (!query.success) {
        res.status(400).json({ error: "occupation must be one ANZSCO code of 1–16 characters" });
        return;
    }
    const occupation = await findOccupation(query.data.occupation);
    if (!occupation) {
        res.status(404).json({ error: `Unknown occupation code: ${query.data.occupation}` });
        return;
    }
    const result = await pool.query<DemandRow>(DEMAND_SQL, [occupation.code]);
    const response: DemandResponse = { occupation, points: demandPoints(result.rows) };
    res.set("Cache-Control", PUBLIC_CACHE).json(response);
});

const SHARE_SQL = `
    SELECT c.id AS "cityId", AVG(d.value) AS "meanDemand", COUNT(d.month)::int AS months
    FROM cities c
    LEFT JOIN demand d ON d.city_id = c.id AND d.occupation_code = $1
        AND d.month >= '2015-01-01' AND d.month < '2026-01-01'
    GROUP BY c.id
    ORDER BY c.id
`;

routes.get("/market-share", async (req, res) => {
    const query = occupationQuery.safeParse(req.query);
    if (!query.success) {
        res.status(400).json({ error: "occupation must be one ANZSCO code of 1–16 characters" });
        return;
    }
    const occupation = await findOccupation(query.data.occupation);
    if (!occupation) {
        res.status(404).json({ error: `Unknown occupation code: ${query.data.occupation}` });
        return;
    }
    // These independent read-only queries share the pool and can run concurrently.
    const [means, metrics] = await Promise.all([
        pool.query<DemandMean>(SHARE_SQL, [occupation.code]),
        pool.query<CityMetrics>(METRICS_SQL, [occupation.code]),
    ]);
    const response: MarketShareResponse = { occupation, cities: marketShares(means.rows, metrics.rows) };
    res.set("Cache-Control", PUBLIC_CACHE).json(response);
});
