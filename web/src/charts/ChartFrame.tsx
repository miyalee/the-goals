import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { CSSProperties, ReactNode } from "react";
import type { ChartMember } from "./shared.ts";
import { memberColor } from "./memberColors.ts";
import TruncatedText from "../components/TruncatedText.tsx";
import "./charts.css";

export function useChartSize(initialHeight = 360) {
    const ref = useRef<HTMLDivElement>(null);
    const [size, setSize] = useState({ width: 640, height: initialHeight });
    useLayoutEffect(() => {
        const element = ref.current;
        if (!element) {
            return;
        }
        const observer = new ResizeObserver(([entry]) => {
            const { width, height } = entry.contentRect;
            if (width > 0 && height > 0) {
                setSize({ width, height });
            }
        });
        observer.observe(element);
        return () => observer.disconnect();
    }, []);
    return { ref, ...size };
}

export function ChartMemberHeading({ member, index }: { member: ChartMember; index: number }) {
    return (
        <div className="chart-member" style={{ "--member-color": memberColor(index) } as CSSProperties}>
            <span className="chart-member__dot" />
            <div className="chart-member__text">
                <strong>{member.name}</strong>
                <TruncatedText className="chart-member__occupation" text={member.occupation.title} />
            </div>
        </div>
    );
}

type TooltipProps = {
    id?: string;
    x: number;
    y: number;
    width: number;
    height: number;
    color?: string;
    children: ReactNode;
};

export function ChartTooltip({ id, x, y, width, height, color = "#8b72cf", children }: TooltipProps) {
    const anchorRef = useRef<HTMLSpanElement>(null);
    const tooltipRef = useRef<HTMLDivElement>(null);
    const [position, setPosition] = useState({ left: 0, top: 0, visible: false });
    const tooltipWidth = Math.max(120, Math.min(250, width - 16));
    useLayoutEffect(() => {
        const parent = anchorRef.current?.parentElement;
        const tooltip = tooltipRef.current;
        if (!parent || !tooltip) {
            return;
        }
        const place = () => {
            const rect = parent.getBoundingClientRect();
            const tooltipHeight = tooltip.getBoundingClientRect().height;
            const localLeft = x + 18 + tooltipWidth <= width ? x + 18 : x - tooltipWidth - 18;
            const left = Math.max(8, Math.min(rect.left + localLeft, window.innerWidth - tooltipWidth - 8));
            const preferredTop = rect.top + y - tooltipHeight / 2;
            const localTop = height >= tooltipHeight + 16
                ? Math.max(rect.top + 8, Math.min(preferredTop, rect.top + height - tooltipHeight - 8))
                : preferredTop;
            const top = Math.max(8, Math.min(localTop, window.innerHeight - tooltipHeight - 8));
            // A portal escapes clipping, but its source point must still be visible in the chart.
            let clipLeft = 0;
            let clipTop = 0;
            let clipRight = window.innerWidth;
            let clipBottom = window.innerHeight;
            for (let ancestor: HTMLElement | null = parent; ancestor; ancestor = ancestor.parentElement) {
                const style = getComputedStyle(ancestor);
                const bounds = ancestor.getBoundingClientRect();
                if (/auto|scroll|hidden|clip/.test(style.overflowX)) {
                    clipLeft = Math.max(clipLeft, bounds.left);
                    clipRight = Math.min(clipRight, bounds.right);
                }
                if (/auto|scroll|hidden|clip/.test(style.overflowY)) {
                    clipTop = Math.max(clipTop, bounds.top);
                    clipBottom = Math.min(clipBottom, bounds.bottom);
                }
            }
            const visible = rect.top + y >= clipTop && rect.top + y <= clipBottom
                && rect.left + x >= clipLeft && rect.left + x <= clipRight;
            setPosition({ left, top, visible });
        };
        place();
        const observer = new ResizeObserver(place);
        observer.observe(tooltip);
        window.addEventListener("scroll", place, true);
        window.addEventListener("resize", place);
        return () => {
            observer.disconnect();
            window.removeEventListener("scroll", place, true);
            window.removeEventListener("resize", place);
        };
    }, [x, y, width, height, tooltipWidth]);
    // A portal keeps dense or internally scrolling charts from clipping the floating details.
    return <>
        <span ref={anchorRef} className="chart-tooltip-anchor" aria-hidden="true" />
        {createPortal(
            <div ref={tooltipRef} id={id} role="tooltip" className="chart-tooltip"
                style={{ left: position.left, top: position.top, width: tooltipWidth,
                    visibility: position.visible ? "visible" : "hidden", "--member-color": color } as CSSProperties}>
                {children}
            </div>, document.body,
        )}
    </>;
}

export function ChartEmpty({ children = "No data is available for this selection." }: { children?: ReactNode }) {
    return <p className="chart-empty" role="status">{children}</p>;
}
