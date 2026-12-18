import type { CityMetrics, CityScore, HouseholdScore } from "./types.ts";

function round1(value: number): number {
    return Math.round(value * 10) / 10;
}

// Normalise different units to 0–100; equal values all receive a neutral score of 50.
function normalizeScores(values: number[]): number[] {
    const min = Math.min(...values);
    const max = Math.max(...values);

    return values.map((value) => (max === min ? 50 : (100 * (value - min)) / (max - min)));
}

// Pure calculation: no database access or input mutation, so it can be tested independently.
// Pass all cities for one occupation; filter after scoring to keep individual city scores stable.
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
    // Negate CV before normalising so lower variation produces a higher stability score.
    const stabilityScores = normalizeScores(metrics.map((metric) => -metric.cv));

    // Average the unrounded component scores before rounding to avoid accumulating rounding error.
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

// Match members by cityId so different array orders cannot mix scores from different cities.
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

    // Use the lowest member score as the shared fit; a single member retains their own score.
    const scores = cityIds.map((cityId) => ({
        cityId,
        score: Math.min(...byMember.map((member) => member.get(cityId)!)),
    }));
    // Break display-order ties by cityId; rank is a list position, not a claim of different scores.
    scores.sort((a, b) => b.score - a.score || (a.cityId < b.cityId ? -1 : a.cityId > b.cityId ? 1 : 0));

    return scores.map((city, i) => ({ ...city, rank: i + 1 }));
}
