import TruncatedText from "./TruncatedText.tsx";
import type { CSSProperties } from "react";
import type { ScoresResponse } from "../../../api/src/types.ts";
import type { SummaryBlock as Block } from "../data.ts";
import { CITIES, cityName } from "../data.ts";
import { useAnalysis } from "../state/AnalysisContext.tsx";
import { memberColor } from "../charts/memberColors.ts";
import { householdInsight, memberInsight, rankCities, rankingValue, scoreLabel, selectedHousehold } from "../summary.ts";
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
            <ol className="live-medals" aria-label="Selected city ranking">
                {ranked.slice(0, 3).map((city, index) => (
                    <li key={city.cityId} className={index === 0 ? "is-first" : ""}>
                        <img src={medals[index]} alt={"Position " + (index + 1)} />
                        <TruncatedText className="live-medals__city" text={cityName(city.cityId)} />
                        <strong>{scoreLabel(city.score)}</strong>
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

export default function SummaryBlock({ block, scores, error }: { block: Block; scores: ScoresResponse | null; error: string }) {
    const { selectedCityIds } = useAnalysis();
    if (block.type === "cityOverview") {
        return <CityOverview />;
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
