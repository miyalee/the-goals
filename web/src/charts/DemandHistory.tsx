import * as d3 from "d3";
import { useId, useMemo, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import TruncatedText from "../components/TruncatedText.tsx";
import { ChartEmpty, ChartMemberHeading, ChartTooltip, useChartSize } from "./ChartFrame.tsx";
import { buildDemandHistory, HISTORY_MONTHS } from "./demandTransforms.ts";
import { memberColor } from "./memberColors.ts";
import { cityName, formatDemand, formatMonth } from "./shared.ts";
import type { DemandMember } from "./shared.ts";
import "./timeSeries.css";

type Props = { members: DemandMember[]; selectedCities: string[] };
type CellPosition = { row: number; month: number };
const labelWidth = 124;
const rowHeight = 28;
const top = 25;
// Keep the same colour meaning for every city/member, including after filtering.
const indexColor = d3.scaleDiverging(d3.interpolateRdYlGn).domain([50, 100, 150]).clamp(true);
const cellKey = (cityId: string, month: string) => `${cityId}:${month}`;

function DemandHistoryPanel({ member, index, selectedCities }: { member: DemandMember; index: number; selectedCities: string[] }) {
    const history = useMemo(() => buildDemandHistory(member.demand.points), [member.demand.points]);
    const rows = history.filter((row) => selectedCities.includes(row.cityId));
    const { ref, width } = useChartSize(300);
    const scrollRef = useRef<HTMLDivElement>(null);
    const cells = useRef(new Map<string, SVGRectElement>());
    const tooltipId = useId();
    const gradientId = useId();
    const [scrollLeft, setScrollLeft] = useState(0);
    const [hovered, setHovered] = useState<string | null>(null);
    const [focused, setFocused] = useState<string | null>(null);
    const [tabStop, setTabStop] = useState<string | null>(null);
    const firstKey = rows.length ? cellKey(rows[0].cityId, HISTORY_MONTHS[0]) : null;
    const currentTabStop = rows.some((row) => row.cells.some((cell) => cellKey(row.cityId, cell.month) === tabStop)) ? tabStop : firstKey;
    const plotWidth = Math.max(672, width - labelWidth);
    const plotHeight = top + rows.length * rowHeight + 8;
    const x = d3.scaleBand<string>().domain(HISTORY_MONTHS).range([0, plotWidth]).paddingInner(0.08);
    const activeKey = hovered ?? focused;
    // Array.find keeps the selected cell tied to its city/month even when filters reorder rows.
    const activeRow = rows.find((row) => row.cells.some((cell) => cellKey(row.cityId, cell.month) === activeKey));
    const activeCell = activeRow?.cells.find((cell) => cellKey(activeRow.cityId, cell.month) === activeKey);
    const activeRowIndex = activeRow ? rows.indexOf(activeRow) : -1;
    const activeX = activeCell ? labelWidth + x(activeCell.month)! + x.bandwidth() / 2 - scrollLeft : 0;
    const activeInView = activeX >= labelWidth && activeX <= width;

    function navigate(event: KeyboardEvent<SVGRectElement>, row: number, month: number) {
        if (event.key === "Escape") {
            setHovered(null);
            setFocused(null);
            return;
        }
        if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            setHovered(null);
            setFocused(cellKey(rows[row].cityId, HISTORY_MONTHS[month]));
            return;
        }
        const moves: Record<string, CellPosition> = {
            ArrowLeft: { row, month: month - 1 },
            ArrowRight: { row, month: month + 1 },
            ArrowUp: { row: row - 1, month },
            ArrowDown: { row: row + 1, month },
            Home: { row, month: 0 },
            End: { row, month: HISTORY_MONTHS.length - 1 },
            PageUp: { row, month: month - 12 },
            PageDown: { row, month: month + 12 },
        };
        const move = moves[event.key];
        if (!move) {
            return;
        }
        event.preventDefault();
        const nextRow = Math.max(0, Math.min(rows.length - 1, move.row));
        const nextMonth = Math.max(0, Math.min(HISTORY_MONTHS.length - 1, move.month));
        const key = cellKey(rows[nextRow].cityId, HISTORY_MONTHS[nextMonth]);
        setTabStop(key);
        setHovered(null);
        setFocused(key);
        const cell = cells.current.get(key);
        cell?.focus({ preventScroll: true });
        // Move only the inner grid; keep the city labels and page position steady.
        const scroll = scrollRef.current;
        if (scroll) {
            const left = x(HISTORY_MONTHS[nextMonth])!;
            if (left < scroll.scrollLeft) {
                scroll.scrollLeft = left;
            } else if (left + x.bandwidth() > scroll.scrollLeft + scroll.clientWidth) {
                scroll.scrollLeft = left + x.bandwidth() - scroll.clientWidth;
            }
        }
    }

    if (!rows.length) {
        return <ChartEmpty>No demand history is available for {member.name}.</ChartEmpty>;
    }

    return (
        <section className="time-series__panel history__panel" aria-label={`${member.name}: demand history`}>
            <ChartMemberHeading member={member} index={index} />
            <div className="history__viewport" ref={ref}>
                <div className="history__labels" style={{ paddingTop: top }}>
                    {rows.map((row) => <div className={`history__city${activeRow?.cityId === row.cityId ? " is-active" : ""}`} key={row.cityId} style={{ height: rowHeight }}>
                        <TruncatedText text={cityName(row.cityId)} />
                    </div>)}
                </div>
                <div className="history__scroll" ref={scrollRef} onScroll={(event) => { setScrollLeft(event.currentTarget.scrollLeft); setHovered(null); }}>
                    <svg className="history__svg" width={plotWidth} height={plotHeight} viewBox={`0 0 ${plotWidth} ${plotHeight}`}
                        role="group" aria-label={`Demand index for ${member.occupation.title}, 2019 to 2025. Use arrow keys to move between months and cities.`}
                        onPointerLeave={() => setHovered(null)}>
                        {HISTORY_MONTHS.filter((month) => month.endsWith("-01")).map((month) => <g key={month} className="history__year">
                            <text x={x(month)! + x.step() * 6} y={14} textAnchor="middle">{month.slice(0, 4)}</text>
                            <line x1={x(month)} x2={x(month)} y1={top - 5} y2={plotHeight} />
                        </g>)}
                        {rows.map((row, rowIndex) => <g key={row.cityId}>
                            {row.cells.map((cell, monthIndex) => {
                                const key = cellKey(row.cityId, cell.month);
                                const selected = key === activeKey;
                                return <rect key={cell.month} ref={(element) => { if (element) { cells.current.set(key, element); } else { cells.current.delete(key); } }}
                                    className={`history__cell${selected ? " is-active" : ""}${cell.index === null ? " is-unavailable" : ""}`}
                                    x={x(cell.month)} y={top + rowIndex * rowHeight} width={x.bandwidth()} height={rowHeight - 4} rx={2}
                                    fill={cell.index === null ? "#edf0f4" : indexColor(cell.index)}
                                    tabIndex={key === currentTabStop ? 0 : -1} role="button"
                                    aria-label={`${cityName(row.cityId)}, ${formatMonth(cell.month)}: ${cell.index === null ? "index unavailable" : `12-month average demand index ${cell.index.toFixed(1)}, 2019 average equals 100`}`}
                                    aria-describedby={selected ? tooltipId : undefined}
                                    onFocus={() => { setTabStop(key); setHovered(null); setFocused(key); }}
                                    onBlur={() => setFocused(null)}
                                    onPointerEnter={(event) => { if (event.pointerType !== "touch") { setHovered(key); } }}
                                    onClick={() => { setTabStop(key); setHovered(null); setFocused(key); }}
                                    onKeyDown={(event) => navigate(event, rowIndex, monthIndex)} />;
                            })}
                        </g>)}
                        {activeRow && activeCell && <rect className="history__active-cell" aria-hidden="true"
                            x={x(activeCell.month)! - 1.5} y={top + activeRowIndex * rowHeight - 1.5}
                            width={x.bandwidth() + 3} height={rowHeight - 1} rx={3}
                            fill={activeCell.index === null ? "#edf0f4" : indexColor(activeCell.index)} />}
                    </svg>
                </div>
                {activeRow && activeCell && activeInView && <ChartTooltip id={tooltipId}
                    x={activeX}
                    y={top + activeRowIndex * rowHeight + rowHeight / 2}
                    width={width} height={plotHeight} color={memberColor(index)}>
                    <strong>{cityName(activeRow.cityId)}</strong>
                    <p>{member.name} · {formatMonth(activeCell.month)}</p>
                    {activeCell.index !== null ? <>
                        <dl>
                            <div><dt>12-month demand index</dt><dd>{activeCell.index.toFixed(1)}</dd></div>
                            <div><dt>12-month mean demand</dt><dd>{formatDemand.format(activeCell.average!)}</dd></div>
                            <div><dt>2019 mean demand</dt><dd>{formatDemand.format(activeRow.baseline!)}</dd></div>
                        </dl>
                        <p>100 = the city's 2019 average. The index smooths the current and previous 11 months.</p>
                    </> : <p>A complete 2019 baseline and 12 months of demand are needed to calculate this index.</p>}
                </ChartTooltip>}
            </div>
            <div className="history__key" aria-label="Colour scale: 50 or below is lower, 100 is the 2019 average, 150 or above is higher">
                <svg width="220" height="30" viewBox="0 0 220 30" aria-hidden="true">
                    <defs><linearGradient id={gradientId}>
                        {d3.range(0, 1.01, 0.1).map((stop) => <stop key={stop} offset={`${stop * 100}%`} stopColor={indexColor(50 + stop * 100)} />)}
                    </linearGradient></defs>
                    <rect x={5} y={1} width={210} height={7} rx={3.5} fill={`url(#${gradientId})`} />
                    <text x={5} y={24}>≤ 50</text><text x={110} y={24} textAnchor="middle">100</text><text x={215} y={24} textAnchor="end">≥ 150</text>
                </svg>
                <span>Lower demand → 2019 average → Higher demand</span>
            </div>
        </section>
    );
}

export default function DemandHistory({ members, selectedCities }: Props) {
    if (!selectedCities.length) {
        return <ChartEmpty>Choose a city to compare demand history.</ChartEmpty>;
    }
    if (!members.length || !members.some((member) => member.demand.points.some((point) => selectedCities.includes(point.cityId)))) {
        return <ChartEmpty />;
    }
    return <div className="time-series time-series--history">
        <p className="time-series__note">Demand index · 2019–2025 · 12-month rolling average. Each city's 2019 average = 100.</p>
        {members.map((member, index) => <DemandHistoryPanel key={`${member.id}:${member.occupation.code}`} member={member} index={index} selectedCities={selectedCities} />)}
    </div>;
}
