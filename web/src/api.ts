import type { City, DemandResponse, MarketShareResponse, Occupation, ScoresResponse } from "../../api/src/types.ts";
import manifest from "./fallback/manifest.json";

const BASE_URL = import.meta.env.VITE_API_URL;
// Bump after dataset or scoring changes to invalidate one-day public response caches.
const DATA_VERSION = "ivi-2026-06-v1";
const TIMEOUT_MS = 8000; // A slower response counts as an outage

// Saved API responses for the default occupations; each file is downloaded only when needed.
const SNAPSHOTS = import.meta.glob(["./fallback/*.json", "!./fallback/manifest.json"], { import: "default" });

export const SNAPSHOT_DATE = manifest.savedAt;
export const OFFLINE_MESSAGE = "Live data is unavailable, and offline results only cover the default occupations.";

export type Loaded<T> = { data: T; source: "live" | "snapshot" };

// HTTP 4xx: the server is up but rejected this request, so saved data would be misleading.
class ClientError extends Error {}

async function get<T>(path: string, signal?: AbortSignal): Promise<T> {
    const url = new URL(`${BASE_URL}${path}`);
    url.searchParams.set("v", DATA_VERSION);
    const timeout = AbortSignal.timeout(TIMEOUT_MS);
    const response = await fetch(url, { signal: signal ? AbortSignal.any([signal, timeout]) : timeout });

    // fetch only rejects for network/cancellation errors; HTTP 4xx/5xx need an explicit check.
    if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        const message = body.error ?? `Request failed: ${response.status}`;
        throw response.status < 500 ? new ClientError(message) : new Error(message);
    }

    return response.json();
}

// Live data first; network errors, timeouts and server errors use the saved copy when one exists.
async function load<T>(path: string, snapshotName: string, signal?: AbortSignal): Promise<Loaded<T>> {
    try {
        return { data: await get<T>(path, signal), source: "live" };
    } catch (error) {
        // The caller cancelled (e.g. switched occupation), or the request itself was invalid.
        if (signal?.aborted || error instanceof ClientError) {
            throw error;
        }

        const snapshot = SNAPSHOTS[`./fallback/${snapshotName}.json`];
        if (!snapshot) {
            throw new Error(OFFLINE_MESSAGE);
        }

        return { data: (await snapshot()) as T, source: "snapshot" };
    }
}

export const api = {
    cities: (signal?: AbortSignal) => load<City[]>("/api/cities", "cities", signal),
    demand: (code: string, signal?: AbortSignal) => {
        const query = new URLSearchParams({ occupation: code });
        return load<DemandResponse>(`/api/demand?${query}`, `demand-${code}`, signal);
    },
    marketShare: (code: string, signal?: AbortSignal) => {
        const query = new URLSearchParams({ occupation: code });
        return load<MarketShareResponse>(`/api/market-share?${query}`, `market-share-${code}`, signal);
    },
    occupations: (signal?: AbortSignal) => load<Occupation[]>("/api/occupations", "occupations", signal),
    // Saved scores match the exact member order: "2H" alone, or "2H" then "26".
    scores: (codes: string[], signal?: AbortSignal) => {
        const query = new URLSearchParams({ occupations: codes.join(",") });
        return load<ScoresResponse>(`/api/scores?${query}`, `scores-${codes.join("-")}`, signal);
    },
};
