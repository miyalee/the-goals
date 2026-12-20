// Saves the default-occupation API responses that the site shows when the live API is unavailable.
// Usage, from web/: node scripts/save-fallback.mjs [api-url]   (default http://localhost:8080)
import { writeFile } from "node:fs/promises";

const API_URL = process.argv[2] ?? "http://localhost:8080";
const OUT_DIR = new URL("../src/fallback/", import.meta.url);
const DATA_VERSION = "ivi-2026-06-v1"; // Keep in step with DATA_VERSION in src/api.ts

// File name → API path; scores files match the exact member order.
const FILES = {
    "occupations": "/api/occupations",
    "cities": "/api/cities",
    "scores-2H": "/api/scores?occupations=2H",
    "scores-2H-26": "/api/scores?occupations=2H,26",
    "demand-2H": "/api/demand?occupation=2H",
    "demand-26": "/api/demand?occupation=26",
    "market-share-2H": "/api/market-share?occupation=2H",
    "market-share-26": "/api/market-share?occupation=26",
};

// Download everything first, so a failed request leaves the old files untouched.
const responses = await Promise.all(Object.entries(FILES).map(async ([name, path]) => {
    const response = await fetch(`${API_URL}${path}`, { signal: AbortSignal.timeout(15000) });
    if (!response.ok) {
        throw new Error(`${path} returned ${response.status}`);
    }

    return [name, await response.json()];
}));

for (const [name, data] of responses) {
    await writeFile(new URL(`${name}.json`, OUT_DIR), JSON.stringify(data) + "\n");
}

const manifest = {
    savedAt: new Date().toISOString().slice(0, 10),
    dataVersion: DATA_VERSION,
    source: "Jobs and Skills Australia, Internet Vacancy Index",
    scenarios: ["2H", "2H,26"],
    scoreWindows: { current: "2025", baseline: "2019", stability: "2010-05 to 2025-12" },
};
await writeFile(new URL("manifest.json", OUT_DIR), JSON.stringify(manifest, null, 4) + "\n");

console.log(`Saved ${responses.length} responses from ${API_URL}. Run npm test to check them.`);
