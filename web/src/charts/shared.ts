import type { DemandResponse, MarketShareResponse, MemberScores } from "../../../api/src/types.ts";
export { cityName } from "../data.ts";

export type ChartMember = MemberScores & { id: string; name: string };
export type DemandMember = ChartMember & { demand: DemandResponse };
export type MarketMember = ChartMember & { market: MarketShareResponse };

export const formatDemand = new Intl.NumberFormat("en-AU", { maximumFractionDigits: 1 });
const monthFormat = new Intl.DateTimeFormat("en-AU", { month: "short", year: "numeric", timeZone: "UTC" });
export function formatMonth(month: string): string {
    return monthFormat.format(new Date(`${month}-01T00:00:00Z`));
}
