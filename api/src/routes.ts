import { Router } from "express";
import { z } from "zod";
import { pool } from "./db.ts";
import { householdScores, scoreCities } from "./scores.ts";
import type { City, CityMetrics, MemberScores, Occupation, ScoresResponse } from "./types.ts";

export const routes = Router();

// Check process liveness only; use a data endpoint to verify database access.
routes.get("/health", (_req, res) => {
    res.json({ ok: true });
});

routes.get("/cities", async (_req, res) => {
    // The generic describes each row; result.rows contains the query results.
    const result = await pool.query<City>("SELECT id, name, state, lat, lng FROM cities ORDER BY name");
    res.json(result.rows);
});

routes.get("/occupations", async (_req, res) => {
    const result = await pool.query<Occupation>("SELECT code, title FROM occupations ORDER BY title");
    res.json(result.rows);
});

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
        // Pass user input separately as the $1 parameter instead of interpolating it into SQL.
        const occupationResult = await pool.query<Occupation>(
            "SELECT code, title FROM occupations WHERE code = $1",
            [code],
        );
        const occupation = occupationResult.rows[0];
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
    res.json(response);
});
