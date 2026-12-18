import { useEffect, useState } from "react";
import type { ScoresResponse } from "../../../api/src/types.ts";
import { api } from "../api.ts";
import { useAnalysis } from "../state/AnalysisContext.tsx";

type ScoreRequest = {
    codes: string;
    scores: ScoresResponse | null;
    error: string;
};

export function useScores() {
    const { members } = useAnalysis();
    // Only occupation changes require new scores; selected cities are filtered locally.
    const codes = members.map((member) => member.occupation.code).join(",");
    const [attempt, setAttempt] = useState(0);
    const [result, setResult] = useState<ScoreRequest>({ codes: "", scores: null, error: "" });

    useEffect(() => {
        // Cleanup cancels the previous request; the guard also prevents a late result from winning.
        const controller = new AbortController();
        setResult({ codes, scores: null, error: "" });
        api.scores(codes.split(","), controller.signal)
            .then((scores) => {
                if (!controller.signal.aborted) {
                    setResult({ codes, scores, error: "" });
                }
            })
            .catch((error: unknown) => {
                if (!controller.signal.aborted) {
                    setResult({ codes, scores: null, error: error instanceof Error ? error.message : "Unable to load scores" });
                }
            });
        return () => controller.abort();
    }, [codes, attempt]);

    // Hide previous results immediately when the requested occupations change.
    const current = result.codes === codes ? result : { codes, scores: null, error: "" };
    return { scores: current.scores, error: current.error, loading: !current.scores && !current.error,
        retry: () => setAttempt((value) => value + 1) };
}
