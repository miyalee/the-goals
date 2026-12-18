import * as d3 from "d3";
import { useId, useMemo, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import TruncatedText from "../components/TruncatedText.tsx";
import { ChartEmpty, ChartMemberHeading, ChartTooltip, useChartSize } from "./ChartFrame.tsx";
import { buildDemandHistory, HISTORY_YEARS } from "./demandTransforms.ts";
import type { HistorySeries } from "./demandTransforms.ts";
import { memberColor } from "./memberColors.ts";
import { cityName, formatDemand } from "./shared.ts";
import type { DemandMember } from "./shared.ts";
import "./timeSeries.css";

type Props = { members: DemandMember[]; selectedCities: string[] };
type CellPosition = { row: number; year: number };
const top = 25;
const cellKey = (cityId: string, year: string) => `${cityId}:${year}`;

function DemandHistoryPanel({ member, history, index, selectedCities, maxDemand }: {
    member: DemandMember;
    history: HistorySeries[];
    index: number;
    selectedCities: string[];
    maxDemand: number;
}) {
    const rows = history.filter((row) => selectedCities.includes(row.cityId));
    const { ref, width, height } = useChartSize(250);
    const cells = useRef(new Map<string, SVGRectElement>());
    const tooltipId = useId();
    const [hovered, setHovered] = useState<string | null>(null);
    const [focused, setFocused] = useState<string | null>(null);
    const [tabStop, setTabStop] = useState<string | null>(null);
    const labelWidth = width < 300 ? 76 : 100;
    const plotWidth = Math.max(105, width - labelWidth);
    const plotHeight = Math.max(200, height);
    const rowHeight = (plotHeight - top - 8) / Math.max(1, rows.length);
    const x = d3.scaleBand<string>().domain(HISTORY_YEARS).range([0, plotWidth]).paddingInner(0.12);
    const baseColor = memberColor(index);
    const colour = d3.scaleLinear<string>().domain([0, maxDemand * 0.4, maxDemand]).range([
        d3.interpolateRgb("#ffffff", baseColor)(0.15),
        baseColor,
        d3.color(baseColor)!.darker(1.8).formatHex(),
    ]).clamp(true);
    const firstKey = rows.length ? cellKey(rows[0].cityId, HISTORY_YEARS[0]) : null;
    const currentTabStop = rows.some((row) => row.cells.some((cell) => cellKey(row.cityId, cell.year) === tabStop)) ? tabStop : firstKey;
    const activeKey = hovered ?? focused;
    const activeRow = rows.find((row) => row.cells.some((cell) => cellKey(row.cityId, cell.year) === activeKey));
    const activeCell = activeRow?.cells.find((cell) => cellKey(activeRow.cityId, cell.year) === activeKey);
    const activeRowIndex = activeRow ? rows.indexOf(activeRow) : -1;

    function navigate(event: KeyboardEvent<SVGRectElement>, row: number, year: number) {
        if (event.key === "Escape") {
            setHovered(null);
            setFocused(null);
            return;
        }
        if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            setHovered(null);
            setFocused(cellKey(rows[row].cityId, HISTORY_YEARS[year]));
            return;
        }
        const moves: Record<string, CellPosition> = {
            ArrowLeft: { row, year: year - 1 },
            ArrowRight: { row, year: year + 1 },
            ArrowUp: { row: row - 1, year },
            ArrowDown: { row: row + 1, year },
            Home: { row, year: 0 },
            End: { row, year: HISTORY_YEARS.length - 1 },
        };
        const move = moves[event.key];
        if (!move) {
            return;
        }
        event.preventDefault();
        const nextRow = Math.max(0, Math.min(rows.length - 1, move.row));
        const nextYear = Math.max(0, Math.min(HISTORY_YEARS.length - 1, move.year));
        const key = cellKey(rows[nextRow].cityId, HISTORY_YEARS[nextYear]);
        setTabStop(key);
        setHovered(null);
        setFocused(key);
        cells.current.get(key)?.focus({ preventScroll: true });
    }

    if (!rows.length) {
        return <ChartEmpty>No demand history is available for {member.name}.</ChartEmpty>;
    }

    return (
        <section className="time-series__panel history__panel" aria-label={`${member.name}: annual demand history`}>
            <ChartMemberHeading member={member} index={index} />
            <div className="history__viewport" ref={ref} style={{ gridTemplateColumns: `${labelWidth}px minmax(0, 1fr)` }}>
                <div className="history__labels" style={{ paddingTop: top }}>
                    {rows.map((row) => <div className={`history__city${activeRow?.cityId === row.cityId ? " is-active" : ""}`} key={row.cityId} style={{ height: rowHeight }}>
                        <TruncatedText text={cityName(row.cityId)} />
                    </div>)}
                </div>
                <svg className="history__svg" width={plotWidth} height={plotHeight} viewBox={`0 0 ${plotWidth} ${plotHeight}`}
                    role="group" aria-label={`Annual average monthly demand for ${member.occupation.title}, 2019 to 2025. Use arrow keys to move between years and cities.`}
                    onPointerLeave={() => setHovered(null)}>
                    {HISTORY_YEARS.map((year) => <g key={year} className="history__year">
                        <text x={x(year)! + x.bandwidth() / 2} y={14} textAnchor="middle" style={{ fontSize: width < 300 ? 9 : 10 }}>{year}</text>
                    </g>)}
                    {rows.map((row, rowIndex) => <g key={row.cityId}>
                        {row.cells.map((cell, yearIndex) => {
                            const key = cellKey(row.cityId, cell.year);
                            const selected = key === activeKey;
                            return <rect key={cell.year} ref={(element) => { if (element) { cells.current.set(key, element); } else { cells.current.delete(key); } }}
                                className={`history__cell${selected ? " is-active" : ""}${cell.average === null ? " is-unavailable" : ""}`}
                                x={x(cell.year)} y={top + rowIndex * rowHeight} width={x.bandwidth()} height={rowHeight - 4} rx={3}
                                fill={cell.average === null ? "#edf0f4" : colour(cell.average)}
                                tabIndex={key === currentTabStop ? 0 : -1} role="button"
                                aria-label={`${cityName(row.cityId)}, ${cell.year}: ${cell.average === null ? "annual demand unavailable" : `average monthly demand ${formatDemand.format(cell.average)}`}`}
                                aria-describedby={selected ? tooltipId : undefined}
                                onFocus={() => { setTabStop(key); setHovered(null); setFocused(key); }}
                                onBlur={() => setFocused(null)}
                                onPointerEnter={(event) => { if (event.pointerType !== "touch") { setHovered(key); } }}
                                onPointerLeave={() => setHovered(null)}
                                onClick={() => { setTabStop(key); setHovered(null); setFocused(key); }}
                                onKeyDown={(event) => navigate(event, rowIndex, yearIndex)} />;
                        })}
                    </g>)}
                    {activeRow && activeCell && <rect className="history__active-cell" aria-hidden="true"
                        x={x(activeCell.year)! - 1.5} y={top + activeRowIndex * rowHeight - 1.5}
                        width={x.bandwidth() + 3} height={rowHeight - 1} rx={3.5}
                        fill={activeCell.average === null ? "#edf0f4" : colour(activeCell.average)} />}
                </svg>
                {activeRow && activeCell && <ChartTooltip id={tooltipId}
                    x={labelWidth + x(activeCell.year)! + x.bandwidth() / 2}
                    y={top + activeRowIndex * rowHeight + rowHeight / 2}
                    width={width} height={plotHeight} color={baseColor}>
                    <strong>{cityName(activeRow.cityId)}</strong>
                    <p>{member.name} · {activeCell.year}</p>
                    {activeCell.average !== null ? <>
                        <dl><div><dt>Average monthly demand</dt><dd>{formatDemand.format(activeCell.average)}</dd></div></dl>
                    </> : <p>All 12 months are needed to calculate this year's average.</p>}
                </ChartTooltip>}
            </div>
            <div className="history__key" aria-label={`Average monthly demand: lighter is 0, darker is ${formatDemand.format(maxDemand)}`}>
                <span>0</span>
                <span className="history__gradient" style={{ background: `linear-gradient(90deg, ${colour(0)}, ${colour(maxDemand * 0.4)} 40%, ${colour(maxDemand)})` }} />
                <span>{formatDemand.format(maxDemand)}</span>
            </div>
        </section>
    );
}

export default function DemandHistory({ members, selectedCities }: Props) {
    const prepared = useMemo(() => members.map((member) => ({ member, history: buildDemandHistory(member.demand.points) })), [members]);
    // Keep the scale fixed across members and city filters so equal demand has equal intensity.
    const maxValue = d3.max(prepared.flatMap(({ history }) => history.flatMap((row) => row.cells)), (cell) => cell.average ?? 0) ?? 0;
    const maxDemand = d3.scaleLinear().domain([0, Math.max(1, maxValue)]).nice().domain()[1];
    if (!selectedCities.length) {
        return <ChartEmpty>Choose a city to compare demand history.</ChartEmpty>;
    }
    if (!prepared.some(({ history }) => history.some((row) => selectedCities.includes(row.cityId)))) {
        return <ChartEmpty />;
    }
    return <div className="time-series time-series--history">
        <div className="history__panels">
            {prepared.map(({ member, history }, index) => <DemandHistoryPanel key={`${member.id}:${member.occupation.code}`}
                member={member} history={history} index={index} selectedCities={selectedCities} maxDemand={maxDemand} />)}
        </div>
        <p className="time-series__note">Each cell shows a year's average monthly hiring demand, from January to December. Darker shades mean higher demand.</p>
    </div>;
}
