import TruncatedText from "./TruncatedText.tsx";
import type { CSSProperties } from "react";
import type { DemandResponse, MarketShareResponse, ScoresResponse } from "../../../api/src/types.ts";
import type { SummaryBlock as Block } from "../data.ts";
import { CITIES, cityName } from "../data.ts";
import { useAnalysis } from "../state/AnalysisContext.tsx";
import { memberColor } from "../charts/memberColors.ts";
import {
    demandHistoryInsight, demandLabel, demandTrendInsight, householdInsight, marketShareInsight, memberInsight,
    rankCities, rankDemandHistory, rankDemandTrends, rankMarketShares, rankingValue, scoreLabel, selectedHousehold,
} from "../summary.ts";
import { ICONS } from "../assets.ts";
import { Avatar } from "./common.tsx";

function CityOverview() {
    const { selectedCityIds } = useAnalysis();
    return (
        <div className="summary__group">
            <p className="bullets__lead">You've selected {selectedCityIds.length === CITIES.length ? "all " : ""}<strong>{selectedCityIds.length} candidate {selectedCityIds.length === 1 ? "city" : "cities"}</strong>.</p>
            <div className="city-tags">
                {selectedCityIds.map((id) => <span className="city-tag" key={id}>{cityName(id)}</span>)}
            </div>
            <p className="summary-insight">Compare demand, growth and stability for your selected occupations.</p>
        </div>
    );
}

function Rankings({ block, scores }: { block: Extract<Block, { type: "rankings" }>; scores: ScoresResponse }) {
    const { members, selectedCityIds } = useAnalysis();
    // Scores already cover all eight cities; selection only filters the display.
    const views = members.map((member, index) => ({
        member,
        index,
        cities: rankCities(scores.members[index]?.cities ?? [], selectedCityIds, block.metric),
    }));
    return (
        <div className="live-summary">
            <div className="live-summary__heading">
                <h3>{block.title}</h3>
                <span>{block.unit}</span>
            </div>
            <div className="live-rankings">
                {views.map(({ member, index, cities }) => (
                    <section className="live-rankings__member" style={{ "--member-color": memberColor(index) } as CSSProperties} key={member.id} aria-label={member.name + " " + block.title}>
                        <div className="live-rankings__identity">
                            <Avatar memberId={member.id} size={23} />
                            <strong>{member.name}</strong>
                            <span className="live-rankings__dot" />
                        </div>
                        <TruncatedText className="live-rankings__occupation" text={member.occupation.title} />
                        <ol className="live-rankings__list">
                            {cities.slice(0, 4).map((city, rank) => (
                                <li key={city.cityId}>
                                    <span className="live-rankings__position">{rank + 1}</span>
                                    <TruncatedText className="live-rankings__city" text={cityName(city.cityId)} />
                                    <strong className="live-rankings__value">{rankingValue(city, block.metric)}</strong>
                                </li>
                            ))}
                        </ol>
                    </section>
                ))}
            </div>
            <div className="summary-insights" aria-label="Chart explanation and examples">
                {block.metric === "stabilityScore" && (
                    <section className="summary-reading" aria-label="How to read this chart">
                        <h4>How to read this chart</h4>
                        <p><strong>Horizontal · Growth.</strong> Change in average monthly hiring demand from 2019 to 2025. Right of zero means higher demand; left means lower demand.</p>
                        <p><strong>Vertical · Stability.</strong> How consistently hiring demand behaved from May 2010 to December 2025. Higher scores suggest smaller fluctuations relative to average demand, compared with the same occupation across all eight cities.</p>
                        <p className="summary-reading__context">These describe past demand patterns, not a forecast of job security.</p>
                    </section>
                )}
                {views.map(({ member, index, cities }) => (
                    <div className="summary-insights__item" style={{ "--member-color": memberColor(index) } as CSSProperties} key={member.id}>
                        <span className="summary-insights__name">{member.name}</span>
                        <p>{memberInsight(cities, block.metric)}</p>
                    </div>
                ))}
            </div>
        </div>
    );
}

