import type { CityMetrics, CityScore, HouseholdScore } from "./types.ts";

function round1(value: number): number {
    return Math.round(value * 10) / 10;
}

// Equal values carry no ranking information, so give every city a neutral 50.
function scale(values: number[]): number[] {
    const min = Math.min(...values);
    const max = Math.max(...values);

    return values.map((value) => (max === min ? 50 : (100 * (value - min)) / (max - min)));
}

// Always pass all candidate cities for one occupation; filter only after scoring.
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

    const growth = metrics.map((m) => (m.current2025 - m.baseline2019) / m.baseline2019);
    if (growth.some((value) => !Number.isFinite(value))) {
        throw new Error("Growth must be finite");
    }

    const currentScores = scale(metrics.map((m) => m.current2025));
    const growthScores = scale(growth);
    const stabilityScores = scale(metrics.map((m) => -m.cv));

    return metrics.map((m, i) => ({
        cityId: m.cityId,
        current2025: round1(m.current2025),
        baseline2019: round1(m.baseline2019),
        growthPct: round1(100 * growth[i]),
        cv: Math.round(m.cv * 1000) / 1000,
        currentScore: round1(currentScores[i]),
        growthScore: round1(growthScores[i]),
        stabilityScore: round1(stabilityScores[i]),
        sustainabilityScore: round1((currentScores[i] + growthScores[i] + stabilityScores[i]) / 3),
    }));
}

// Match by city ID so member array order cannot mix scores from different cities.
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

    const scores = cityIds.map((cityId) => ({
        cityId,
        score: Math.min(...byMember.map((member) => member.get(cityId)!)),
    }));
    // Ties use city ID for a deterministic display order; rank is a list position.
    scores.sort((a, b) => b.score - a.score || (a.cityId < b.cityId ? -1 : a.cityId > b.cityId ? 1 : 0));

    return scores.map((city, i) => ({ ...city, rank: i + 1 }));
}
