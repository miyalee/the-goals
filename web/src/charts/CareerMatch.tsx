import * as d3 from "d3";
import { useId, useState } from "react";
import type { CSSProperties } from "react";
import type { CityScore, HouseholdScore } from "../../../api/src/types.ts";
import { ChartEmpty, ChartMemberHeading, ChartTooltip, useChartSize } from "./ChartFrame.tsx";
import { careerPairs } from "./comparisonTransforms.ts";
import type { CareerPair } from "./comparisonTransforms.ts";
import { memberColor } from "./memberColors.ts";
import { cityName, formatDemand } from "./shared.ts";
import type { ChartMember } from "./shared.ts";
import "./comparisonCharts.css";

type Props = { members: ChartMember[]; selectedCities: string[]; household: HouseholdScore[] };
type PairPoint = CareerPair & { x: number; y: number; originX: number; originY: number; radius: number };
type Label = { dx: number; dy: number; anchor: "start" | "middle" | "end" };
const METRICS = [
    { key: "currentScore", label: "Demand" },
    { key: "growthScore", label: "Growth" },
    { key: "stabilityScore", label: "Stability" },
] as const;
const fitColor = memberColor(3);
const shortText = (text: string, max: number) => text.length <= max ? text : `${text.slice(0, max - 1)}…`;

function pairLabels(points: PairPoint[], width: number, plotBottom: number): Map<string, Label> {
    const labels = new Map<string, Label>();
    const boxes: { left: number; right: number; top: number; bottom: number }[] = [];
    for (const point of points) {
        const offset = point.radius + 8;
        const textWidth = cityName(point.cityId).length * 5.7;
        const candidates: Label[] = [
            { dx: offset, dy: 0, anchor: "start" }, { dx: -offset, dy: 0, anchor: "end" },
            { dx: 0, dy: -offset - 3, anchor: "middle" }, { dx: 0, dy: offset + 3, anchor: "middle" },
            ...[-25, 25, -42, 42].flatMap((dy): Label[] => [
                { dx: offset, dy, anchor: "start" }, { dx: -offset, dy, anchor: "end" },
            ]),
        ];
        const best = candidates.map((label, index) => {
            const left = point.x + label.dx - (label.anchor === "end" ? textWidth : label.anchor === "middle" ? textWidth / 2 : 0);
            const box = { left, right: left + textWidth, top: point.y + label.dy - 7, bottom: point.y + label.dy + 7 };
            const outside = box.left < 45 || box.right > width - 6 || box.top < 5 || box.bottom > plotBottom + 10;
            const overlaps = boxes.filter((other) => box.left < other.right + 4 && box.right > other.left - 4 && box.top < other.bottom + 4 && box.bottom > other.top - 4).length;
            const bubbles = points.filter((other) => other.cityId !== point.cityId && box.left < other.x + other.radius && box.right > other.x - other.radius && box.top < other.y + other.radius && box.bottom > other.y - other.radius).length;
            return { label, box, penalty: Number(outside) * 1000 + overlaps * 100 + bubbles * 30 + index };
        }).sort((a, b) => a.penalty - b.penalty)[0];
        labels.set(point.cityId, best.label);
        boxes.push(best.box);
    }
    return labels;
}

