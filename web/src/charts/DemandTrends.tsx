import * as d3 from "d3";
import { useId, useMemo, useState } from "react";
import type { CSSProperties, KeyboardEvent } from "react";
import { ChartEmpty, ChartMemberHeading, ChartTooltip, useChartSize } from "./ChartFrame.tsx";
import { DEMAND_MONTHS, groupDemandPoints } from "./demandTransforms.ts";
import type { DemandMonth } from "./demandTransforms.ts";
import { memberColor } from "./memberColors.ts";
import { cityName, formatDemand, formatMonth } from "./shared.ts";
import type { DemandMember } from "./shared.ts";
import "./timeSeries.css";

type Props = { members: DemandMember[]; selectedCities: string[] };
type ActivePoint = { cityId: string; month: number };
const dates = DEMAND_MONTHS.map((month) => new Date(`${month}-01T00:00:00Z`));
const timestamps = dates.map((date) => date.getTime());
const compactDemand = d3.format("~s");

function DemandTrendsPanel({ member, index, selectedCities, maximum }: {
    member: DemandMember;
    index: number;
    selectedCities: string[];
    maximum: number;
}) {
    const series = useMemo(() => groupDemandPoints(member.demand.points), [member.demand.points]);
    const { ref, width, height } = useChartSize(300);
    const tooltipId = useId();
    const [hovered, setHovered] = useState<ActivePoint | null>(null);
    const [focused, setFocused] = useState<ActivePoint | null>(null);
    const margin = { top: 18, right: 16, bottom: 35, left: 44 };
    const base = memberColor(index);
    const shade = d3.interpolateRgb(d3.color(base)!.darker(1.25).formatHex(), base);
    const cityColors = new Map(series.map((city, position) => [city.cityId, shade(position / Math.max(1, series.length - 1))]));
    const x = d3.scaleUtc().domain([dates[0], dates[dates.length - 1]]).range([margin.left, width - margin.right]);
    const y = d3.scaleLinear().domain([0, maximum]).nice().range([height - margin.bottom, margin.top]);
    const path = d3.line<DemandMonth>().defined((point) => point.value !== null)
        .x((_, month) => x(dates[month])).y((point) => y(point.value!));
    const visible = series.filter((city) => selectedCities.includes(city.cityId));
    const activeKey = hovered ?? focused;
    const activeSeries = visible.find((city) => city.cityId === activeKey?.cityId);
    const activeMonth = activeKey?.month ?? 0;
    const activePoint = activeSeries?.points[activeMonth];
    const active = activeSeries && activePoint?.value !== null && activePoint !== undefined
        ? { series: activeSeries, point: activePoint, x: x(dates[activeMonth]), y: y(activePoint.value), color: cityColors.get(activeSeries.cityId)! }
        : null;

    function nearest(clientX: number, clientY: number): ActivePoint | null {
        const rect = ref.current?.getBoundingClientRect();
        if (!rect) {
            return null;
        }
        const localX = clientX - rect.left;
        const localY = clientY - rect.top;
        if (localX < margin.left || localX > width - margin.right || localY < margin.top || localY > height - margin.bottom) {
            return null;
        }
        const month = d3.bisectCenter(timestamps, x.invert(localX).getTime());
        const city = visible.filter((item) => item.points[month].value !== null)
            .sort((a, b) => Math.abs(y(a.points[month].value!) - localY) - Math.abs(y(b.points[month].value!) - localY))[0];
        return city ? { cityId: city.cityId, month } : null;
    }

    function lastPoint(cityId: string): ActivePoint | null {
        const city = series.find((item) => item.cityId === cityId);
        const month = city?.points.findLastIndex((point) => point.value !== null) ?? -1;
        return month >= 0 ? { cityId, month } : null;
    }

    function activateCity(cityId: string) {
        setHovered(null);
        setFocused(lastPoint(cityId));
    }

    function moveMonth(event: KeyboardEvent<HTMLButtonElement>, cityId: string) {
        if (event.key === "Escape") {
            setHovered(null);
            setFocused(null);
            return;
        }
        if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) {
            return;
        }
        event.preventDefault();
        const city = series.find((item) => item.cityId === cityId)!;
        const available = city.points.flatMap((point, month) => point.value === null ? [] : [month]);
        const position = Math.max(0, available.indexOf(focused?.cityId === cityId ? focused.month : available[available.length - 1]));
        const next = event.key === "Home" ? 0 : event.key === "End" ? available.length - 1
            : Math.max(0, Math.min(available.length - 1, position + (event.key === "ArrowLeft" ? -1 : 1)));
        setHovered(null);
        setFocused(available.length ? { cityId, month: available[next] } : null);
    }

    if (!visible.some((city) => city.points.some((point) => point.value !== null))) {
        return <section className="time-series__panel" aria-label={`${member.name}: monthly job demand`}>
            <ChartMemberHeading member={member} index={index} />
            <ChartEmpty>No monthly demand is available for {member.name} in these cities.</ChartEmpty>
        </section>;
    }

    return (
        <section className="time-series__panel" aria-label={`${member.name}: monthly job demand`}>
            <ChartMemberHeading member={member} index={index} />
            <div className="time-series__plot" ref={ref}>
                <svg className="time-series__svg" viewBox={`0 0 ${width} ${height}`} role="img"
                    aria-label={`Monthly demand for ${member.occupation.title}, January 2015 to December 2025. City legend buttons expose monthly values with the left and right arrow keys.`}
                    onPointerMove={(event) => { if (event.pointerType !== "touch") { setHovered(nearest(event.clientX, event.clientY)); } }}
                    onPointerLeave={() => setHovered(null)}
                    onClick={(event) => { setHovered(null); setFocused(nearest(event.clientX, event.clientY)); }}>
                    {y.ticks(4).map((tick) => (
                        <g className="time-series__tick" key={tick}>
                            <line x1={margin.left} x2={width - margin.right} y1={y(tick)} y2={y(tick)} />
                            <text x={margin.left - 8} y={y(tick)} dy="0.32em" textAnchor="end">{compactDemand(tick)}</text>
                        </g>
                    ))}
                    {x.ticks(d3.utcYear.every(width < 440 ? 5 : 2)!).map((tick) => (
                        <text className="time-series__year" key={tick.getTime()} x={x(tick)} y={height - 12} textAnchor="middle">{tick.getUTCFullYear()}</text>
                    ))}
                    <text className="time-series__axis" x={margin.left} y={10}>Monthly job demand</text>
                    {series.map((city) => (
                        <path key={city.cityId} d={path(city.points) ?? ""} className="time-series__line"
                            stroke={selectedCities.includes(city.cityId) ? cityColors.get(city.cityId) : "#dce1e8"}
                            strokeWidth={selectedCities.includes(city.cityId) ? 1.8 : 1}
                            opacity={active && active.series.cityId !== city.cityId && selectedCities.includes(city.cityId) ? 0.28 : 1} />
                    ))}
                    {active && (
                        <g className="time-series__active" aria-hidden="true">
                            <path d={path(active.series.points) ?? ""} stroke={active.color} className="time-series__line" strokeWidth={3} />
                            <line x1={active.x} x2={active.x} y1={margin.top} y2={height - margin.bottom} />
                            <circle className="time-series__halo" cx={active.x} cy={active.y} r={10} fill={active.color} />
                            <circle className="time-series__dot" cx={active.x} cy={active.y} r={4.5} fill={active.color} />
                        </g>
                    )}
                </svg>
                {active && <ChartTooltip id={tooltipId} x={active.x} y={active.y} width={width} height={height} color={base}>
                    <strong>{cityName(active.series.cityId)}</strong>
                    <p>{member.name} · {formatMonth(active.point.month)}</p>
                    <dl><div><dt>Monthly job demand</dt><dd>{formatDemand.format(active.point.value!)}</dd></div></dl>
                </ChartTooltip>}
            </div>
            <ul className="time-series__legend" aria-label={`${member.name}: cities and line colours`}>
                {series.map((city) => {
                    const selected = selectedCities.includes(city.cityId);
                    const isActive = active?.series.cityId === city.cityId;
                    return <li key={city.cityId}>
                        <button type="button" className={`time-series__city${isActive ? " is-active" : ""}`} disabled={!selected}
                            style={{ "--city-color": selected ? cityColors.get(city.cityId) : "#dce1e8" } as CSSProperties}
                            aria-label={`${cityName(city.cityId)}${selected ? ": inspect monthly demand with left and right arrows" : ": not selected"}`}
                            aria-describedby={isActive ? tooltipId : undefined}
                            onFocus={() => activateCity(city.cityId)} onBlur={() => setFocused(null)}
                            onPointerEnter={(event) => { if (event.pointerType !== "touch") { setHovered(lastPoint(city.cityId)); } }}
                            onPointerLeave={() => setHovered(null)} onClick={() => { if (focused?.cityId !== city.cityId) { activateCity(city.cityId); } }}
                            onKeyDown={(event) => moveMonth(event, city.cityId)}>
                            <span className="time-series__city-swatch" />
                            <span className="time-series__city-label" title={cityName(city.cityId)}>{cityName(city.cityId)}</span>
                        </button>
                    </li>;
                })}
            </ul>
        </section>
    );
}

export default function DemandTrends({ members, selectedCities }: Props) {
    // The common demand scale includes hidden cities and all members, so filtering cannot exaggerate differences.
    const maximum = d3.max(members.flatMap((member) => member.demand.points), (point) => point.value) || 1;
    if (!selectedCities.length) {
        return <ChartEmpty>Choose a city to compare monthly demand.</ChartEmpty>;
    }
    if (!members.length || !members.some((member) => member.demand.points.some((point) => selectedCities.includes(point.cityId)))) {
        return <ChartEmpty />;
    }
    return (
        <div className="time-series time-series--trends">
            <div className="time-series__panels">
                {members.map((member, index) => <DemandTrendsPanel key={`${member.id}:${member.occupation.code}`} member={member} index={index}
                    selectedCities={selectedCities} maximum={maximum} />)}
            </div>
            <p className="time-series__note">Monthly demand · 2015–2025 · Shared scale across members. Grey lines show unselected cities.</p>
        </div>
    );
}
