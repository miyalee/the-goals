import type { City, DemandResponse, MarketShareResponse, Occupation, ScoresResponse } from "../../api/src/types.ts";

const BASE_URL = import.meta.env.VITE_API_URL;
// Bump after dataset or scoring changes to invalidate one-day public response caches.
const DATA_VERSION = "ivi-2026-06-v1";

async function get<T>(path: string, signal?: AbortSignal): Promise<T> {
    // fetch only rejects for network/cancellation errors; HTTP 4xx/5xx need an explicit check.
    const url = new URL(`${BASE_URL}${path}`);
    url.searchParams.set("v", DATA_VERSION);
    const response = await fetch(url, { signal });
    if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.error ?? `Request failed: ${response.status}`);
    }
    return response.json();
}

export const api = {
    cities: (signal?: AbortSignal) => get<City[]>("/api/cities", signal),
    demand: (code: string, signal?: AbortSignal) => {
        const query = new URLSearchParams({ occupation: code });
        return get<DemandResponse>(`/api/demand?${query}`, signal);
    },
    marketShare: (code: string, signal?: AbortSignal) => {
        const query = new URLSearchParams({ occupation: code });
        return get<MarketShareResponse>(`/api/market-share?${query}`, signal);
    },
    occupations: (signal?: AbortSignal) => get<Occupation[]>("/api/occupations", signal),
    scores: (codes: string[], signal?: AbortSignal) => {
        const query = new URLSearchParams({ occupations: codes.join(",") });
        return get<ScoresResponse>(`/api/scores?${query}`, signal);
    },
};