function Household({ scores, recommendation }: { scores: ScoresResponse; recommendation: boolean }) {
    const { members, selectedCityIds } = useAnalysis();
    const ranked = selectedHousehold(scores.household, selectedCityIds);
    const winner = ranked[0];
    if (!winner) {
        return <p className="summary-insight">Choose at least one city to compare.</p>;
    }
    const leaders = ranked.filter((city) => city.score === winner.score);
    const medals = [ICONS.medalFirst, ICONS.medalSecond, ICONS.medalThird];
    return (
        <div className="live-summary">
            <div className="live-summary__heading">
                <h3>{recommendation ? "Your shortlist" : members.length === 1 ? "City fit" : "Shared city fit"}</h3>
                <span>{selectedCityIds.length} selected {selectedCityIds.length === 1 ? "city" : "cities"}</span>
            </div>
            {recommendation && (
                <div className="recommendation-lead">
                    <span>{leaders.length > 1 ? "Joint leaders" : members.length > 1 ? "Best shared fit" : "Best fit"}</span>
                    <strong><TruncatedText text={leaders.map((city) => cityName(city.cityId)).join(" · ")} /></strong>
                    <p>{scoreLabel(winner.score)}<span> / 100</span></p>
                </div>
            )}
            <ol
                className={recommendation ? "live-medals" : "live-rankings__list live-rankings__list--household"}
                aria-label="Selected city ranking"
                style={recommendation ? undefined : { "--member-color": members.length === 1 ? memberColor(0) : "#8b72cf" } as CSSProperties}
            >
                {ranked.slice(0, 3).map((city, index) => (
                    <li key={city.cityId} className={recommendation && index === 0 ? "is-first" : ""}>
                        {recommendation
                            ? <img src={medals[index]} alt={"Position " + (index + 1)} />
                            : <span className="live-rankings__position">{index + 1}</span>}
                        <TruncatedText className={recommendation ? "live-medals__city" : "live-rankings__city"} text={cityName(city.cityId)} />
                        <strong className={recommendation ? undefined : "live-rankings__value"}>{scoreLabel(city.score)}</strong>
                    </li>
                ))}
            </ol>
            <p className="summary-insight">{householdInsight(ranked)}</p>
            <div className="score-breakdown">
                <h4><TruncatedText text={cityName(winner.cityId) + " · member scores"} /></h4>
                {members.map((member, index) => {
                    const city = scores.members[index]?.cities.find((item) => item.cityId === winner.cityId);
                    return city ? (
                        <div className="score-breakdown__row" style={{ "--member-color": memberColor(index) } as CSSProperties} key={member.id}>
                            <span className="live-rankings__dot" />
                            <span>{member.name}</span>
                            <strong>{scoreLabel(city.sustainabilityScore)}</strong>
                        </div>
                    ) : null;
                })}
                <p>{members.length === 1 ? "City fit uses your combined demand, growth and stability score." : "Shared fit uses the lower member score, so both careers count."}</p>
            </div>
        </div>
    );
}

type DataSummaryKind = "marketShare" | "demandTrend" | "demandHistory";
type DataSummaryProps = { demand?: DemandResponse[] | null; markets?: MarketShareResponse[] | null };
type SummaryRank = { cityId: string; label: string };

const dataSummaryHeadings: Record<DataSummaryKind, { title: string; unit: string }> = {
    marketShare: { title: "City market share", unit: "2015–2025 · Share of all eight cities" },
    demandTrend: { title: "Monthly demand · 2025", unit: "Annual monthly average" },
    demandHistory: { title: "Annual demand · 2025", unit: "Average monthly hiring demand" },
};

function DataChartExplanation({ kind }: { kind: DataSummaryKind }) {
    return <section className="summary-reading" aria-label="How to read this chart">
        <h4>How to read this chart</h4>
        {kind === "marketShare" ? <>
            <p><strong>Area · Market share.</strong> Larger blocks show more demand among your selected cities in 2015–2025. Blocks expand to fill the chart; percentage labels still use all eight cities.</p>
            <p><strong>Colour · Growth.</strong> Darker blocks show a higher percentage change from the 2019 average to the 2025 average; this can still be a decline.</p>
        </> : kind === "demandTrend" ? <>
            <p><strong>Horizontal · Time.</strong> Each line follows one city from January 2015 to December 2025.</p>
            <p><strong>Vertical · Demand.</strong> Higher lines mean more monthly hiring demand. Only selected cities are shown, with the same scale across members. Each city keeps the same line colour in both panels. The ranking compares 2025 monthly averages.</p>
        </> : <>
            <p><strong>Columns · Time; rows · Cities.</strong> Each column is one year from 2019 to 2025. Each row is a city; every cell averages that year's 12 months.</p>
            <p><strong>Colour · Demand.</strong> Lighter shades mean less demand; darker shades mean more. Each member keeps their own colour, with the same demand scale across both panels. The ranking uses 2025.</p>
        </>}
        <p className="summary-reading__context">These describe past hiring demand, not future job openings.</p>
    </section>;
}

