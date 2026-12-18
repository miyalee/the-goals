import type { DemandPoint } from "../../../api/src/types.ts";

export type DemandMonth = { month: string; value: number | null };
export type DemandSeries = { cityId: string; points: DemandMonth[] };
export type HistoryCell = {
    month: string;
    index: number | null;
    average: number | null;
};
export type HistorySeries = {
    cityId: string;
    baseline: number | null;
    cells: HistoryCell[];
};

function monthNumber(month: string): number | null {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
        return null;
    }
    return Number(month.slice(0, 4)) * 12 + Number(month.slice(5)) - 1;
}

export function calendarMonths(start: string, end: string): string[] {
    const first = monthNumber(start);
    const last = monthNumber(end);
    if (first === null || last === null || first > last) {
        return [];
    }
    return Array.from({ length: last - first + 1 }, (_, index) => {
        const month = first + index;
        return `${Math.floor(month / 12)}-${String(month % 12 + 1).padStart(2, "0")}`;
    });
}

export const DEMAND_MONTHS = calendarMonths("2015-01", "2025-12");
export const HISTORY_MONTHS = calendarMonths("2019-01", "2025-12");

export function groupDemandPoints(points: DemandPoint[]): DemandSeries[] {
    const byCity = new Map<string, Map<string, number>>();
    for (const point of points) {
        if (!point.cityId || monthNumber(point.month) === null || point.month < "2015-01" || point.month > "2025-12"
            || !Number.isFinite(point.value) || point.value < 0) {
            continue;
        }
        const months = byCity.get(point.cityId) ?? new Map<string, number>();
        months.set(point.month, point.value);
        byCity.set(point.cityId, months);
    }
    // Explicit missing months break line paths instead of connecting across unknown data.
    return [...byCity.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([cityId, months]) => ({
        cityId,
        points: DEMAND_MONTHS.map((month) => ({ month, value: months.get(month) ?? null })),
    }));
}

export function buildDemandHistory(points: DemandPoint[]): HistorySeries[] {
    return groupDemandPoints(points).map(({ cityId, points: months }) => {
        const baselineMonths = months.filter((point) => point.month.startsWith("2019-"));
        const hasBaseline = baselineMonths.length === 12 && baselineMonths.every((point) => point.value !== null);
        // Scores round their annual means; calculate the index from the original monthly data.
        const baselineMean = hasBaseline ? baselineMonths.reduce((sum, point) => sum + point.value!, 0) / 12 : 0;
        const baseline = baselineMean > 0 ? baselineMean : null;
        const cells = months.flatMap((point, index): HistoryCell[] => {
            if (point.month < "2019-01") {
                return [];
            }
            // Include preceding 2018 months so January 2019 also has a full trailing year.
            const window = months.slice(index - 11, index + 1);
            const complete = window.length === 12 && window.every((month) => month.value !== null);
            const average = complete ? window.reduce((sum, month) => sum + month.value!, 0) / 12 : null;
            return [{ month: point.month, average, index: average !== null && baseline !== null ? average / baseline * 100 : null }];
        });
        return { cityId, baseline, cells };
    });
}
