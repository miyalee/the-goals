import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { pool } from "./db.ts";
import type { DemandResponse, ScoresResponse } from "./types.ts";

// Exercise Express through real HTTP requests, mocking only database queries.
process.env.CORS_ORIGIN = "https://miyalee.github.io";
const { app } = await import("./app.ts");
let server: Server;
let baseUrl: string;

before(async () => {
    server = app.listen(0, "127.0.0.1");
    await new Promise<void>((resolve) => server.once("listening", resolve));
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(async () => {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    await pool.end();
});

test("health and unknown routes do not query the database", async (t) => {
    const query = t.mock.method(pool, "query", async () => { throw new Error("Database unavailable"); });
    const health = await fetch(`${baseUrl}/api/health`);
    assert.equal(health.status, 200);
    assert.equal(health.headers.get("cache-control"), "no-store");
    assert.deepEqual(await health.json(), { ok: true });

    const missing = await fetch(`${baseUrl}/api/missing`);
    assert.equal(missing.status, 404);
    assert.equal(missing.headers.get("cache-control"), "no-store");
    assert.deepEqual(await missing.json(), { error: "Not found: /api/missing" });
    assert.equal(query.mock.callCount(), 0);
});

test("invalid score queries return 400 before reaching PostgreSQL", async (t) => {
    const query = t.mock.method(pool, "query", async () => { throw new Error("Unexpected query"); });
    for (const suffix of ["", "?occupations=", "?occupations=2H,", "?occupations=2H,26,11", "?occupations=2H&occupations=26"]) {
        const response = await fetch(`${baseUrl}/api/scores${suffix}`);
        assert.equal(response.status, 400, suffix);
        assert.equal(response.headers.get("cache-control"), "no-store");
    }
    assert.equal(query.mock.callCount(), 0);
});

test("unknown occupations return 404 and the input is passed as a SQL parameter", async (t) => {
    const query = t.mock.method(pool, "query", async () => ({ rows: [] }));
    const code = "x' OR 1=1 --";
    const response = await fetch(`${baseUrl}/api/scores?${new URLSearchParams({ occupations: code })}`);
    assert.equal(response.status, 404);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.deepEqual(await response.json(), { error: `Unknown occupation code: ${code}` });
    const [sql, parameters] = query.mock.calls[0].arguments;
    assert.match(String(sql), /\$1/);
    assert.ok(!String(sql).includes(code));
    assert.deepEqual(parameters, [code]);
});

test("score responses preserve member order, including duplicate occupations", async (t) => {
    t.mock.method(pool, "query", async (sql: string, parameters: string[]) => {
        if (sql.includes("FROM occupations")) {
            return { rows: [{ code: parameters[0], title: `Occupation ${parameters[0]}` }] };
        }
        return { rows: [
            { cityId: "a", current2025: 100, baseline2019: 50, cv: 0.2 },
            { cityId: "b", current2025: 300, baseline2019: 300, cv: 0.4 },
        ] };
    });
    for (const codes of [["26", "2H"], ["2H", "2H"], ["2H"]]) {
        const response = await fetch(`${baseUrl}/api/scores?${new URLSearchParams({ occupations: codes.join(",") })}`);
        assert.equal(response.status, 200);
        assert.equal(response.headers.get("cache-control"), "public, max-age=86400");
        const result = await response.json() as ScoresResponse;
        assert.deepEqual(result.members.map((member) => member.occupation.code), codes);
        assert.deepEqual(result.household, [
            { cityId: "a", score: 66.7, rank: 1 },
            { cityId: "b", score: 33.3, rank: 2 },
        ]);
    }
});

test("database failures return a generic JSON 500, with details only in server logs", async (t) => {
    const failure = new Error("Internal database detail");
    t.mock.method(pool, "query", async () => { throw failure; });
    const log = t.mock.method(console, "error", () => {});
    const response = await fetch(`${baseUrl}/api/cities`);
    assert.equal(response.status, 500);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.deepEqual(await response.json(), { error: "Internal server error" });
    assert.deepEqual(log.mock.calls[0].arguments, [failure]);
});

test("CORS allows the configured frontend origin without treating it as authentication", async () => {
    const allowed = await fetch(`${baseUrl}/api/health`, { headers: { Origin: "https://miyalee.github.io" } });
    assert.equal(allowed.headers.get("access-control-allow-origin"), "https://miyalee.github.io");
    const other = await fetch(`${baseUrl}/api/health`, { headers: { Origin: "https://example.org" } });
    assert.equal(other.status, 200);
    assert.equal(other.headers.get("access-control-allow-origin"), null);
});

test("city and occupation catalogues can be cached for one day", async (t) => {
    t.mock.method(pool, "query", async () => ({ rows: [] }));
    for (const route of ["cities", "occupations"]) {
        const response = await fetch(`${baseUrl}/api/${route}`);
        assert.equal(response.status, 200);
        assert.equal(response.headers.get("cache-control"), "public, max-age=86400");
    }
});

test("single-occupation endpoints reject missing, repeated, blank, long and comma-separated input", async (t) => {
    const query = t.mock.method(pool, "query", async () => { throw new Error("Unexpected query"); });
    for (const route of ["demand", "market-share"]) {
        for (const suffix of [
            "", "?occupation=", "?occupation=%20%20", "?occupation=2H,26",
            "?occupation=2H&occupation=26", "?occupation[]=2H", `?occupation=${"a".repeat(17)}`,
        ]) {
            const response = await fetch(`${baseUrl}/api/${route}${suffix}`);
            assert.equal(response.status, 400, `${route}${suffix}`);
            assert.equal(response.headers.get("cache-control"), "no-store");
        }
    }
    assert.equal(query.mock.callCount(), 0);
});

test("new endpoints return uncached 404 for unknown codes and use SQL parameters", async (t) => {
    const query = t.mock.method(pool, "query", async () => ({ rows: [] }));
    const code = "x' OR 1=1 --";
    for (const route of ["demand", "market-share"]) {
        const response = await fetch(`${baseUrl}/api/${route}?${new URLSearchParams({ occupation: ` ${code} ` })}`);
        assert.equal(response.status, 404);
        assert.equal(response.headers.get("cache-control"), "no-store");
        assert.deepEqual(await response.json(), { error: `Unknown occupation code: ${code}` });
    }
    for (const call of query.mock.calls) {
        const [sql, parameters] = call.arguments;
        assert.ok(!String(sql).includes(code));
        assert.deepEqual(parameters, [code]);
    }
});

test("demand returns the complete ordered monthly series and trims the occupation code", async (t) => {
    const occupation = { code: "2H", title: "Medical Practitioners and Nurses" };
    const points = ["a", "b"].flatMap((cityId) => Array.from({ length: 132 }, (_, index) => ({
        cityId,
        month: `${2015 + Math.floor(index / 12)}-${String(index % 12 + 1).padStart(2, "0")}`,
        value: index + 10.5,
    })));
    t.mock.method(pool, "query", async (sql: string, parameters: string[]) => {
        assert.deepEqual(parameters, ["2H"]);
        return { rows: sql.includes("FROM occupations") ? [occupation] : points };
    });
    const response = await fetch(`${baseUrl}/api/demand?occupation=%202H%20`);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "public, max-age=86400");
    const result = await response.json() as DemandResponse;
    assert.deepEqual(result, { occupation, points });
});

test("market-share keeps the full denominator and matches growth by ID", async (t) => {
    const occupation = { code: "26", title: "ICT Professionals" };
    t.mock.method(pool, "query", async (sql: string, parameters: string[]) => {
        assert.deepEqual(parameters, ["26"]);
        if (sql.includes("FROM occupations")) return { rows: [occupation] };
        if (sql.includes('AS "meanDemand"')) return { rows: [
            { cityId: "a", meanDemand: 100, months: 132 },
            { cityId: "b", meanDemand: 300, months: 132 },
        ] };
        return { rows: [
            { cityId: "b", current2025: 100, baseline2019: 200, cv: 0.4 },
            { cityId: "a", current2025: 100, baseline2019: 50, cv: 0.2 },
        ] };
    });
    const response = await fetch(`${baseUrl}/api/market-share?occupation=%2026%20&cities=a`);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "public, max-age=86400");
    assert.deepEqual(await response.json(), { occupation, cities: [
        { cityId: "a", share: 25, growthPct: 100 },
        { cityId: "b", share: 75, growthPct: -50 },
    ] });
});