function PairComparison({ members, selectedCities, household }: Props) {
    const [first, second] = members;
    const { ref, width, height } = useChartSize(370);
    const tooltipId = useId();
    const [hovered, setHovered] = useState<string | null>(null);
    const [focused, setFocused] = useState<string | null>(null);
    const margin = { top: 32, right: 32, bottom: 54, left: 54 };
    const x = d3.scaleLinear().domain([0, 100]).range([margin.left, width - margin.right]);
    const y = d3.scaleLinear().domain([0, 100]).range([height - margin.bottom, margin.top]);
    const radius = d3.scaleSqrt().domain([0, 100]).range([0, width < 500 ? 19 : 25]);
    const allPoints: PairPoint[] = careerPairs(first, second, household).map((pair) => ({
        ...pair, x: x(pair.first.stabilityScore), y: y(pair.second.stabilityScore),
        originX: x(pair.first.stabilityScore), originY: y(pair.second.stabilityScore), radius: radius(pair.score),
    }));

    // Tied coordinates stay reachable. Connectors show the true coordinate and offsets
    // use all cities so filtering never moves the remaining points.
    const coincident = d3.group(allPoints, (point) => `${point.x}:${point.y}`);
    for (const points of coincident.values()) {
        if (points.length < 2) continue;
        const largestRadius = Math.max(...points.map((point) => point.radius));
        const padding = largestRadius + 9;
        const gap = Math.min(Math.max(28, largestRadius + 10), (width - padding * 2) / (points.length - 1));
        const totalWidth = (points.length - 1) * gap;
        const start = Math.max(padding, Math.min(points[0].originX - totalWidth / 2, width - padding - totalWidth));
        points.forEach((point, index) => {
            point.x = start + index * gap;
        });
    }
    const points = allPoints.filter((point) => selectedCities.includes(point.cityId)).sort((a, b) => b.radius - a.radius || a.cityId.localeCompare(b.cityId));
    const active = points.find((point) => point.cityId === (hovered ?? focused));
    const labels = pairLabels(points, width, height - margin.bottom);

    function pointContent(point: PairPoint) {
        const label = labels.get(point.cityId)!;
        return <>
            <circle className="career-chart__halo" r={point.radius + 7} />
            {point.score > 0 ? <circle className="career-chart__bubble" r={point.radius} /> : <path className="career-chart__zero" d="M-3,-3L3,3M-3,3L3,-3" />}
            <text className="career-chart__label" x={label.dx} y={label.dy} dominantBaseline="middle" textAnchor={label.anchor}>{cityName(point.cityId)}</text>
        </>;
    }

    if (!points.length) return <ChartEmpty>No shared city results are available for this selection.</ChartEmpty>;
    return (
        <div className="career-chart" style={{ "--fit-color": fitColor } as CSSProperties}>
            <div className="career-chart__members">
                {members.map((member, index) => <ChartMemberHeading member={member} index={index} key={member.id} />)}
            </div>
            <div className="career-chart__plot" ref={ref}>
                <svg className="comparison-chart__svg" viewBox={`0 0 ${width} ${height}`} role="group" aria-label={`${first.name}'s stability score on the horizontal axis and ${second.name}'s on the vertical axis`}
                    onPointerLeave={() => setHovered(null)}
                    onClick={(event) => { if (event.target === event.currentTarget) { setHovered(null); setFocused(null); } }}>
                    {x.ticks(5).map((tick) => <g className="comparison-chart__tick" key={`x:${tick}`}>
                        <line x1={x(tick)} x2={x(tick)} y1={margin.top} y2={height - margin.bottom} />
                        <text x={x(tick)} y={height - margin.bottom + 18} textAnchor="middle">{tick}</text>
                    </g>)}
                    {y.ticks(5).map((tick) => <g className="comparison-chart__tick" key={`y:${tick}`}>
                        <line x1={margin.left} x2={width - margin.right} y1={y(tick)} y2={y(tick)} />
                        <text x={margin.left - 10} y={y(tick)} dominantBaseline="middle" textAnchor="end">{tick}</text>
                    </g>)}
                    <text className="comparison-chart__axis" fill={memberColor(0)} x={(margin.left + width - margin.right) / 2} y={height - 9} textAnchor="middle">{shortText(first.name, 20)} · stability score</text>
                    <text className="comparison-chart__axis" fill={memberColor(1)} transform={`translate(13, ${(margin.top + height - margin.bottom) / 2}) rotate(-90)`} textAnchor="middle">{shortText(second.name, 20)} · stability score</text>
                    {points.map((point) => <g key={point.cityId}
                        className={`career-chart__point${active?.cityId === point.cityId ? " is-active" : ""}`}
                        transform={`translate(${point.x},${point.y})`} tabIndex={0} role="button"
                        aria-label={`${cityName(point.cityId)}: ${first.name} stability ${point.first.stabilityScore.toFixed(1)}, ${second.name} stability ${point.second.stabilityScore.toFixed(1)}, household fit ${point.score.toFixed(1)} out of 100`}
                        aria-describedby={active?.cityId === point.cityId ? tooltipId : undefined}
                        onPointerEnter={(event) => { if (event.pointerType !== "touch") setHovered(point.cityId); }}
                        onPointerLeave={() => setHovered(null)}
                        onFocus={() => { setHovered(null); setFocused(point.cityId); }} onBlur={() => setFocused(null)}
                        onClick={() => { setHovered(null); setFocused(point.cityId); }}
                        onKeyDown={(event) => {
                            if (event.key === "Escape") { setHovered(null); setFocused(null); }
                            if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setHovered(null); setFocused(point.cityId); }
                        }}>
                        {(point.x !== point.originX || point.y !== point.originY) && <line className="career-chart__connector" x1={point.originX - point.x} y1={point.originY - point.y} x2={0} y2={0} />}
                        <circle className="career-chart__hit" r={Math.max(14, point.radius + 5)} />
                        {pointContent(point)}
                    </g>)}
                    {active && <g className="career-chart__point is-active career-chart__overlay" transform={`translate(${active.x},${active.y})`} aria-hidden="true">{pointContent(active)}</g>}
                </svg>
                {active && <ChartTooltip id={tooltipId} x={active.x} y={active.y} width={width} height={height} color={fitColor}>
                    <strong>{cityName(active.cityId)}</strong>
                    <dl>
                        <div><dt><span className="comparison-chart__dot" style={{ background: memberColor(0) }} />{first.name} stability</dt><dd>{active.first.stabilityScore.toFixed(1)} / 100</dd></div>
                        <div><dt><span className="comparison-chart__dot" style={{ background: memberColor(1) }} />{second.name} stability</dt><dd>{active.second.stabilityScore.toFixed(1)} / 100</dd></div>
                        <div><dt>Household fit</dt><dd>{active.score.toFixed(1)} / 100</dd></div>
                    </dl>
                    <p>Fit combines demand, growth and stability for both members. Historical scores are relative to all eight cities.</p>
                </ChartTooltip>}
            </div>
            <p className="comparison-chart__note"><span className="scatter__size-key" aria-hidden="true"><i /><i /><i /></span> Larger bubbles = higher household fit. Top right = comparatively steadier past demand for both members.</p>
        </div>
    );
}

