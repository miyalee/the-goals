import type { CSSProperties, ReactNode } from "react";
import type { Step } from "../data.ts";
import type { ScoresResponse } from "../../../api/src/types.ts";
import { useAnalysis } from "../state/AnalysisContext.tsx";
import { useScores } from "../hooks/useScores.ts";
import StabilityScatter from "../charts/StabilityScatter.tsx";
import DemandTrends from "../charts/DemandTrends.tsx";
import DemandHistory from "../charts/DemandHistory.tsx";
import MarketTreemap from "../charts/MarketTreemap.tsx";
import CareerMatch from "../charts/CareerMatch.tsx";
import AustraliaMap from "../charts/AustraliaMap.tsx";
import { useChartData } from "../hooks/useChartData.ts";
import type { ChartMember, DemandMember, MarketMember } from "../charts/shared.ts";
import { ChartEmpty } from "../charts/ChartFrame.tsx";
import { useEffect, useLayoutEffect, useRef } from "react";
import { MEMBERS, STEPS } from "../data.ts";
import { OFFLINE_MESSAGE, SNAPSHOT_DATE } from "../api.ts";
import { ICONS } from "../assets.ts";
import { Header, HelpBadge, Notice, useNotice } from "./common.tsx";
import SummaryBlock from "./SummaryBlock.tsx";

function SnapshotNotice({ onRetry }: { onRetry: () => void }) {
    const savedOn = new Date(SNAPSHOT_DATE).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" });

    return (
        <p className="snapshot-notice" role="status">
            Live data is unavailable. Showing data saved on {savedOn}.
            <button type="button" onClick={onRetry}>Try again</button>
        </p>
    );
}

