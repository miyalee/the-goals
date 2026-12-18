import { scoreCities } from "./scores.ts";
import type { CityMetrics, DemandPoint, MarketShare } from "./types.ts";

// LEFT JOIN queries preserve cities with missing data so they cannot silently disappear.
export type DemandRow = { cityId: string; month: string | null; value: number | null };
export type DemandMean = { cityId: string; meanDemand: number | null; months: number };

const MONTH_COUNT = 11 * 12;
const MONTH_PATTERN = /^(201[5-9]|202[0-5])-(0[1-9]|1[0-2])$/;

export function demandPoints(rows: DemandRow[]): DemandPoint[] {
    const monthsByCity = new Map<string, Set<string>>();
    const points = rows.map((row) => {
        if (
            row.month === null || !MONTH_PATTERN.test(row.month) ||
            row.value === null || !Number.isFinite(row.value) || row.value < 0
        ) {
            throw new Error("Demand requires a valid month and finite non-negative value");
        }
        const months = monthsByCity.get(row.cityId) ?? new Set<string>();
        if (months.has(row.month)) {
            throw new Error("Duplicate demand month");
        }
        months.add(row.month);
        monthsByCity.set(row.cityId, months);
        return { cityId: row.cityId, month: row.month, value: row.value };
    });
    if (points.length === 0 || [...monthsByCity.values()].some((months) => months.size !== MONTH_COUNT)) {
        throw new Error("Demand requires all 132 months per city from 2015 through 2025");
    }
    return points;
}

export function marketShares(means: DemandMean[], metrics: CityMetrics[]): MarketShare[] {
    const cityIds = new Set<string>();
    for (const row of means) {
        if (cityIds.has(row.cityId)) {
            throw new Error("Duplicate demand mean");
        }
        if (
            row.months !== MONTH_COUNT || row.meanDemand === null ||
            !Number.isFinite(row.meanDemand) || row.meanDemand < 0
        ) {
            throw new Error("Market share requires 132 months of finite non-negative demand per city");
        }
        cityIds.add(row.cityId);
    }
    const total = means.reduce((sum, row) => sum + row.meanDemand!, 0);
    if (!Number.isFinite(total) || total <= 0) {
        throw new Error("Market share requires a positive finite total demand");
    }

    // Score all cities first, then join by ID; query order must never change a city's growth.
    const scoreByCity = new Map(scoreCities(metrics).map((score) => [score.cityId, score]));
    if (scoreByCity.size !== cityIds.size || means.some((row) => !scoreByCity.has(row.cityId))) {
        throw new Error("Market share requires matching metrics for every city");
    }
    return means.map((row) => {
        const growthPct = scoreByCity.get(row.cityId)!.growthPct;
        if (!Number.isFinite(growthPct)) {
            throw new Error("Market share growth must be finite");
        }
        return {
            cityId: row.cityId,
            share: Math.round((row.meanDemand! / total) * 1000) / 10,
            growthPct,
        };
    });
}
