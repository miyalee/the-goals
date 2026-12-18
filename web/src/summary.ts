import type { CityScore, DemandPoint, HouseholdScore, MarketShare } from "../../api/src/types.ts";
import { buildDemandHistory, groupDemandPoints } from "./charts/demandTransforms.ts";
import type { DemandMonth } from "./charts/demandTransforms.ts";
import { cityName } from "./data.ts";

export type RankingMetric = "current2025" | "growthPct" | "stabilityScore";
const number = new Intl.NumberFormat("en-AU", { maximumFractionDigits: 1 });
export const scoreLabel = (value: number): string => value.toFixed(1);
export const demandLabel = (value: number): string => number.format(value);
export const growthLabel = (value: number): string => (value > 0 ? "+" : "") + value.toFixed(1) + "%";

// Keep metric formatting out of the ranking JSX; each metric keeps its own unit.
export function rankingValue(city: CityScore, metric: RankingMetric): string {
    switch (metric) {
        case "current2025":
            return demandLabel(city.current2025);
        case "growthPct":
            return growthLabel(city.growthPct);
        case "stabilityScore":
            return scoreLabel(city.stabilityScore);
    }
}

export function rankCities(cities: CityScore[], selectedIds: string[], metric: RankingMetric): CityScore[] {
    const selected = new Set(selectedIds);
    // filter returns a new array, so sorting never changes the shared API response.
    return cities.filter((city) => selected.has(city.cityId))
        .sort((a, b) => b[metric] - a[metric] || (a.cityId < b.cityId ? -1 : a.cityId > b.cityId ? 1 : 0));
}

// Preserve the API's ordering and values; selection never changes normalization.
export function selectedHousehold(scores: HouseholdScore[], selectedIds: string[]): HouseholdScore[] {
    const selected = new Set(selectedIds);
    return scores.filter((city) => selected.has(city.cityId));
}

export function demandChangeExplanation(growthPct: number): string {
    if (growthPct === 0) {
        return "Average monthly demand in 2025 was about the same as in 2019.";
    }
    return "Average monthly demand in 2025 was " + Math.abs(growthPct).toFixed(1) + "% "
        + (growthPct > 0 ? "higher" : "lower") + " than in 2019.";
}

export function memberInsight(ranked: CityScore[], metric: RankingMetric): string {
    const best = ranked[0];
    if (!best) {
        return "Choose a city to compare.";
    }
    const ties = ranked.filter((city) => city[metric] === best[metric]).length;
    const name = cityName(best.cityId);
    if (metric === "stabilityScore") {
        const lead = name + " scores " + scoreLabel(best.stabilityScore) + "/100 for stability.";
        const meaning = best.stabilityScore === 100
            ? " This is the top end of the eight-city comparison, suggesting comparatively steadier historical demand."
            : best.stabilityScore === 0
                ? " This is the lower end of the eight-city comparison, suggesting comparatively more variable historical demand."
                : " Higher scores indicate relatively steadier historical demand.";
        const tie = ties > 1 ? " " + ties + " selected cities share this top score." : "";
        return lead + meaning + tie + " " + demandChangeExplanation(best.growthPct);
    }
    const tie = ties > 1 ? ties + " selected cities share the top value. " : "";
    if (metric === "current2025") {
        return tie + name + " averaged " + demandLabel(best.current2025) + " in monthly hiring demand in 2025. " + demandChangeExplanation(best.growthPct);
    }
    return tie + "For " + name + ", " + demandChangeExplanation(best.growthPct).replace("Average", "average")
        + " Its 2025 monthly average was " + demandLabel(best.current2025) + ".";
}

export function householdInsight(ranked: HouseholdScore[]): string {
    const first = ranked[0];
    if (!first) {
        return "Choose a city to compare.";
    }
    if (ranked.length === 1) {
        return "One city selected; no other city to compare.";
    }
    const ties = ranked.filter((city) => city.score === first.score).length;
    if (ties > 1) {
        return ties + " cities share the top score of " + scoreLabel(first.score) + ".";
    }
    const second = ranked[1];
    const gap = Math.round((first.score - second.score) * 10) / 10;
    return cityName(first.cityId) + " leads " + cityName(second.cityId) + " by " + scoreLabel(gap) + " points.";
}

export type DemandTrendCity = {
    cityId: string;
    average: number;
    growthPct: number | null;
};