function SingleComparison({ member, selectedCities }: { member: ChartMember; selectedCities: string[] }) {
    const { ref, width, height } = useChartSize(390);
    const tooltipId = useId();
    const [hovered, setHovered] = useState<string | null>(null);
    const [focused, setFocused] = useState<string | null>(null);
    const cities = member.cities.filter((city) => selectedCities.includes(city.cityId));
    const margin = { top: 18, right: 30, bottom: 32, left: width < 500 ? 99 : 137 };
    const x = d3.scaleLinear().domain([0, 100]).range([margin.left, width - margin.right]);
    const y = d3.scaleBand<string>().domain(cities.map((city) => city.cityId)).range([margin.top, height - margin.bottom]).padding(0.18);
    const band = Math.min(y.bandwidth(), 48);
    const barHeight = Math.max(3, Math.min(10, (band - 6) / 3));
    const colors = METRICS.map((_, index) => d3.interpolateRgb(memberColor(0), "#ffffff")(index * 0.24));
    const active: CityScore | undefined = cities.find((city) => city.cityId === (hovered ?? focused));
    const rowY = (cityId: string) => (y(cityId) ?? margin.top) + (y.bandwidth() - band) / 2;

    if (!cities.length) return <ChartEmpty>Choose at least one city to compare.</ChartEmpty>;
    return (
        <div className="career-chart">
            <ChartMemberHeading member={member} index={0} />
            <div className="career-chart__metrics" aria-label="Score colors">
                {METRICS.map((metric, index) => <span key={metric.key}><i style={{ background: colors[index] }} />{metric.label}</span>)}
            </div>
            <div className="career-chart__plot career-chart__plot--bars" ref={ref} style={{ "--city-count": cities.length } as CSSProperties}>
                <svg className="comparison-chart__svg" viewBox={`0 0 ${width} ${height}`} role="group" aria-label={`Demand, growth and stability scores for ${member.name}, from 0 to 100`}
                    onPointerLeave={() => setHovered(null)}
                    onClick={(event) => { if (event.target === event.currentTarget) { setHovered(null); setFocused(null); } }}>
                    {x.ticks(width < 500 ? 4 : 5).map((tick) => <g key={tick} className="comparison-chart__tick">
                        <line x1={x(tick)} x2={x(tick)} y1={margin.top} y2={height - margin.bottom} />
                        <text x={x(tick)} y={height - margin.bottom + 20} textAnchor="middle">{tick}</text>
                    </g>)}
                    {cities.map((city) => <g key={city.cityId} className={`career-chart__bar-group${active?.cityId === city.cityId ? " is-active" : ""}`}
                        transform={`translate(0,${rowY(city.cityId)})`} tabIndex={0} role="button"
                        aria-label={`${cityName(city.cityId)}: demand score ${city.currentScore.toFixed(1)}, growth score ${city.growthScore.toFixed(1)}, stability score ${city.stabilityScore.toFixed(1)} out of 100`}
                        aria-describedby={active?.cityId === city.cityId ? tooltipId : undefined}
                        onPointerEnter={(event) => { if (event.pointerType !== "touch") setHovered(city.cityId); }}
                        onPointerLeave={() => setHovered(null)}
                        onFocus={() => { setHovered(null); setFocused(city.cityId); }} onBlur={() => setFocused(null)}
                        onClick={() => { setHovered(null); setFocused(city.cityId); }}
                        onKeyDown={(event) => {
                            if (event.key === "Escape") { setHovered(null); setFocused(null); }
                            if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setHovered(null); setFocused(city.cityId); }
                        }}>
                        <rect className="career-chart__bar-hit" x={4} y={-3} width={width - 8} height={band + 6} rx={6} />
                        <text className="career-chart__bar-city" x={margin.left - 10} y={band / 2} dominantBaseline="middle" textAnchor="end">{shortText(cityName(city.cityId), width < 500 ? 14 : 22)}</text>
                        {METRICS.map((metric, index) => <g key={metric.key}>
                            <rect className="career-chart__bar" x={x(0)} y={index * (barHeight + 3)} width={Math.max(0, x(city[metric.key]) - x(0))} height={barHeight} rx={2} fill={colors[index]} />
                            <text className="career-chart__bar-value" x={x(city[metric.key]) + 5} y={index * (barHeight + 3) + barHeight / 2} dominantBaseline="middle">{city[metric.key].toFixed(0)}</text>
                        </g>)}
                    </g>)}
                </svg>
                {active && <ChartTooltip id={tooltipId} x={x(Math.max(active.currentScore, active.growthScore, active.stabilityScore))} y={rowY(active.cityId) + band / 2} width={width} height={height} color={memberColor(0)}>
                    <strong>{cityName(active.cityId)}</strong>
                    <p>{member.name} · {member.occupation.title}</p>
                    <dl>{METRICS.map((metric) => <div key={metric.key}><dt>{metric.label} score</dt><dd>{active[metric.key].toFixed(1)} / 100</dd></div>)}</dl>
                    <p>Average monthly demand in 2025: {formatDemand.format(active.current2025)}. Change since 2019: {active.growthPct > 0 ? "+" : ""}{active.growthPct.toFixed(1)}%.</p>
                </ChartTooltip>}
            </div>
            <p className="comparison-chart__note">Scores compare the same occupation across all eight cities. Demand: 2025 · Growth: 2019 → 2025 · Stability: 2010 → 2025.</p>
        </div>
    );
}

export default function CareerMatch({ members, selectedCities, household }: Props) {
    if (!members.length) return <ChartEmpty />;
    if (!selectedCities.length) return <ChartEmpty>Choose at least one city to compare.</ChartEmpty>;
    return members.length === 1
        ? <SingleComparison key={`${members[0].id}:${members[0].occupation.code}`} member={members[0]} selectedCities={selectedCities} />
        : <PairComparison key={members.map((member) => `${member.id}:${member.occupation.code}`).join(":")} members={members} selectedCities={selectedCities} household={household} />;
}
