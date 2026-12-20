import { useEffect, useState } from "react";
import type { City, DemandResponse, MarketShareResponse } from "../../../api/src/types.ts";
import { api } from "../api.ts";
import type { Loaded } from "../api.ts";

type RequestState<T> = { key: string; loaded: Loaded<T> | null; error: string };

// One saved response among several marks the whole result as saved data.
function combine<T>(results: Loaded<T>[]): Loaded<T[]> {
    const source = results.some((result) => result.source === "snapshot") ? "snapshot" : "live";

    return { data: results.map((result) => result.data), source };
}

const loadCities = (_key: string, signal: AbortSignal) => api.cities(signal);
const loadDemand = (key: string, signal: AbortSignal) => Promise.all(
    key.split(",").map((code) => api.demand(code, signal)),
).then(combine);
const loadMarkets = (key: string, signal: AbortSignal) => Promise.all(
    key.split(",").map((code) => api.marketShare(code, signal)),
).then(combine);

function useChartRequest<T>(key: string, load: (key: string, signal: AbortSignal) => Promise<Loaded<T>>) {
    const [state, setState] = useState<RequestState<T>>({ key: "", loaded: null, error: "" });
    const [attempt, setAttempt] = useState(0);
    useEffect(() => {
        const controller = new AbortController();
        setState({ key, loaded: null, error: "" });
        load(key, controller.signal).then((loaded) => {
            if (!controller.signal.aborted) {
                setState({ key, loaded, error: "" });
            }
        }).catch((error: unknown) => {
            if (!controller.signal.aborted) {
                setState({ key, loaded: null, error: error instanceof Error ? error.message : "Unable to load chart data" });
            }
        });
        return () => controller.abort();
    }, [key, load, attempt]);
    // Hide old occupation data before the effect runs, including during a rapid switch.
    const current = state.key === key ? state : { key, loaded: null, error: "" };
    return { data: current.loaded?.data ?? null, source: current.loaded?.source, error: current.error,
        retry: () => setAttempt((value) => value + 1) };
}

// Called once in AnalysisScreen, so changing steps or city filters reuses the same data.
export function useChartData(occupationCodes: string[]) {
    const codes = [...new Set(occupationCodes)].join(",");
    const cities = useChartRequest<City[]>("cities", loadCities);
    const demand = useChartRequest<DemandResponse[]>(codes, loadDemand);
    const markets = useChartRequest<MarketShareResponse[]>(codes, loadMarkets);
    return { cities, demand, markets };
}
