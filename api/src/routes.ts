import { Router } from "express";
import { z } from "zod";
import { pool } from "./db.ts";
import { householdScores, scoreCities } from "./scores.ts";
import type { City, CityMetrics, MemberScores, Occupation, ScoresResponse } from "./types.ts";

export const routes = Router();

// Liveness only: this does not check the database connection.
routes.get("/health", (_req, res) => {
    res.json({ ok: true });
});

routes.get("/cities", async (_req, res) => {
    const result = await pool.query<City>("SELECT id, name, state, lat, lng FROM cities ORDER BY name");
    res.json(result.rows);
});

routes.get("/occupations", async (_req, res) => {
    const result = await pool.query<Occupation>("SELECT code, title FROM occupations ORDER BY title");
    res.json(result.rows);
});

// Aggregate all cities; user-selected cities must not change the score scale.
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
    occupations: z.string()
        .transform((value) => value.split(",").map((code) => code.trim()))
        .pipe(z.array(z.string().min(1).max(16)).min(1).max(2)),
});

routes.get("/scores", async (req, res) => {
    const query = scoresQuery.safeParse(req.query);
    if (!query.success) {
        res.status(400).json({ error: "occupations must be 1–2 comma-separated ANZSCO codes" });
        return;
    }

    const members: MemberScores[] = [];
    for (const code of query.data.occupations) {
        const occupation = await pool.query<Occupation>("SELECT code, title FROM occupations WHERE code = $1", [code]);
        if (occupation.rows.length === 0) {
            res.status(404).json({ error: `Unknown occupation code: ${code}` });
            return;
        }

        const metrics = await pool.query<CityMetrics>(METRICS_SQL, [code]);
        if (metrics.rows.length === 0) {
            throw new Error("Occupation has no demand data");
        }
        members.push({ occupation: occupation.rows[0], cities: scoreCities(metrics.rows) });
    }

    const response: ScoresResponse = {
        members,
        household: householdScores(members.map((member) => member.cities)),
    };
    res.json(response);
});