test("new endpoints return uncached generic errors for missing or incomplete data", async (t) => {
    t.mock.method(console, "error", () => {});
    const occupation = { code: "2H", title: "Medical Practitioners and Nurses" };
    for (const incompleteRows of [[], [{ cityId: "a", month: null, value: null, meanDemand: null, months: 0 }]]) {
        const query = t.mock.method(pool, "query", async (sql: string) => ({
            rows: sql.includes("FROM occupations") ? [occupation] : incompleteRows,
        }));
        for (const route of ["demand", "market-share"]) {
            const response = await fetch(`${baseUrl}/api/${route}?occupation=2H`);
            assert.equal(response.status, 500);
            assert.equal(response.headers.get("cache-control"), "no-store");
            assert.deepEqual(await response.json(), { error: "Internal server error" });
        }
        query.mock.restore();
    }
});

// Runs last: it uses up this test client's request allowance.
test("each visitor is limited to 300 requests per 15 minutes", async () => {
    const first = await fetch(`${baseUrl}/api/health`);
    assert.match(first.headers.get("ratelimit-policy") ?? "", /q=300; w=900/);
    const remaining = Number(first.headers.get("ratelimit")?.match(/r=(\d+)/)?.[1]);
    assert.ok(remaining < 300);

    for (let i = 0; i < remaining; i++) {
        await (await fetch(`${baseUrl}/api/health`)).text();
    }

    const blocked = await fetch(`${baseUrl}/api/health`, { headers: { Origin: "https://miyalee.github.io" } });
    assert.equal(blocked.status, 429);
    assert.equal(blocked.headers.get("cache-control"), "no-store");
    assert.equal(blocked.headers.get("access-control-allow-origin"), "https://miyalee.github.io");
    assert.deepEqual(await blocked.json(), { error: "Too many requests. Please try again in a few minutes." });
});