function DataRankings({ kind, demand, markets }: DataSummaryProps & { kind: DataSummaryKind }) {
    const { members, selectedCityIds } = useAnalysis();
    const heading = dataSummaryHeadings[kind];
    const views = members.map((member, index) => {
        // Requests may be deduplicated or reordered; members sharing an occupation reuse its response.
        const monthly = demand?.find((response) => response.occupation.code === member.occupation.code);
        const market = markets?.find((response) => response.occupation.code === member.occupation.code);
        let cities: SummaryRank[];
        let insight: string;
        if (kind === "marketShare") {
            const ranked = rankMarketShares(market?.cities ?? [], selectedCityIds);
            cities = ranked.map((city) => ({ cityId: city.cityId, label: `${scoreLabel(city.share)}%` }));
            insight = marketShareInsight(ranked);
        } else if (kind === "demandTrend") {
            const ranked = rankDemandTrends(monthly?.points ?? [], selectedCityIds);
            cities = ranked.map((city) => ({ cityId: city.cityId, label: demandLabel(city.average) }));
            insight = demandTrendInsight(ranked);
        } else {
            const ranked = rankDemandHistory(monthly?.points ?? [], selectedCityIds);
            cities = ranked.map((city) => ({ cityId: city.cityId, label: demandLabel(city.average) }));
            insight = demandHistoryInsight(ranked);
        }
        return { member, index, cities, insight };
    });
    return <div className="live-summary">
        <div className="live-summary__heading"><h3>{heading.title}</h3><span>{heading.unit}</span></div>
        <div className="live-rankings">
            {views.map(({ member, index, cities }) => <section className="live-rankings__member" key={member.id}
                style={{ "--member-color": memberColor(index) } as CSSProperties} aria-label={`${member.name} ${heading.title}`}>
                <div className="live-rankings__identity">
                    <Avatar memberId={member.id} size={23} /><strong>{member.name}</strong><span className="live-rankings__dot" />
                </div>
                <TruncatedText className="live-rankings__occupation" text={member.occupation.title} />
                {cities.length ? <ol className="live-rankings__list">
                    {cities.slice(0, 4).map((city, rank) => <li key={city.cityId}>
                        <span className="live-rankings__position">{rank + 1}</span>
                        <TruncatedText className="live-rankings__city" text={cityName(city.cityId)} />
                        <strong className="live-rankings__value">{city.label}</strong>
                    </li>)}
                </ol> : <p className="summary-insight">No comparable values.</p>}
            </section>)}
        </div>
        <div className="summary-insights" aria-label="Chart explanation and examples">
            <DataChartExplanation kind={kind} />
            {views.map(({ member, index, insight }) => <div className="summary-insights__item" key={member.id}
                style={{ "--member-color": memberColor(index) } as CSSProperties}>
                <span className="summary-insights__name">{member.name}</span><p>{insight}</p>
            </div>)}
        </div>
    </div>;
}

export default function SummaryBlock({ block, scores, error, demand, markets, dataError }: DataSummaryProps & {
    block: Block;
    scores: ScoresResponse | null;
    error: string;
    dataError?: string;
}) {
    const { selectedCityIds } = useAnalysis();
    if (block.type === "cityOverview") {
        return <CityOverview />;
    }
    if (block.type === "marketShare" || block.type === "demandTrend" || block.type === "demandHistory") {
        if (selectedCityIds.length === 0) {
            return <p className="summary-insight">Choose at least one city to compare.</p>;
        }
        if (dataError) {
            return <p className="chart-panel__error" role="alert">Unable to load summary: {dataError}</p>;
        }
        if ((block.type === "marketShare" ? markets : demand) == null) {
            return <p className="summary-insight" role="status">Loading summary…</p>;
        }
        return <DataRankings kind={block.type} demand={demand} markets={markets} />;
    }
    if (error) {
        return <p className="chart-panel__error" role="alert">Unable to load rankings: {error}</p>;
    }
    if (!scores) {
        return <p className="summary-insight" role="status">Loading rankings…</p>;
    }
    if (selectedCityIds.length === 0) {
        return <p className="summary-insight">Choose at least one city to compare.</p>;
    }
    if (block.type === "rankings") {
        return <Rankings block={block} scores={scores} />;
    }
    return <Household scores={scores} recommendation={block.type === "recommendation"} />;
}
