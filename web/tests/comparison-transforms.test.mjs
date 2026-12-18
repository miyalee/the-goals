import { test } from "node:test";
import assert from "node:assert/strict";
import { careerPairs, growthDomain } from "../src/charts/comparisonTransforms.ts";

const city = (cityId, stabilityScore) => ({
    cityId, stabilityScore, current2025: 100, baseline2019: 100, growthPct: 0,
    cv: 0.2, currentScore: 50, growthScore: 50, sustainabilityScore: 50,
});
const member = (cities) => ({ occupation: { code: "2H", title: "Medical Practitioners and Nurses" }, cities });

test("career pairs join city IDs independently of response order and preserve original scores", () => {
    const first = member([city("sydney", 89.8), city("brisbane", 100)]);
    const second = member([city("brisbane", 82.8), city("sydney", 0)]);
    const household = [{ cityId: "brisbane", score: 54.5, rank: 1 }, { cityId: "sydney", score: 53.4, rank: 2 }];
    const before = structuredClone({ first, second, household });
    const result = careerPairs(first, second, household);
    assert.deepEqual(result.map(({ cityId, first, second, score }) => [cityId, first.stabilityScore, second.stabilityScore, score]), [
        ["sydney", 89.8, 0, 53.4], ["brisbane", 100, 82.8, 54.5],
    ]);
    assert.deepEqual({ first, second, household }, before);
    const filtered = result.filter((pair) => pair.cityId === "sydney");
    assert.equal(filtered[0].score, 53.4);
});

test("career pairs retain zero and tied fits but exclude missing or nonfinite data", () => {
    const first = member([city("a", 0), city("b", 0), city("missing", 90), city("invalid", NaN)]);
    const second = member([city("a", 0), city("b", 0), city("invalid", 20)]);
    const scores = ["a", "b", "invalid"].map((cityId) => ({ cityId, score: 0, rank: 1 }));
    assert.deepEqual(careerPairs(first, second, scores).map((pair) => [pair.cityId, pair.score]), [["a", 0], ["b", 0]]);
    assert.deepEqual(careerPairs(first, second, []), []);
});

test("growth legends use all members, include zero and handle flat or empty markets", () => {
    assert.deepEqual(growthDomain([-37.2, 54.6, 99.9]), [-37.2, 99.9]);
    assert.deepEqual(growthDomain([10, 10]), [0, 10]);
    assert.deepEqual(growthDomain([-10, -10]), [-10, 0]);
    assert.deepEqual(growthDomain([0, 0]), [-1, 1]);
    assert.deepEqual(growthDomain([]), [-1, 1]);
    assert.deepEqual(growthDomain([NaN, Infinity, -Infinity]), [-1, 1]);
});
