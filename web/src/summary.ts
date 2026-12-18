import type { CityScore, HouseholdScore } from "../../api/src/types.ts";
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
