import { useId, useState } from "react";
import { geoMercator, geoPath, scaleLinear } from "d3";
import type { FeatureCollection } from "geojson";
import type { City, HouseholdScore } from "../../../api/src/types.ts";
import type { ChartMember } from "./shared.ts";
import { ChartEmpty, ChartMemberHeading, ChartTooltip, useChartSize } from "./ChartFrame.tsx";
import { memberColor } from "./memberColors.ts";
import boundaries from "./data/au-states.json";
import "./maps.css";

const australia = boundaries as FeatureCollection;
type Props = {
    cities: City[];
    selectedCities: string[];
    members?: ChartMember[];
    household?: HouseholdScore[];
    onToggleCity?: (id: string) => void;
};

// Labels on the crowded east coast use a separate column and leader lines.
const eastCoast = new Set(["brisbane", "gold-coast", "newcastle", "sydney", "canberra", "melbourne"]);
const barOffsets: Record<string, number> = { brisbane: -16, "gold-coast": 8, newcastle: 14, sydney: -4, canberra: -22, melbourne: -10 };

export default function AustraliaMap({ cities, selectedCities, members = [], household, onToggleCity }: Props) {
    const { ref, width, height } = useChartSize(380);
    const tooltipId = useId();
    const [activeId, setActiveId] = useState<string | null>(null);
    const recommendation = household !== undefined;
    const selected = new Set(selectedCities);
    const scores = new Map(household?.map((city) => [city.cityId, city.score]) ?? []);
    const selectedScores = household?.filter((city) => selected.has(city.cityId)) ?? [];
    const best = Math.max(...selectedScores.map((city) => city.score));
    const labelWidth = width < 480 ? 100 : 144;
    // Projection always uses the same geographic extent, regardless of city selection.
    const projection = geoMercator().fitExtent([[28, 10], [Math.max(150, width - labelWidth), height - 12]], australia);
    const path = geoPath(projection);
    const barHeight = scaleLinear().domain([0, 100]).range([0, Math.min(96, height * 0.28)]);
    const allPoints = cities.map((city) => {
        const [x, y] = projection([city.lng, city.lat])!;
        return { city, x, y, score: scores.get(city.id), selected: selected.has(city.id) };
    });
    const points = recommendation ? allPoints.filter((point) => point.selected) : allPoints;
    const eastern = allPoints.filter((point) => eastCoast.has(point.city.id)).sort((a, b) => a.y - b.y);
    const labelYs = new Map<string, number>();
    let previous = 18;
    eastern.forEach((point) => {
        const y = Math.max(previous + 27, point.y);
        labelYs.set(point.city.id, y);
        previous = y;
    });
    const overshoot = Math.max(0, previous - height + 20);
    labelYs.forEach((y, id) => labelYs.set(id, y - overshoot));
    const active = points.find((point) => point.city.id === activeId);

    if (cities.length === 0) {
        return <ChartEmpty>No city coordinates are available.</ChartEmpty>;
    }
    if (recommendation && selectedScores.length === 0) {
        return <ChartEmpty>Choose at least one city to compare.</ChartEmpty>;
    }
    return (
        <div className="city-map">
            {recommendation ? (
                <div className="city-map__members">
                    {members.map((member, index) => <ChartMemberHeading member={member} index={index} key={member.id} />)}
                </div>
            ) : <p className="city-map__intro">Eight city regions across Australia. Select a city marker to include or remove it from your comparison.</p>}
            <div ref={ref} className="city-map__plot">
                <svg viewBox={`0 0 ${width} ${height}`} role="group" aria-label={recommendation ? "City fit scores on a map of Australia" : "Choose cities on a map of Australia"}
                    onKeyDown={(event) => { if (event.key === "Escape") { setActiveId(null); } }}>
                    {australia.features.map((feature) => (
                        <path key={String(feature.properties?.name)} d={path(feature) ?? ""} className="city-map__state" />
                    ))}
                    {points.map(({ city, x, y, score, selected: isSelected }) => {
                        const isActive = city.id === activeId;
                        const isBest = recommendation && score === best;
                        const markX = x + (recommendation ? barOffsets[city.id] ?? 0 : 0);
                        const markY = y - (recommendation && score !== undefined ? barHeight(score) : 0);
                        const labelX = eastCoast.has(city.id) ? width - 9 : x - 12;
                        const labelY = labelYs.get(city.id) ?? y + 3;
                        return (
                            <g key={city.id} className={`city-map__city${isSelected ? " is-selected" : ""}${isActive ? " is-active" : ""}${isBest ? " is-best" : ""}`}
                                tabIndex={0} role="button" aria-pressed={recommendation ? undefined : isSelected}
                                aria-label={recommendation ? `${city.name}: ${score?.toFixed(1) ?? "unavailable"} out of 100 city fit` : `${city.name}, ${isSelected ? "included" : "excluded"}`}
                                aria-describedby={isActive ? tooltipId : undefined}
                                onPointerEnter={() => setActiveId(city.id)} onPointerLeave={() => setActiveId(null)}
                                onFocus={() => setActiveId(city.id)} onBlur={() => setActiveId(null)}
                                onClick={() => { setActiveId(city.id); onToggleCity?.(city.id); }}
                                onKeyDown={(event) => {
                                    if (event.key === "Enter" || event.key === " ") {
                                        event.preventDefault();
                                        setActiveId(city.id);
                                        onToggleCity?.(city.id);
                                    }
                                }}>
                                <line className="city-map__leader" x1={markX} y1={markY} x2={eastCoast.has(city.id) ? width - labelWidth + 12 : labelX + 5} y2={labelY - 4} />
                                {recommendation && <line className="city-map__leader" x1={x} y1={y} x2={markX} y2={y} />}
                                <circle cx={x} cy={y} r={14} className="city-map__hit" />
                                {recommendation && score === 0 && <circle className="city-map__zero" cx={markX} cy={y} r={3} />}
                                {recommendation && score !== undefined ? (
                                    <rect className="city-map__bar" x={markX - 5} y={markY} width={10} height={barHeight(score)} rx={3} />
                                ) : <circle className="city-map__dot" cx={x} cy={y} r={isSelected ? 6 : 4} />}
                                <text className="city-map__label" x={labelX} y={labelY} textAnchor="end">
                                    {width < 480 && city.id === "newcastle" ? "Newcastle…" : width < 480 && city.id === "canberra" ? "Canberra…" : city.name}
                                </text>
                                {recommendation && score !== undefined && width >= 480 && <text className="city-map__score" x={markX} y={markY - 7} textAnchor="middle">{score.toFixed(1)}</text>}
                            </g>
                        );
                    })}
                </svg>
                {active && <ChartTooltip id={tooltipId} x={active.x} y={active.y} width={width} height={height}>
                    <strong>{active.city.name}</strong>
                    <p>{active.city.state} · {recommendation ? "City fit" : active.selected ? "Included in your comparison" : "Not included"}</p>
                    {recommendation && <dl>
                        <div><dt>{members.length > 1 ? "Shared fit" : "Your fit"}</dt><dd>{active.score?.toFixed(1)} / 100</dd></div>
                        {members.map((member, index) => {
                            const city = member.cities.find((item) => item.cityId === active.city.id);
                            return <div key={member.id}><dt style={{ color: memberColor(index) }}>{member.name}</dt><dd>{city?.sustainabilityScore.toFixed(1) ?? "—"}</dd></div>;
                        })}
                    </dl>}
                </ChartTooltip>}
            </div>
            <div className="city-map__legend">
                {recommendation ? <span>Bar height = city fit, 0–100. Darker bars mark the highest selected score{selectedScores.filter((city) => city.score === best).length > 1 ? "s" : ""}.</span>
                    : <span><i /> Included <i className="is-muted" /> Excluded</span>}
                <a href="https://www.naturalearthdata.com/about/terms-of-use/" target="_blank" rel="noopener noreferrer">Map: Natural Earth</a>
            </div>
        </div>
    );
}
