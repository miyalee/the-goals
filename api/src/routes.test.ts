import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { pool } from "./db.ts";
import type { ScoresResponse } from "./types.ts";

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
    assert.deepEqual(await health.json(), { ok: true });

    const missing = await fetch(`${baseUrl}/api/missing`);
    assert.equal(missing.status, 404);
    assert.deepEqual(await missing.json(), { error: "Not found: /api/missing" });
    assert.equal(query.mock.callCount(), 0);
});

test("invalid score queries return 400 before reaching PostgreSQL", async (t) => {
    const query = t.mock.method(pool, "query", async () => { throw new Error("Unexpected query"); });
    for (const suffix of ["", "?occupations=", "?occupations=2H,", "?occupations=2H,26,11", "?occupations=2H&occupations=26"]) {
        const response = await fetch(`${baseUrl}/api/scores${suffix}`);
        assert.equal(response.status, 400, suffix);
    }
    assert.equal(query.mock.callCount(), 0);
});

test("unknown occupations return 404 and the input is passed as a SQL parameter", async (t) => {
    const query = t.mock.method(pool, "query", async () => ({ rows: [] }));
    const code = "x' OR 1=1 --";
    const response = await fetch(`${baseUrl}/api/scores?${new URLSearchParams({ occupations: code })}`);
    assert.equal(response.status, 404);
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
