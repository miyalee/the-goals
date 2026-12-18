import type { CityMetrics, CityScore, HouseholdScore } from "./types.ts";

function round1(value: number): number {
    return Math.round(value * 10) / 10;
}

// min-max 把不同单位统一到 0–100；全相等时无法区分高低，统一给中性 50 分。
function normalizeScores(values: number[]): number[] {
    const min = Math.min(...values);
    const max = Math.max(...values);

    return values.map((value) => (max === min ? 50 : (100 * (value - min)) / (max - min)));
}

// 纯函数：只用传入数据计算，不查询数据库、不修改输入，方便独立测试。
// 必须传一个职业的全部候选城市；先算分再过滤，才能保持同城同职业的分数稳定。
export function scoreCities(metrics: CityMetrics[]): CityScore[] {
    const cityIds = new Set<string>();
    for (const metric of metrics) {
        if (cityIds.has(metric.cityId)) {
            throw new Error("Duplicate city metrics");
        }
        if (
            !Number.isFinite(metric.current2025) || metric.current2025 < 0 ||
            !Number.isFinite(metric.baseline2019) || metric.baseline2019 <= 0 ||
            !Number.isFinite(metric.cv) || metric.cv < 0
        ) {
            throw new Error("Scoring requires finite demand, a positive baseline and non-negative CV");
        }
        cityIds.add(metric.cityId);
    }

    const growth = metrics.map((metric) => (metric.current2025 - metric.baseline2019) / metric.baseline2019);
    if (growth.some((value) => !Number.isFinite(value))) {
        throw new Error("Growth must be finite");
    }

    const currentScores = normalizeScores(metrics.map((metric) => metric.current2025));
    const growthScores = normalizeScores(growth);
    // CV 越小越稳定，取负数后再归一化，使更稳定的城市得分更高。
    const stabilityScores = normalizeScores(metrics.map((metric) => -metric.cv));

    // 先用未舍入的三项分数求均值，最后才保留一位小数，避免累计舍入误差。
    return metrics.map((metric, index) => ({
        cityId: metric.cityId,
        current2025: round1(metric.current2025),
        baseline2019: round1(metric.baseline2019),
        growthPct: round1(100 * growth[index]),
        cv: Math.round(metric.cv * 1000) / 1000,
        currentScore: round1(currentScores[index]),
        growthScore: round1(growthScores[index]),
        stabilityScore: round1(stabilityScores[index]),
        sustainabilityScore: round1((currentScores[index] + growthScores[index] + stabilityScores[index]) / 3),
    }));
}

// 按 cityId 对齐成员分数，避免城市数组顺序不同导致张冠李戴。
export function householdScores(members: CityScore[][]): HouseholdScore[] {
    if (members.length === 0) {
        return [];
    }

    const byMember = members.map((cities) => {
        const scores = new Map<string, number>();
        for (const city of cities) {
            if (scores.has(city.cityId)) {
                throw new Error("Duplicate city scores");
            }
            if (!Number.isFinite(city.sustainabilityScore) || city.sustainabilityScore < 0 || city.sustainabilityScore > 100) {
                throw new Error("City scores must be between 0 and 100");
            }
            scores.set(city.cityId, city.sustainabilityScore);
        }
        return scores;
    });
    const cityIds = [...byMember[0].keys()];
    if (byMember.some((scores) => scores.size !== cityIds.length || cityIds.some((id) => !scores.has(id)))) {
        throw new Error("All members must have scores for the same cities");
    }

    // 家庭分采用成员中的最低综合分，兼顾较弱的一方；单人时就是自己的分数。
    const scores = cityIds.map((cityId) => ({
        cityId,
        score: Math.min(...byMember.map((member) => member.get(cityId)!)),
    }));
    // 同分用 cityId 固定顺序；rank 是展示位次，不代表打破了数值上的并列。
    scores.sort((a, b) => b.score - a.score || (a.cityId < b.cityId ? -1 : a.cityId > b.cityId ? 1 : 0));

    return scores.map((city, i) => ({ ...city, rank: i + 1 }));
}
