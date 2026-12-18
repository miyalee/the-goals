import type { CSSProperties, ReactNode } from "react";
import type { Step } from "../data.ts";
import type { ScoresResponse } from "../../../api/src/types.ts";
import { useAnalysis } from "../state/AnalysisContext.tsx";
import { useScores } from "../hooks/useScores.ts";
import StabilityScatter from "../charts/StabilityScatter.tsx";
import { useEffect, useLayoutEffect, useRef } from "react";
import { STEPS } from "../data.ts";
import { CHARTS, ICONS } from "../assets.ts";
import { Header, HelpBadge } from "./common.tsx";
import SummaryBlock from "./SummaryBlock.tsx";

function StepProgress({ stepIndex, onStep }: { stepIndex: number; onStep: (index: number) => void }) {
    const progress = stepIndex / (STEPS.length - 1);
    const currentRef = useRef<HTMLLIElement>(null);

    // On narrow screens the step bar scrolls sideways, keep the current step visible
    useEffect(() => {
        currentRef.current?.scrollIntoView({ block: "nearest", inline: "center" });
    }, [stepIndex]);

    return (
        <nav className="step-progress" aria-label="Analysis steps">
            <div className="step-progress__header">
                <h2 className="step-progress__title">Your Members’ Shared Journey Is Ready</h2>
                <span className="step-progress__count">
                    Step {stepIndex + 1}/{STEPS.length}
                </span>
            </div>
            <div className="step-progress__viewport">
                <ol className="step-progress__list" style={{ "--progress": progress } as CSSProperties}>
                    {STEPS.map((step, index) => {
                        let status = "upcoming";
                        let marker: ReactNode = index + 1;

                        if (index < stepIndex) {
                            status = "done";
                            marker = <img src={ICONS.stepCheck} alt="" />;
                        } else if (index === stepIndex) {
                            status = "current";
                        }

                        return (
                            <li
                                className={`step-progress__item is-${status}`}
                                key={step.id}
                                ref={status === "current" ? currentRef : null}
                            >
                                <button
                                    className="step-progress__button"
                                    type="button"
                                    onClick={() => onStep(index)}
                                    aria-current={status === "current" ? "step" : undefined}
                                >
                                    <span className="step-progress__marker">{marker}</span>
                                    <span className="step-progress__label">{step.label}</span>
                                </button>
                            </li>
                        );
                    })}
                </ol>
            </div>
        </nav>
    );
}

function ChartPanel({ step, stepIndex, scores, error }: { step: Step; stepIndex: number; scores: ScoresResponse | null; error: string }) {
    const { members, selectedCityIds } = useAnalysis();
    const titleRef = useRef<HTMLHeadingElement>(null);

    // Move focus to the new title, so screen readers announce the step
    useEffect(() => {
        titleRef.current?.focus({ preventScroll: true });
    }, [stepIndex]);

    // Keep loading, failure and chart rendering separate so each state is easy to follow.
    let content: ReactNode;
    if (step.id !== "job-stability") {
        content = (
            <>
                {step.id !== "candidate-cities" && (
                    <p className="demo-notice">Example chart for Nursing and ICT. Your selections update the Job stability chart.</p>
                )}
                <a
                    className="chart-panel__zoom"
                    href={CHARTS[step.chart]}
                    target="_blank"
                    rel="noopener"
                    title="Open full size"
                >
                    <img className="chart-panel__image" src={CHARTS[step.chart]} alt={step.chartAlt} />
                </a>
                <p className="chart-panel__hint">Tap the chart to open it full size</p>
            </>
        );
    } else if (error) {
        content = <p className="chart-panel__error" role="alert">Unable to load scores: {error}</p>;
    } else if (!scores) {
        content = <p role="status">Loading scores…</p>;
    } else {
        // The API preserves occupation order; Context supplies the matching member identity.
        const chartMembers = scores.members.map((member, index) => ({
            ...member,
            id: members[index].id,
            name: members[index].name,
        }));
        content = <StabilityScatter members={chartMembers} selectedCities={selectedCityIds} />;
    }

    return (
        <section className="card chart-panel" aria-labelledby="step-title">
            <h1 className="chart-panel__title" id="step-title" tabIndex={-1} ref={titleRef}>
                <span className="number-badge">{stepIndex + 1}</span>
                {step.id === "job-stability" ? "Job stability" : step.title}
                {step.titleHelp && <HelpBadge />}
            </h1>
            {content}
        </section>
    );
}

