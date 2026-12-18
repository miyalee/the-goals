import * as d3 from "d3";
import { useId, useState } from "react";
import type { CSSProperties } from "react";
import type { MarketShare } from "../../../api/src/types.ts";
import { ChartEmpty, ChartMemberHeading, ChartTooltip, useChartSize } from "./ChartFrame.tsx";
import { growthDomain } from "./comparisonTransforms.ts";
import { memberColor } from "./memberColors.ts";
import { cityName } from "./shared.ts";
import type { MarketMember } from "./shared.ts";
import "./comparisonCharts.css";

type Props = { members: MarketMember[]; selectedCities: string[] };
type TreeNode = { children?: TreeNode[]; city?: MarketShare };
const percent = (value: number) => `${value > 0 ? "+" : ""}${value.toFixed(1)}%`;

function MemberMarket({ member, index, selectedCities, domain }: {
    member: MarketMember; index: number; selectedCities: string[]; domain: [number, number];
}) {
    const { ref, width, height } = useChartSize(300);
    const tooltipId = useId();
    const [hovered, setHovered] = useState<string | null>(null);
    const [focused, setFocused] = useState<string | null>(null);
    const baseColor = memberColor(index);
    const color = d3.scaleLinear<string>().domain(domain).range([
        d3.interpolateRgb("#ffffff", baseColor)(0.3),
        d3.color(baseColor)!.darker(0.5).formatHex(),
    ]).clamp(true);
    const cities = member.market.cities.filter((city) => Number.isFinite(city.share) && Number.isFinite(city.growthPct) && city.share >= 0);
    // Keep all eight cities in the tree. Filtering dims cells rather than changing their area.
    const root = d3.hierarchy<TreeNode>({ children: cities.filter((city) => city.share > 0).map((city) => ({ city })) })
        .sum((node) => node.city?.share ?? 0)
        .sort((a, b) => (b.value ?? 0) - (a.value ?? 0) || (a.data.city?.cityId ?? "").localeCompare(b.data.city?.cityId ?? ""));
    const leaves = d3.treemap<TreeNode>().size([width, height]).paddingInner(4).paddingOuter(3).round(true)(root)
        .leaves().filter((leaf) => leaf.data.city && leaf.x1 > leaf.x0 && leaf.y1 > leaf.y0);
    const activeId = hovered ?? focused;
    const active = leaves.find((leaf) => leaf.data.city?.cityId === activeId);
    const zeroCities = cities.filter((city) => city.share === 0);
    const hasData = leaves.length > 0;

    return (
        <section className="market-chart__member" aria-label={`${member.name}'s city market shares`}>
            <ChartMemberHeading member={member} index={index} />
            <div className="market-chart__plot" ref={ref}>
                {hasData ? (
                    <svg className="comparison-chart__svg" viewBox={`0 0 ${width} ${height}`} role="group" aria-label={`City shares of ${member.occupation.title} demand, 2015 to 2025`}
                        onPointerLeave={() => setHovered(null)}
                        onClick={(event) => { if (event.target === event.currentTarget) { setFocused(null); setHovered(null); } }}>
                        {leaves.map((leaf) => {
                            const city = leaf.data.city!;
                            const cellWidth = leaf.x1 - leaf.x0;
                            const cellHeight = leaf.y1 - leaf.y0;
                            const selected = selectedCities.includes(city.cityId);
                            const isActive = activeId === city.cityId;
                            const showName = cellWidth > 74 && cellHeight > 36;
                            const showShare = cellWidth > 52 && cellHeight > 60;
                            const maxLetters = Math.max(1, Math.floor((cellWidth - 20) / 7));
                            const name = cityName(city.cityId);
                            const label = name.length > maxLetters ? `${name.slice(0, maxLetters - 1)}…` : name;
                            const textColor = d3.lab(color(city.growthPct)).l < 58 ? "#ffffff" : "#3b3e4a";
                            return (
                                <g key={city.cityId} className={`market-chart__cell${selected ? "" : " is-muted"}${isActive ? " is-active" : ""}`}
                                    transform={`translate(${leaf.x0},${leaf.y0})`}
                                    style={{ "--cell-color": color(city.growthPct), "--cell-text": textColor } as CSSProperties}
                                    tabIndex={0} role="button"
                                    aria-label={`${name}: ${city.share.toFixed(1)}% of eight-city demand, growth ${percent(city.growthPct)}${selected ? "" : ", not selected"}`}
                                    aria-describedby={isActive ? tooltipId : undefined}
                                    onPointerEnter={(event) => { if (event.pointerType !== "touch") setHovered(city.cityId); }}
                                    onPointerLeave={() => setHovered(null)}
                                    onFocus={() => { setHovered(null); setFocused(city.cityId); }}
                                    onBlur={() => setFocused(null)}
                                    onClick={() => { setHovered(null); setFocused(city.cityId); }}
                                    onKeyDown={(event) => {
                                        if (event.key === "Escape") { setHovered(null); setFocused(null); }
                                        if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setHovered(null); setFocused(city.cityId); }
                                    }}>
                                    <rect width={cellWidth} height={cellHeight} rx={5} />
                                    {showName && <text className="market-chart__name" x={10} y={showShare ? cellHeight / 2 - 3 : cellHeight / 2} dominantBaseline="middle">{label}</text>}
                                    {showShare && <text className="market-chart__share" x={10} y={cellHeight / 2 + 20}>{city.share.toFixed(1)}%</text>}
                                </g>
                            );
                        })}
                    </svg>
                ) : <ChartEmpty>No market share is available for this occupation.</ChartEmpty>}
                {active?.data.city && (
                    <ChartTooltip id={tooltipId} x={(active.x0 + active.x1) / 2} y={(active.y0 + active.y1) / 2} width={width} height={height} color={baseColor}>
                        <strong>{cityName(active.data.city.cityId)}</strong>
                        <p>{member.name} · {member.occupation.title}</p>
                        <dl>
                            <div><dt>Share · 2015–2025</dt><dd>{active.data.city.share.toFixed(1)}%</dd></div>
                            <div><dt>Growth · 2019 → 2025</dt><dd>{percent(active.data.city.growthPct)}</dd></div>
                        </dl>
                        <p>{selectedCities.includes(active.data.city.cityId) ? "Share of this occupation's demand across all eight cities." : "Not selected. Kept in place to preserve the eight-city comparison."}</p>
                    </ChartTooltip>
                )}
            </div>
            <div className="market-chart__legend" aria-label={`Lighter to darker: growth from ${percent(domain[0])} to ${percent(domain[1])}`}>
                <span>{percent(domain[0])}</span>
                <span className="market-chart__gradient" style={{ background: `linear-gradient(90deg, ${color(domain[0])}, ${color(domain[1])})` }} />
                <span>{percent(domain[1])}</span>
            </div>
            {zeroCities.length > 0 && <p className="comparison-chart__note">0% share: {zeroCities.map((city) => cityName(city.cityId)).join(", ")}.</p>}
        </section>
    );
}

export default function MarketTreemap({ members, selectedCities }: Props) {
    const domain = growthDomain(members.flatMap((member) => member.market.cities.map((city) => city.growthPct)));
    if (!members.length) return <ChartEmpty />;
    if (!selectedCities.length) return <ChartEmpty>Choose at least one city to compare.</ChartEmpty>;
    return (
        <div className="market-chart">
            <div className="market-chart__members">
                {members.map((member, index) => <MemberMarket key={`${member.id}:${member.occupation.code}`} member={member} index={index} selectedCities={selectedCities} domain={domain} />)}
            </div>
            <p className="comparison-chart__note">Area = share of average monthly demand, 2015–2025. Darker = higher growth, 2019 → 2025. Dimmed cities are outside your selection.</p>
        </div>
    );
}
