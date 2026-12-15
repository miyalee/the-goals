import { test } from "node:test";
import assert from "node:assert/strict";
import { householdScores, scoreCities } from "./scores.ts";
import type { CityMetrics } from "./types.ts";

const metrics: CityMetrics[] = [
    { cityId: "a", current2025: 100, baseline2019: 50, cv: 0.2 },
    { cityId: "b", current2025: 300, baseline2019: 300, cv: 0.4 },
];

const otherMetrics: CityMetrics[] = [
    { cityId: "a", current2025: 10, baseline2019: 20, cv: 0.9 },
    { cityId: "b", current2025: 20, baseline2019: 10, cv: 0.1 },
];

test("scores demand, percentage growth and inverse CV on the same 0–100 scale", () => {
    const [a, b] = scoreCities(metrics);
    assert.deepEqual(a, {
        cityId: "a", current2025: 100, baseline2019: 50, growthPct: 100,
        cv: 0.2, currentScore: 0, growthScore: 100, stabilityScore: 100, sustainabilityScore: 66.7,
    });
    assert.equal(b.currentScore, 100);
    assert.equal(b.growthPct, 0);
    assert.equal(b.growthScore, 0);
    assert.equal(b.stabilityScore, 0);
    assert.equal(b.sustainabilityScore, 33.3);
});

test("negative growth is retained and higher growth still scores better", () => {
    const [a, b] = scoreCities(otherMetrics);
    assert.equal(a.growthPct, -50);
    assert.equal(a.growthScore, 0);
    assert.equal(b.growthPct, 100);
    assert.equal(b.growthScore, 100);
});

test("equal values and a single city receive neutral scores instead of NaN", () => {
    for (const input of [[metrics[0]], [metrics[0], { ...metrics[0], cityId: "c" }]]) {
        for (const city of scoreCities(input)) {
            assert.equal(city.currentScore, 50);
            assert.equal(city.growthScore, 50);
            assert.equal(city.stabilityScore, 50);
            assert.equal(city.sustainabilityScore, 50);
        }
    }
});

test("scoring rejects undefined growth and invalid aggregates", () => {
    for (const patch of [
        { baseline2019: 0 }, { baseline2019: -1 }, { baseline2019: Number.NaN },
        { current2025: Number.POSITIVE_INFINITY }, { current2025: -1 },
        { cv: Number.NaN }, { cv: -1 },
    ]) {
        assert.throws(() => scoreCities([{ ...metrics[0], ...patch }]));
    }
    assert.throws(() => scoreCities([metrics[0], metrics[0]]), /Duplicate city/);
});

test("household uses the weaker score, matching members by city ID", () => {
    const strong = scoreCities(metrics);
    const weak = scoreCities(otherMetrics).reverse();
    assert.deepEqual(householdScores([strong, weak]), [
        { cityId: "b", score: 33.3, rank: 1 },
        { cityId: "a", score: 0, rank: 2 },
    ]);
    assert.deepEqual(householdScores([weak, strong]), householdScores([strong, weak]));
});

test("a single member or two identical members retain individual scores", () => {
    const cities = scoreCities(metrics);
    const expected = [{ cityId: "a", score: 66.7, rank: 1 }, { cityId: "b", score: 33.3, rank: 2 }];
    assert.deepEqual(householdScores([cities]), expected);
    assert.deepEqual(householdScores([cities, cities]), expected);
});

test("ties have a stable city ID order and sequential display ranks", () => {
    const cities = scoreCities([{ ...metrics[0], cityId: "b" }, metrics[0]]);
    assert.deepEqual(householdScores([cities]), [
        { cityId: "a", score: 50, rank: 1 },
        { cityId: "b", score: 50, rank: 2 },
    ]);
});

test("empty input is safe but incomplete or duplicate member city sets are rejected", () => {
    assert.deepEqual(scoreCities([]), []);
    assert.deepEqual(householdScores([]), []);
    assert.deepEqual(householdScores([[]]), []);
    const cities = scoreCities(metrics);
    assert.throws(() => householdScores([cities, [cities[0]]]), /same cities/);
    assert.throws(() => householdScores([[cities[0], cities[0]]]), /Duplicate city/);
});

test("scoring and ranking do not mutate their input", () => {
    const before = structuredClone(metrics);
    const cities = scoreCities(metrics);
    assert.deepEqual(metrics, before);
    const originalCities = structuredClone(cities);
    householdScores([cities]);
    assert.deepEqual(cities, originalCities);
    assert.deepEqual(scoreCities([...metrics].reverse()).reverse(), cities);
});
