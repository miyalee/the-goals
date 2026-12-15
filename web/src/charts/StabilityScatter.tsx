import TruncatedText from "../components/TruncatedText.tsx";
import * as d3 from "d3";
import { useId, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import type { CityScore, MemberScores } from "../../../api/src/types.ts";
import { cityName } from "../data.ts";
import { memberColor } from "./memberColors.ts";

export type ScatterMember = MemberScores & { id: string; name: string };
type Props = { members: ScatterMember[]; selectedCities: string[] };
type Point = { key: string; member: ScatterMember; city: CityScore; color: string; x: number; y: number; originX: number; radius: number };
const formatDemand = new Intl.NumberFormat("en-AU", { maximumFractionDigits: 1 });
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export default function StabilityScatter({ members, selectedCities }: Props) {
    const plotRef = useRef<HTMLDivElement>(null);
    const tooltipRef = useRef<HTMLDivElement>(null);
    const tooltipId = useId();
    const [size, setSize] = useState({ width: 800, height: 360 });
    const [tooltipHeight, setTooltipHeight] = useState(190);
    const [hoveredKey, setHoveredKey] = useState<string | null>(null);
    const [focusedKey, setFocusedKey] = useState<string | null>(null);

    useLayoutEffect(() => {
        const plot = plotRef.current;
        if (!plot) {
            return;
        }
        const observer = new ResizeObserver(([entry]) => {
            const { width, height } = entry.contentRect;
            if (width > 0 && height > 0) {
                setSize({ width, height });
            }
        });
        observer.observe(plot);
        return () => observer.disconnect();
    }, []);

    const { width, height } = size;
    const margin = { top: 32, right: 32, bottom: 48, left: width < 500 ? 44 : 52 };
    const allCities = members.flatMap((member) => member.cities);
    // Both axes and bubble sizes use all cities, including cities hidden by selection.
    const [minGrowth = 0, maxGrowth = 1] = d3.extent(allCities, (city) => city.growthPct);
    const span = maxGrowth - minGrowth || Math.max(Math.abs(minGrowth) * 0.1, 10);
    const x = d3.scaleLinear()
        .domain([minGrowth - span * 0.08, maxGrowth + span * 0.08]).nice()
        .range([margin.left, width - margin.right]);
    const y = d3.scaleLinear().domain([0, 100]).range([height - margin.bottom, margin.top]);
    const maxDemand = d3.max(allCities, (city) => city.current2025) || 1;
    const radius = d3.scaleSqrt().domain([0, maxDemand]).range([4, width < 500 ? 16 : 22]);
    const points: Point[] = members.flatMap((member, index) => member.cities
        .filter((city) => selectedCities.includes(city.cityId))
        .map((city) => ({
            key: member.id + ":" + city.cityId, member, city, color: memberColor(index),
            x: x(city.growthPct), originX: x(city.growthPct), y: y(city.stabilityScore), radius: radius(city.current2025),
        })));
    // Separate exactly coincident observations without changing the shared scales.
    const coincident = new Map<string, Point[]>();
    for (const point of points) {
        const key = point.x + ":" + point.y;
        const group = coincident.get(key) ?? [];
        group.push(point);
        coincident.set(key, group);
    }
    for (const group of coincident.values()) {
        if (group.length < 2) {
            continue;
        }
        const spacing = Math.max(...group.map((point) => point.radius)) + 10;
        group.forEach((point, index) => {
            point.x = clamp(point.originX + (index - (group.length - 1) / 2) * spacing, 28, width - 28);
        });
    }

    function nearestPoint(clientX: number, clientY: number): Point | undefined {
        const rect = plotRef.current?.getBoundingClientRect();
        if (!rect) {
            return;
        }
        const pointerX = clientX - rect.left;
        const pointerY = clientY - rect.top;
        return points.filter((point) => Math.hypot(point.x - pointerX, point.y - pointerY) <= Math.max(14, point.radius + 6))
            .sort((a, b) => Math.hypot(a.x - pointerX, a.y - pointerY) - Math.hypot(b.x - pointerX, b.y - pointerY))[0];
    }

    const activeKey = hoveredKey ?? focusedKey;
    const active = points.find((point) => point.key === activeKey);

    useLayoutEffect(() => {
        if (!tooltipRef.current) {
            return;
        }
        const observer = new ResizeObserver(([entry]) => setTooltipHeight(entry.target.getBoundingClientRect().height));
        observer.observe(tooltipRef.current);
        return () => observer.disconnect();
    }, [active?.key]);

    const tooltipWidth = Math.min(258, width - 16);
    let tooltipLeft = 8;
    let tooltipTop = 8;
    if (active) {
        const gap = active.radius * 1.3 + 14;
        const fitsRight = active.x + gap + tooltipWidth <= width - 8;
        const fitsLeft = active.x - gap - tooltipWidth >= 8;
        tooltipLeft = fitsRight ? active.x + gap : fitsLeft ? active.x - gap - tooltipWidth : active.x - tooltipWidth / 2;
        tooltipTop = fitsRight || fitsLeft ? active.y - tooltipHeight / 2
            : active.y > tooltipHeight + gap ? active.y - tooltipHeight - gap : active.y + gap;
        tooltipLeft = clamp(tooltipLeft, 8, width - tooltipWidth - 8);
        tooltipTop = clamp(tooltipTop, 8, height - tooltipHeight - 8);
    }

    // Keep interactive nodes in stable order; moving them on hover would lose focus.
    const orderedPoints = [...points].sort((a, b) => b.radius - a.radius);

    // Try nearby label positions, avoiding other labels and bubble centers.
    type Label = { dx: number; dy: number; anchor: "start" | "end" | "middle" };
    const labels = new Map<string, Label>();
    const occupied: { left: number; right: number; top: number; bottom: number }[] = [];
    for (const point of orderedPoints) {
        const offset = point.radius + 9;
        const preferred = point.x > width * 0.65 ? -1 : 1;
        const candidates: Label[] = [
            { dx: preferred * offset, dy: 0, anchor: preferred < 0 ? "end" : "start" },
            { dx: -preferred * offset, dy: 0, anchor: preferred < 0 ? "start" : "end" },
            { dx: 0, dy: -offset - 4, anchor: "middle" },
            { dx: 0, dy: offset + 4, anchor: "middle" },
            ...[-24, 24, -42, 42].flatMap((dy): Label[] => [
                { dx: offset, dy, anchor: "start" }, { dx: -offset, dy, anchor: "end" },
            ]),
        ];
        const labelWidth = cityName(point.city.cityId).length * 6;
        const ranked = candidates.map((label, index) => {
            const left = point.x + label.dx - (label.anchor === "end" ? labelWidth : label.anchor === "middle" ? labelWidth / 2 : 0);
            const rect = { left, right: left + labelWidth, top: point.y + label.dy - 8, bottom: point.y + label.dy + 8 };
            const outside = rect.left < 6 || rect.right > width - 6 || rect.top < 4 || rect.bottom > height - margin.bottom + 10;
            const collisions = occupied.filter((box) => rect.left < box.right + 3 && rect.right > box.left - 3 && rect.top < box.bottom + 3 && rect.bottom > box.top - 3).length;
            const bubbles = points.filter((other) => other.key !== point.key && other.x + other.radius > rect.left && other.x - other.radius < rect.right && other.y + other.radius > rect.top && other.y - other.radius < rect.bottom).length;
            return { label, rect, penalty: (outside ? 1000 : 0) + collisions * 100 + bubbles * 20 + index };
        }).sort((a, b) => a.penalty - b.penalty);
        labels.set(point.key, ranked[0].label);
        occupied.push(ranked[0].rect);
    }
    const activeLabel = active ? labels.get(active.key) : undefined;

    return (
        <div className="scatter">
            <ul className="scatter__legend" aria-label="Members and colors">
                {members.map((member, index) => (
                    <li className="scatter__legend-item" key={member.id}>
                        <span className="scatter__swatch" style={{ background: memberColor(index) }} />
                        <span className="scatter__legend-text"><strong>{member.name}</strong><TruncatedText className="scatter__occupation" text={member.occupation.title} /></span>
                    </li>
                ))}
            </ul>
            <div className="scatter__plot" ref={plotRef}>
                <svg className="scatter__svg" viewBox={`0 0 ${width} ${height}`} role="group" aria-label="Job growth and stability across all members"
                    onPointerMove={(event) => { if (event.pointerType !== "touch") { setHoveredKey(nearestPoint(event.clientX, event.clientY)?.key ?? null); } }}
                    onPointerLeave={() => setHoveredKey(null)}
                    onClick={(event) => { const point = nearestPoint(event.clientX, event.clientY); setFocusedKey(point?.key ?? null); setHoveredKey(null); }}>
                    <rect className="scatter__background" width={width} height={height} rx={12} onPointerDown={() => { setFocusedKey(null); setHoveredKey(null); }} />
                    {x.ticks(width < 500 ? 4 : 7).map((tick) => (
                        <g className="scatter__tick" key={tick} transform={`translate(${x(tick)}, 0)`}>
                            <line y1={margin.top} y2={height - margin.bottom} />
                            <text y={height - margin.bottom + 20} textAnchor="middle">{tick}%</text>
                        </g>
                    ))}
                    {y.ticks(5).map((tick) => (
                        <g className="scatter__tick" key={tick} transform={`translate(0, ${y(tick)})`}>
                            <line x1={margin.left} x2={width - margin.right} />
                            <text x={margin.left - 12} dy="0.32em" textAnchor="end">{tick}</text>
                        </g>
                    ))}
                    {minGrowth < 0 && maxGrowth > 0 && <line className="scatter__zero" x1={x(0)} x2={x(0)} y1={margin.top} y2={height - margin.bottom} />}
                    <text className="scatter__axis-label" x={(margin.left + width - margin.right) / 2} y={height - 7} textAnchor="middle">Growth 2019 → 2025</text>
                    <text className="scatter__axis-label" transform={`translate(13, ${height / 2}) rotate(-90)`} textAnchor="middle">Stability score</text>
                    {orderedPoints.map((point) => {
                        const selected = point.key === active?.key;
                        const label = labels.get(point.key)!;
                        return (
                            <g
                                key={point.key}
                                className={`scatter__point${selected ? " is-active" : ""}`}
                                transform={`translate(${point.x}, ${point.y})`}
                                style={{ "--point-color": point.color } as CSSProperties}
                                tabIndex={0}
                                role="button"
                                aria-label={`${point.member.name}, ${cityName(point.city.cityId)}: demand ${formatDemand.format(point.city.current2025)}, growth ${point.city.growthPct}%, stability ${point.city.stabilityScore}`}
                                aria-describedby={selected ? tooltipId : undefined}
                                onFocus={() => { setHoveredKey(null); setFocusedKey(point.key); }}
                                onBlur={() => setFocusedKey(null)}
                                onClick={() => setFocusedKey(point.key)}
                                onKeyDown={(event) => {
                                    if (event.key === "Escape") {
                                        setFocusedKey(null);
                                        setHoveredKey(null);
                                    } else if (event.key === "Enter" || event.key === " ") {
                                        event.preventDefault();
                                        setHoveredKey(null);
                                        setFocusedKey(point.key);
                                    }
                                }}
                            >
                                {point.originX !== point.x && <line className="scatter__connector" x1={point.originX - point.x} x2={0} y1={0} y2={0} />}
                                <circle className="scatter__hit" r={Math.max(13, point.radius + 5)} />
                                <circle className="scatter__halo" r={point.radius + 7} />
                                <circle className="scatter__bubble" r={point.radius} />
                                <text className="scatter__label" x={label.dx} y={label.dy} dy="0.32em" textAnchor={label.anchor}>{cityName(point.city.cityId)}</text>
                            </g>
                        );
                    })}
                    {active && activeLabel && (
                        <g className="scatter__point is-active scatter__active-overlay" transform={`translate(${active.x}, ${active.y})`} style={{ "--point-color": active.color } as CSSProperties} aria-hidden="true">
                            <circle className="scatter__halo" r={active.radius + 7} />
                            <circle className="scatter__bubble" r={active.radius} />
                            <text className="scatter__label" x={activeLabel.dx} y={activeLabel.dy} dy="0.32em" textAnchor={activeLabel.anchor}>{cityName(active.city.cityId)}</text>
                        </g>
                    )}
                </svg>
                {active && (
                    <div className="scatter__tooltip" id={tooltipId} role="tooltip" ref={tooltipRef}
                        style={{ left: tooltipLeft, top: tooltipTop, width: tooltipWidth, "--point-color": active.color } as CSSProperties}>
                        <div className="scatter__tooltip-person"><span className="scatter__swatch" style={{ background: active.color }} />{active.member.name}</div>
                        <strong className="scatter__tooltip-city">{cityName(active.city.cityId)}</strong>
                        <p className="scatter__tooltip-occupation">{active.member.occupation.title}</p>
                        <dl>
                            <div><dt>Monthly demand · 2025</dt><dd>{formatDemand.format(active.city.current2025)}</dd></div>
                            <div><dt>Growth since 2019</dt><dd>{active.city.growthPct > 0 ? "+" : ""}{active.city.growthPct}%</dd></div>
                            <div><dt>Stability score</dt><dd>{active.city.stabilityScore}<span> / 100</span></dd></div>
                        </dl>
                    </div>
                )}
            </div>
            <div className="scatter__guide">
                <span className="scatter__size-key" aria-hidden="true"><i /><i /><i /></span>
                <span>Larger bubbles = higher average monthly demand in 2025</span>
            </div>
        </div>
    );
}
