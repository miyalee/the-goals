import type { Occupation, ScoresResponse } from "../../api/src/types.ts";

const BASE_URL = import.meta.env.VITE_API_URL;

async function get<T>(path: string, signal?: AbortSignal): Promise<T> {
    // fetch only rejects for network/cancellation errors; HTTP 4xx/5xx need an explicit check.
    const response = await fetch(`${BASE_URL}${path}`, { signal });
    if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.error ?? `Request failed: ${response.status}`);
    }
    return response.json();
}

export const api = {
    occupations: (signal?: AbortSignal) => get<Occupation[]>("/api/occupations", signal),
    scores: (codes: string[], signal?: AbortSignal) => {
        const query = new URLSearchParams({ occupations: codes.join(",") });
        return get<ScoresResponse>(`/api/scores?${query}`, signal);
    },
};
