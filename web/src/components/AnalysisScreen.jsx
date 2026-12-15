import { useEffect, useRef } from "react";
import { STEPS } from "../data.js";
import { CHARTS, ICONS } from "../assets.js";
import { Header, HelpBadge } from "./common.jsx";
import SummaryBlock from "./SummaryBlock.jsx";

function StepProgress({ stepIndex, onStep }) {
    const progress = stepIndex / (STEPS.length - 1);
    const currentRef = useRef(null);

    // On narrow screens the step bar scrolls sideways, keep the current step visible
    useEffect(() => {
        currentRef.current.scrollIntoView({ block: "nearest", inline: "center" });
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
                <ol className="step-progress__list" style={{ "--progress": progress }}>
                    {STEPS.map((step, index) => {
                        let status = "upcoming";
                        let marker = index + 1;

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

function ChartPanel({ step, stepIndex }) {
    const titleRef = useRef(null);

    // Move focus to the new title, so screen readers announce the step
    useEffect(() => {
        titleRef.current.focus({ preventScroll: true });
    }, [stepIndex]);

    return (
        <section className="card chart-panel" aria-labelledby="step-title">
            <h1 className="chart-panel__title" id="step-title" tabIndex={-1} ref={titleRef}>
                <span className="number-badge">{stepIndex + 1}</span>
                {step.title}
                {step.titleHelp && <HelpBadge />}
            </h1>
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
        </section>
    );
}

function SummaryPanel({ step, cities }) {
    return (
        <div className="side-column">
            <aside className={`card summary ${step.highlight ? "summary--highlight" : ""}`} aria-label="Quick Summary">
                <h2 className="summary__title">
                    <img src={ICONS.summaryBadge} alt="" />
                    Quick Summary
                </h2>
                {step.summary.map((block, index) => (
                    <SummaryBlock block={block} cities={cities} key={index} />
                ))}
            </aside>

            <div className="assistant">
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
    );
}

function Footer({ stepIndex, onPrevious, onNext }) {
    const isLast = stepIndex === STEPS.length - 1;

    return (
        <footer className="app-footer">
            <button className="button button--grey" type="button" onClick={onPrevious}>
                <img src={ICONS.arrowLeft} alt="" />
                Previous
            </button>

            <div className="app-footer__next">
                {!isLast && (
                    <p className="footer__up-next">
                        <span>Up next</span>
                        <strong>{STEPS[stepIndex + 1].label}</strong>
                    </p>
                )}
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

export default function AnalysisScreen({ stepIndex, cities, onHome, onStep }) {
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
                    <ChartPanel step={step} stepIndex={stepIndex} />
                    <SummaryPanel step={step} cities={cities} />
                </div>
            </main>
            <Footer stepIndex={stepIndex} onPrevious={previous} onNext={() => onStep(stepIndex + 1)} />
        </>
    );
}
