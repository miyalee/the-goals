import { Router } from "express";
import { z } from "zod";
import { pool } from "./db.ts";
import { householdScores, scoreCities } from "./scores.ts";
import type { City, CityMetrics, MemberScores, Occupation, ScoresResponse } from "./types.ts";

export const routes = Router();

// 只检查 API 进程能否响应，不查询数据库；数据库是否可用需另测业务接口。
routes.get("/health", (_req, res) => {
    res.json({ ok: true });
});

routes.get("/cities", async (_req, res) => {
    // query 的泛型描述行的 TypeScript 类型，实际查询结果在 result.rows 中。
    const result = await pool.query<City>("SELECT id, name, state, lat, lng FROM cities ORDER BY name");
    res.json(result.rows);
});

routes.get("/occupations", async (_req, res) => {
    const result = await pool.query<Occupation>("SELECT code, title FROM occupations ORDER BY title");
    res.json(result.rows);
});

// 每个职业先汇总全部八城，再算分；前端勾选城市不参与 SQL 或归一化。
// GROUP BY 合并同城月份，FILTER 分别选出 2025 与 2019 的月均值。
// CV = 样本标准差 / 均值，越小表示相对波动越小；NULLIF 避免除零。
// 数据含 2026 年，但当前评分统一截止 2025-12，防止混入不完整年度。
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
    // URL 中的 "2H,26" → ["2H", "26"]；允许 1–2 人，同职业可重复。
    occupations: z.string()
        .transform((value) => value.split(",").map((code) => code.trim()))
        .pipe(z.array(z.string().min(1).max(16)).min(1).max(2)),
});

routes.get("/scores", async (req, res) => {
    // 1. 校验外部输入。格式错误返回 400；return 避免继续查询和重复响应。
    const query = scoresQuery.safeParse(req.query);
    if (!query.success) {
        res.status(400).json({ error: "occupations must be 1–2 comma-separated ANZSCO codes" });
        return;
    }

    const members: MemberScores[] = [];
    // 2. 按请求顺序查询和计算，返回成员顺序必须与前端成员一致。
    for (const code of query.data.occupations) {
        // $1 的值通过参数数组单独传入，不把用户输入拼接进 SQL。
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

    // 3. 合并家庭排名并返回 JSON。res.json 会设置 JSON 类型并结束响应。
    const response: ScoresResponse = {
        members,
        household: householdScores(members.map((member) => member.cities)),
    };
    res.json(response);
});
