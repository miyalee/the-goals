import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

type Props = { text: string; className?: string };

// The full text remains accessible; the popup is shown only when visually clipped.
export default function TruncatedText({ text, className = "" }: Props) {
    const textRef = useRef<HTMLSpanElement>(null);
    const popupRef = useRef<HTMLSpanElement>(null);
    const id = useId();
    const [truncated, setTruncated] = useState(false);
    const [open, setOpen] = useState(false);
    const [position, setPosition] = useState({ left: 0, top: 0, width: 260 });

    useLayoutEffect(() => {
        const element = textRef.current;
        if (!element) {
            return;
        }
        const measure = () => setTruncated(element.scrollWidth > element.clientWidth + 1);
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(element);
        return () => observer.disconnect();
    }, [text]);

    useLayoutEffect(() => {
        if (!open || !truncated || !textRef.current) {
            return;
        }
        const rect = textRef.current.getBoundingClientRect();
        const width = Math.min(280, Math.max(100, text.length * 6.6 + 24), window.innerWidth - 24);
        const height = popupRef.current?.getBoundingClientRect().height ?? 48;
        const left = Math.max(12, Math.min(rect.left, window.innerWidth - width - 12));
        const top = rect.bottom + height + 10 < window.innerHeight
            ? rect.bottom + 7 : Math.max(8, rect.top - height - 7);
        setPosition({ left, top, width });
    }, [open, truncated, text]);

    useEffect(() => {
        if (!open) {
            return;
        }
        const close = () => setOpen(false);
        window.addEventListener("scroll", close, true);
        window.addEventListener("resize", close);
        return () => {
            window.removeEventListener("scroll", close, true);
            window.removeEventListener("resize", close);
        };
    }, [open]);

    function showAfterFocusScroll() {
        // Focusing can scroll the summary; measure after that scroll to place the popup nearby.
        requestAnimationFrame(() => {
            if (document.activeElement === textRef.current) {
                setOpen(true);
            }
        });
    }

    return (
        <span className={`truncated-text ${className}`}>
            <span
                ref={textRef}
                className="truncated-text__value"
                tabIndex={truncated ? 0 : undefined}
                aria-describedby={open && truncated ? id : undefined}
                onMouseEnter={() => setOpen(true)}
                onMouseLeave={() => setOpen(false)}
                onFocus={showAfterFocusScroll}
                onBlur={() => setOpen(false)}
                onClick={() => setOpen(true)}
                onKeyDown={(event) => {
                    if (event.key === "Escape") {
                        setOpen(false);
                    } else if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        setOpen(true);
                    }
                }}
            >
                {text}
            </span>
            {/* Render outside the card so overflow scrolling does not clip the full name. */}
            {open && truncated && createPortal(
                <span ref={popupRef} id={id} role="tooltip" className="full-name-tooltip" style={position}>{text}</span>,
                document.body,
            )}
        </span>
    );
}