function StepProgress({ stepIndex, onStep, notice }: { stepIndex: number; onStep: (index: number) => void; notice: ReactNode }) {
    const progress = stepIndex / (STEPS.length - 1);
    const currentRef = useRef<HTMLLIElement>(null);

    // On narrow screens the step bar scrolls sideways, keep the current step visible
    useEffect(() => {
        currentRef.current?.scrollIntoView({ block: "nearest", inline: "center" });
    }, [stepIndex]);

    return (
        <nav className="step-progress" aria-label="Analysis steps">
            <div className="step-progress__header">
                {notice}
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

type ChartData = ReturnType<typeof useChartData>;
type DataPanelProps = { step: Step; scores: ScoresResponse | null; error: string; chartData: ChartData };

function ChartPanel({ step, stepIndex, scores, error, chartData, retryScores }: DataPanelProps & { stepIndex: number; retryScores: () => void }) {
    const { members, selectedCityIds, toggleCity, setMemberOccupation } = useAnalysis();
    const titleRef = useRef<HTMLHeadingElement>(null);
    useEffect(() => {
        titleRef.current?.focus({ preventScroll: true });
    }, [stepIndex]);

    function renderChart(): ReactNode {
        const resource = step.id === "candidate-cities" || step.id === "recommendation" ? chartData.cities
            : step.id === "job-market" ? chartData.markets
                : step.id === "demand-trends" || step.id === "job-history" ? chartData.demand : null;
        const failure = step.id === "candidate-cities" ? resource?.error : error || resource?.error;
        if (failure) {
            return <div className="chart-load-error" role="alert">
                <p>Unable to load this chart: {failure}</p>
                <button type="button" onClick={() => {
                    if (step.id !== "candidate-cities" && error) {
                        retryScores();
                    }
                    if (resource?.error) {
                        resource.retry();
                    }
                }}>Try again</button>
                {failure === OFFLINE_MESSAGE && (
                    <button type="button" onClick={() => {
                        for (const member of members) {
                            setMemberOccupation(member.id, MEMBERS[member.id].occupation);
                        }
                    }}>Use default occupations</button>
                )}
            </div>;
        }
        if ((resource && !resource.data) || (step.id !== "candidate-cities" && !scores)) {
            return <ChartEmpty>Loading chart data…</ChartEmpty>;
        }
        if (step.id === "candidate-cities") {
            return <AustraliaMap cities={chartData.cities.data!} selectedCities={selectedCityIds} onToggleCity={toggleCity} />;
        }
        if (selectedCityIds.length === 0) {
            return <ChartEmpty>Choose at least one city to compare.</ChartEmpty>;
        }
        if (!scores) {
            return null;
        }
        const chartMembers: ChartMember[] = scores.members.map((member, index) => ({
            ...member, id: members[index].id, name: members[index].name,
        }));
        switch (step.id) {
            case "job-market": {
                const marketMembers: MarketMember[] = chartMembers.map((member) => ({
                    ...member, market: chartData.markets.data!.find((data) => data.occupation.code === member.occupation.code)!,
                }));
                return <MarketTreemap members={marketMembers} selectedCities={selectedCityIds} />;
            }
            case "demand-trends":
            case "job-history": {
                const demandMembers: DemandMember[] = chartMembers.map((member) => ({
                    ...member, demand: chartData.demand.data!.find((data) => data.occupation.code === member.occupation.code)!,
                }));
                return step.id === "demand-trends"
                    ? <DemandTrends members={demandMembers} selectedCities={selectedCityIds} />
                    : <DemandHistory members={demandMembers} selectedCities={selectedCityIds} />;
            }
            case "job-stability":
                return <StabilityScatter members={chartMembers} selectedCities={selectedCityIds} />;
            case "career-match-1":
                return <CareerMatch members={chartMembers} selectedCities={selectedCityIds} household={scores.household} />;
            case "recommendation":
                return <AustraliaMap cities={chartData.cities.data!} selectedCities={selectedCityIds} members={chartMembers} household={scores.household} />;
            default:
                return <ChartEmpty />;
        }
    }

    return (
        <section className="card chart-panel" aria-labelledby="step-title">
            <h1 className="chart-panel__title" id="step-title" tabIndex={-1} ref={titleRef}>
                <span className="number-badge">{stepIndex + 1}</span>
                {step.title}
                {step.titleHelp && <HelpBadge />}
            </h1>
            {renderChart()}
        </section>
    );
}

function SummaryPanel({ step, scores, error, chartData }: DataPanelProps) {
    const bodyRef = useRef<HTMLDivElement>(null);
    const assistantRef = useRef<HTMLDivElement>(null);
    const [notice, showNotice] = useNotice();
    const comingSoon = () => showNotice("The AI assistant is still in development.");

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
                            <SummaryBlock block={block} scores={scores} error={error} key={index}
                                demand={chartData.demand.data} markets={chartData.markets.data}
                                dataError={step.id === "job-market" ? chartData.markets.error : chartData.demand.error} />
                        ))}
                    </div>

                    <div className="assistant" ref={assistantRef}>
                        <div className="assistant__chips">
                            {step.chips.map((chip) => (
                                <button className="prompt-chip" type="button" key={chip} onClick={comingSoon}>
                                    {chip}
                                </button>
                            ))}
                        </div>

                        <form className="assistant__form" onSubmit={(event) => { event.preventDefault(); comingSoon(); }}>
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
            {notice && <Notice text={notice} />}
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
    const { members } = useAnalysis();
    const { scores, source: scoresSource, error, retry: retryScores } = useScores();
    const chartData = useChartData(members.map((member) => member.occupation.code));
    const step = STEPS[stepIndex];
    const sources = [scoresSource, chartData.cities.source, chartData.demand.source, chartData.markets.source];
    const usingSnapshot = sources.includes("snapshot");

    function retryAll() {
        retryScores();
        chartData.cities.retry();
        chartData.demand.retry();
        chartData.markets.retry();
    }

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
                <StepProgress stepIndex={stepIndex} onStep={onStep} notice={usingSnapshot && <SnapshotNotice onRetry={retryAll} />} />
                <div className="analysis__layout">
                    <ChartPanel step={step} stepIndex={stepIndex} scores={scores} error={error} chartData={chartData} retryScores={retryScores} />
                    <SummaryPanel step={step} scores={scores} error={error} chartData={chartData} />
                </div>
            </main>
            <Footer stepIndex={stepIndex} onPrevious={previous} onNext={() => onStep(stepIndex + 1)} />
        </>
    );
}
