import { test } from "node:test";
import assert from "node:assert/strict";
import { demandPoints, marketShares } from "./demand.ts";
import type { DemandMean, DemandRow } from "./demand.ts";
import type { CityMetrics } from "./types.ts";

const metrics: CityMetrics[] = [
    { cityId: "a", current2025: 100, baseline2019: 50, cv: 0.2 },
    { cityId: "b", current2025: 100, baseline2019: 200, cv: 0.4 },
];
const means: DemandMean[] = [
    { cityId: "a", meanDemand: 100, months: 132 },
    { cityId: "b", meanDemand: 300, months: 132 },
];
const points: DemandRow[] = Array.from({ length: 132 }, (_, index) => ({
    cityId: "a",
    month: `${2015 + Math.floor(index / 12)}-${String(index % 12 + 1).padStart(2, "0")}`,
    value: index,
}));

test("demand retains all monthly values and city order without mutating query rows", () => {
    const rows = [...points, ...points.map((point) => ({ ...point, cityId: "b" }))];
    const before = structuredClone(rows);
    assert.deepEqual(demandPoints(rows), before);
    assert.deepEqual(rows, before);
});

test("demand rejects missing, duplicate, out-of-range and non-finite monthly data", () => {
    for (const rows of [
        [], points.slice(1), [...points, points[0]],
        [...points, { cityId: "b", month: null, value: null }],
        [{ ...points[0], month: "2014-12" }, ...points.slice(1)],
        [{ ...points[0], month: "2026-01" }, ...points.slice(1)],
        [{ ...points[0], month: "2015-13" }, ...points.slice(1)],
        [{ ...points[0], value: null }, ...points.slice(1)],
        [{ ...points[0], value: -1 }, ...points.slice(1)],
        [{ ...points[0], value: Number.NaN }, ...points.slice(1)],
        [{ ...points[0], value: Number.POSITIVE_INFINITY }, ...points.slice(1)],
    ]) {
        assert.throws(() => demandPoints(rows));
    }
});

test("shares use every city's mean and match score growth by city ID", () => {
    const before = structuredClone(means);
    assert.deepEqual(marketShares(means, [...metrics].reverse()), [
        { cityId: "a", share: 25, growthPct: 100 },
        { cityId: "b", share: 75, growthPct: -50 },
    ]);
    assert.deepEqual(means, before);
});

test("share rounding allows a small total difference and handles a zero-demand city", () => {
    const equalMeans = ["a", "b", "c"].map((cityId) => ({ cityId, meanDemand: 100, months: 132 }));
    const equalMetrics = equalMeans.map(({ cityId }) => ({ ...metrics[0], cityId }));
    assert.deepEqual(marketShares(equalMeans, equalMetrics).map((city) => city.share), [33.3, 33.3, 33.3]);
    assert.deepEqual(marketShares([{ ...means[0], meanDemand: 0 }, means[1]], metrics).map((city) => city.share), [0, 100]);
});

test("shares reject zero totals, overflow, missing months and invalid means", () => {
    for (const rows of [
        [], means.map((row) => ({ ...row, meanDemand: 0 })),
        means.map((row) => ({ ...row, meanDemand: Number.MAX_VALUE })),
        [{ ...means[0], months: 131 }, means[1]],
        [{ ...means[0], meanDemand: null }, means[1]],
        [{ ...means[0], meanDemand: -1 }, means[1]],
        [{ ...means[0], meanDemand: Number.NaN }, means[1]],
        [{ ...means[0], meanDemand: Number.POSITIVE_INFINITY }, means[1]],
        [means[0], means[0]],
    ]) {
        assert.throws(() => marketShares(rows, metrics));
    }
});

test("shares reject missing or mismatched growth metrics rather than pairing array positions", () => {
    assert.throws(() => marketShares(means, [metrics[0]]), /matching metrics/);
    assert.throws(() => marketShares(means, [metrics[0], { ...metrics[1], cityId: "c" }]), /matching metrics/);
    assert.throws(() => marketShares(means, [metrics[0], metrics[0]]), /Duplicate city/);
    assert.throws(() => marketShares(means, [{ ...metrics[0], baseline2019: 0 }, metrics[1]]));
});
