import { useEffect, useState } from "react";
import type { ScoresResponse } from "../../../api/src/types.ts";
import { api } from "../api.ts";
import type { Loaded } from "../api.ts";
import { useAnalysis } from "../state/AnalysisContext.tsx";

type ScoreRequest = {
    codes: string;
    loaded: Loaded<ScoresResponse> | null;
    error: string;
};

export function useScores() {
    const { members } = useAnalysis();
    // Only occupation changes require new scores; selected cities are filtered locally.
    const codes = members.map((member) => member.occupation.code).join(",");
    const [attempt, setAttempt] = useState(0);
    const [result, setResult] = useState<ScoreRequest>({ codes: "", loaded: null, error: "" });

    useEffect(() => {
        // Cleanup cancels the previous request; the guard also prevents a late result from winning.
        const controller = new AbortController();
        setResult({ codes, loaded: null, error: "" });
        api.scores(codes.split(","), controller.signal)
            .then((loaded) => {
                if (!controller.signal.aborted) {
                    setResult({ codes, loaded, error: "" });
                }
            })
            .catch((error: unknown) => {
                if (!controller.signal.aborted) {
                    setResult({ codes, loaded: null, error: error instanceof Error ? error.message : "Unable to load scores" });
                }
            });
        return () => controller.abort();
    }, [codes, attempt]);

    // Hide previous results immediately when the requested occupations change.
    const current = result.codes === codes ? result : { codes, loaded: null, error: "" };
    return { scores: current.loaded?.data ?? null, source: current.loaded?.source, error: current.error,
        loading: !current.loaded && !current.error, retry: () => setAttempt((value) => value + 1) };
}
