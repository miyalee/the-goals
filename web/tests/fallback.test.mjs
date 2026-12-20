import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";

const FALLBACK_DIR = new URL("../src/fallback/", import.meta.url);
const read = async (name) => JSON.parse(await readFile(new URL(`${name}.json`, FALLBACK_DIR), "utf8"));
const manifest = await read("manifest");

function assertEightCities(cities, label) {
    assert.equal(cities.length, 8, label);
    assert.equal(new Set(cities.map((city) => city.cityId)).size, 8, label);
}

test("the manifest matches the frontend data version and the saved files", async () => {
    const apiSource = await readFile(new URL("../src/api.ts", import.meta.url), "utf8");
    const scriptSource = await readFile(new URL("../scripts/save-fallback.mjs", import.meta.url), "utf8");
    const version = apiSource.match(/const DATA_VERSION = "([^"]+)"/)[1];
    assert.equal(manifest.dataVersion, version);
    assert.ok(scriptSource.includes(`const DATA_VERSION = "${version}"`));
    assert.match(manifest.savedAt, /^\d{4}-\d{2}-\d{2}$/);

    const expected = ["cities", "occupations", "manifest"];
    for (const scenario of manifest.scenarios) {
        expected.push(`scores-${scenario.replace(",", "-")}`);
    }
    for (const code of new Set(manifest.scenarios.flatMap((scenario) => scenario.split(",")))) {
        expected.push(`demand-${code}`, `market-share-${code}`);
    }
    const files = (await readdir(FALLBACK_DIR)).map((file) => file.replace(/\.json$/, ""));
    assert.deepEqual(files.sort(), expected.sort());
});

test("saved occupations and cities cover the whole setup and map", async () => {
    const occupations = await read("occupations");
    assert.equal(occupations.length, 48);
    assert.ok(occupations.some((item) => item.code === "2H"));
    assert.ok(occupations.some((item) => item.code === "26"));
    assert.equal((await read("cities")).length, 8);
});

test("saved scores keep the exact member order with eight cities each", async () => {
    for (const scenario of manifest.scenarios) {
        const codes = scenario.split(",");
        const scores = await read(`scores-${codes.join("-")}`);
        assert.deepEqual(scores.members.map((member) => member.occupation.code), codes);
        for (const member of scores.members) {
            assertEightCities(member.cities, scenario);
        }
        assert.deepEqual(scores.household.map((city) => city.rank), [1, 2, 3, 4, 5, 6, 7, 8]);
    }
});

test("saved demand and market shares are complete for each default occupation", async () => {
    for (const code of ["2H", "26"]) {
        const demand = await read(`demand-${code}`);
        assert.equal(demand.occupation.code, code);
        assert.equal(demand.points.length, 8 * 132);
        assert.equal(demand.points[0].month, "2015-01");
        assert.equal(demand.points.at(-1).month, "2025-12");

        const market = await read(`market-share-${code}`);
        assert.equal(market.occupation.code, code);
        assertEightCities(market.cities, code);
        const total = market.cities.reduce((sum, city) => sum + city.share, 0);
        assert.ok(Math.abs(total - 100) < 0.5, `${code} shares add up to ${total}`);
    }
});