export type DemandHistoryCity = {
    cityId: string;
    index: number;
};

function rankSelected<T extends { cityId: string }>(cities: T[], selectedIds: string[], value: (city: T) => number): T[] {
    const selected = new Set(selectedIds);
    const unique = new Map<string, T>();
    for (const city of cities) {
        if (selected.has(city.cityId) && !unique.has(city.cityId) && Number.isFinite(value(city))) {
            unique.set(city.cityId, city);
        }
    }
    return [...unique.values()].sort((a, b) => value(b) - value(a) || a.cityId.localeCompare(b.cityId));
}

export function rankMarketShares(cities: MarketShare[], selectedIds: string[]): MarketShare[] {
    // Keep the API's eight-city denominator; choosing fewer cities only shortens this list.
    return rankSelected(cities.filter((city) => city.share >= 0 && city.share <= 100 && Number.isFinite(city.growthPct)),
        selectedIds, (city) => city.share);
}

function annualMean(points: DemandMonth[], year: string): number | null {
    const months = points.filter((point) => point.month.startsWith(`${year}-`));
    if (months.length !== 12 || months.some((point) => point.value === null)) {
        return null;
    }
    const average = months.reduce((sum, point) => sum + point.value!, 0) / 12;
    return Number.isFinite(average) ? average : null;
}

export function rankDemandTrends(points: DemandPoint[], selectedIds: string[]): DemandTrendCity[] {
    const cities = groupDemandPoints(points).flatMap(({ cityId, points: months }): DemandTrendCity[] => {
        const average = annualMean(months, "2025");
        if (average === null) {
            return [];
        }
        const baseline = annualMean(months, "2019");
        const growth = baseline !== null && baseline > 0 ? (average / baseline - 1) * 100 : null;
        return [{ cityId, average, growthPct: growth !== null && Number.isFinite(growth) ? growth : null }];
    });
    return rankSelected(cities, selectedIds, (city) => city.average);
}

export function rankDemandHistory(points: DemandPoint[], selectedIds: string[]): DemandHistoryCity[] {
    // Reuse the heatmap calculation so the summary has the same full 12-month window and exact 2019 baseline.
    const cities = buildDemandHistory(points).flatMap(({ cityId, cells }): DemandHistoryCity[] => {
        const latest = cells.find((cell) => cell.month === "2025-12");
        return latest?.index !== null && latest?.index !== undefined ? [{ cityId, index: latest.index }] : [];
    });
    return rankSelected(cities, selectedIds, (city) => city.index);
}

function tieExplanation<T>(ranked: T[], value: (city: T) => number): string {
    const ties = ranked.filter((city) => value(city) === value(ranked[0])).length;
    return ties > 1 ? ` ${ties} selected cities share this top value.` : "";
}

export function marketShareInsight(ranked: MarketShare[]): string {
    const best = ranked[0];
    if (!best) {
        return "No market-share data is available for these cities.";
    }
    return `${cityName(best.cityId)} represents ${scoreLabel(best.share)}% of this occupation's eight-city demand in 2015–2025. `
        + demandChangeExplanation(best.growthPct) + tieExplanation(ranked, (city) => city.share);
}

export function demandTrendInsight(ranked: DemandTrendCity[]): string {
    const best = ranked[0];
    if (!best) {
        return "No complete 2025 demand series is available for these cities.";
    }
    const change = best.growthPct === null ? " A complete 2019 baseline is unavailable."
        : " " + demandChangeExplanation(Math.round(best.growthPct * 10) / 10);
    return `${cityName(best.cityId)} averaged ${demandLabel(best.average)} in monthly hiring demand in 2025.`
        + change + tieExplanation(ranked, (city) => city.average);
}

export function demandHistoryInsight(ranked: DemandHistoryCity[]): string {
    const best = ranked[0];
    if (!best) {
        return "A complete 2019 baseline and 2025 series are needed for this comparison.";
    }
    const change = Math.round((best.index - 100) * 10) / 10;
    const comparison = change === 0 ? "about level with" : `about ${scoreLabel(Math.abs(change))}% ${change > 0 ? "above" : "below"}`;
    return `${cityName(best.cityId)} has a December 2025 index of ${scoreLabel(best.index)}: its 12-month average was ${comparison} its 2019 monthly average.`
        + tieExplanation(ranked, (city) => city.index);
}
