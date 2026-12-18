import { useEffect, useState } from "react";
import type { City, DemandResponse, MarketShareResponse } from "../../../api/src/types.ts";
import { api } from "../api.ts";

type RequestState<T> = { key: string; data: T | null; error: string };
const loadCities = (_key: string, signal: AbortSignal) => api.cities(signal);
const loadDemand = (key: string, signal: AbortSignal) => Promise.all(
    key.split(",").map((code) => api.demand(code, signal)),
);
const loadMarkets = (key: string, signal: AbortSignal) => Promise.all(
    key.split(",").map((code) => api.marketShare(code, signal)),
);

function useChartRequest<T>(key: string, load: (key: string, signal: AbortSignal) => Promise<T>) {
    const [state, setState] = useState<RequestState<T>>({ key: "", data: null, error: "" });
    const [attempt, setAttempt] = useState(0);
    useEffect(() => {
        const controller = new AbortController();
        setState({ key, data: null, error: "" });
        load(key, controller.signal).then((data) => {
            if (!controller.signal.aborted) {
                setState({ key, data, error: "" });
            }
        }).catch((error: unknown) => {
            if (!controller.signal.aborted) {
                setState({ key, data: null, error: error instanceof Error ? error.message : "Unable to load chart data" });
            }
        });
        return () => controller.abort();
    }, [key, load, attempt]);
    // Hide old occupation data before the effect runs, including during a rapid switch.
    const current = state.key === key ? state : { key, data: null, error: "" };
    return { data: current.data, error: current.error, retry: () => setAttempt((value) => value + 1) };
}

// Called once in AnalysisScreen, so changing steps or city filters reuses the same data.
export function useChartData(occupationCodes: string[]) {
    const codes = [...new Set(occupationCodes)].join(",");
    const cities = useChartRequest<City[]>("cities", loadCities);
    const demand = useChartRequest<DemandResponse[]>(codes, loadDemand);
    const markets = useChartRequest<MarketShareResponse[]>(codes, loadMarkets);
    return { cities, demand, markets };
}