function SummaryPanel({ step, scores, error }: { step: Step; scores: ScoresResponse | null; error: string }) {
    const bodyRef = useRef<HTMLDivElement>(null);
    const assistantRef = useRef<HTMLDivElement>(null);

    useLayoutEffect(() => {
        const body = bodyRef.current;
        const assistant = assistantRef.current;
        if (!body || !assistant) {
            return;
        }

        // Match the scroll clearance to the floating controls, including wrapped chips.
        const updateClearance = () => {
            body.style.setProperty("--assistant-height", `${assistant.getBoundingClientRect().height}px`);
        };
        updateClearance();
        const observer = new ResizeObserver(updateClearance);
        observer.observe(assistant);
        return () => observer.disconnect();
    }, []);

    return (
        <div className="side-column">
            <aside className={`card summary ${step.highlight ? "summary--highlight" : ""}`} aria-label="Quick Summary">
                <h2 className="summary__title">
                    <img src={ICONS.summaryBadge} alt="" />
                    Quick Summary
                </h2>
                <div className="summary__body" ref={bodyRef}>
                    <div className="summary__content" role="region" aria-label="Summary details" tabIndex={0} key={step.id}>
                        {step.summary.map((block, index) => (
                            <SummaryBlock block={block} scores={scores} error={error} key={index} />
                        ))}
                    </div>

                    <div className="assistant" ref={assistantRef}>
                        <div className="assistant__chips">
                            {step.chips.map((chip) => (
                                <button className="prompt-chip" type="button" key={chip}>
                                    {chip}
                                </button>
                            ))}
                        </div>

                        {/* The AI assistant is a visual demo, so the form does nothing yet */}
                        <form className="assistant__form" onSubmit={(event) => event.preventDefault()}>
                            <img className="assistant__sparkle" src={ICONS.sparkle} alt="" />
                            <input
                                className="assistant__input"
                                type="text"
                                placeholder="Ask Our AI Assistant"
                                aria-label="Ask Our AI Assistant"
                            />
                            <button className="assistant__send" type="submit" aria-label="Send">
                                <img src={ICONS.sendButton} alt="" />
                            </button>
                        </form>
                    </div>
                </div>
            </aside>
        </div>
    );
}

function Footer({ stepIndex, onPrevious, onNext }: { stepIndex: number; onPrevious: () => void; onNext: () => void }) {
    const isLast = stepIndex === STEPS.length - 1;

    return (
        <footer className="app-footer">
            <button className="button button--grey" type="button" onClick={onPrevious}>
                <img src={ICONS.arrowLeft} alt="" />
                Previous
            </button>

            <div className="app-footer__next">
                <button
                    className={`button button--primary ${isLast ? "" : "button--next"}`}
                    type="button"
                    onClick={isLast ? undefined : onNext}
                >
                    {isLast ? "Export Final Report" : "Next"}
                    <img src={ICONS.arrowRight} alt="" />
                </button>
            </div>
        </footer>
    );
}

export default function AnalysisScreen({ stepIndex, onHome, onStep }: { stepIndex: number; onHome: () => void; onStep: (index: number) => void }) {
    // One request feeds both chart and summary; changing steps does not refetch scores.
    const { scores, error } = useScores();
    const step = STEPS[stepIndex];

    function previous() {
        if (stepIndex === 0) {
            onHome();
        } else {
            onStep(stepIndex - 1);
        }
    }

    return (
        <>
            <Header onHome={onHome} />
            <main className="analysis">
                <StepProgress stepIndex={stepIndex} onStep={onStep} />
                <div className="analysis__layout">
                    <ChartPanel step={step} stepIndex={stepIndex} scores={scores} error={error} />
                    <SummaryPanel step={step} scores={scores} error={error} />
                </div>
            </main>
            <Footer stepIndex={stepIndex} onPrevious={previous} onNext={() => onStep(stepIndex + 1)} />
        </>
    );
}
