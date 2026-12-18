import { test } from "node:test";
import assert from "node:assert/strict";
import {
    demandChangeExplanation, demandHistoryInsight, demandTrendInsight, householdInsight, marketShareInsight,
    memberInsight, rankCities, rankDemandHistory, rankDemandTrends, rankMarketShares, selectedHousehold,
} from "../src/summary.ts";

const city = (cityId, stabilityScore, growthPct = 10, current2025 = 100) => ({
    cityId, stabilityScore, growthPct, current2025,
    baseline2019: 90, cv: 0.2, currentScore: 50, growthScore: 50, sustainabilityScore: 50,
});
const cities = [city("sydney", 89.8, 27.1, 1407.4), city("brisbane", 100, 54.6, 971), city("perth", 61, 99.9, 677.7)];
const household = [{ cityId: "brisbane", score: 54.5, rank: 1 }, { cityId: "sydney", score: 53.4, rank: 2 }, { cityId: "perth", score: 44.8, rank: 5 }];

test("selected cities change display order but never change scores or API ranks", () => {
    const result = selectedHousehold(household, ["perth", "sydney"]);
    assert.deepEqual(result, [household[1], household[2]]);
    assert.equal(result[0].score, 53.4);
    assert.equal(result[0].rank, 2);
});

test("member rankings use the requested metric and do not mutate API results", () => {
    const before = structuredClone(cities);
    assert.deepEqual(rankCities(cities, ["sydney", "brisbane", "perth"], "stabilityScore").map(c => c.cityId), ["brisbane", "sydney", "perth"]);
    assert.equal(rankCities(cities, ["sydney", "brisbane", "perth"], "current2025")[0].cityId, "sydney");
    assert.equal(rankCities(cities, ["sydney", "brisbane", "perth"], "growthPct")[0].cityId, "perth");
    assert.deepEqual(cities, before);
});

test("household lead uses a rounded points gap", () => {
    assert.equal(householdInsight(household), "Brisbane leads Sydney by 1.1 points.");
});

test("ties are described as shared leaders, not an artificial unique winner", () => {
    assert.equal(householdInsight([{...household[0], score: 50}, {...household[1], score: 50}]), "2 cities share the top score of 50.0.");
    const tied = rankCities([city("sydney", 100), city("brisbane", 100)], ["sydney", "brisbane"], "stabilityScore");
    assert.equal(tied[0].cityId, "brisbane");
    assert.match(memberInsight(tied, "stabilityScore"), /2 selected cities share this top score/);
});

test("one or no selected city does not claim a lead over a nonexistent runner-up", () => {
    assert.equal(selectedHousehold(household, ["sydney"]).length, 1);
    assert.equal(householdInsight([household[1]]), "One city selected; no other city to compare.");
    assert.equal(householdInsight([]), "Choose a city to compare.");
    assert.deepEqual(rankCities(cities, [], "stabilityScore"), []);
});

test("insights explain negative demand change without implying guaranteed job security", () => {
    const text = memberInsight([city("canberra", 100, -37.2, 584.9)], "stabilityScore");
    assert.match(text, /100.0\/100/);
    assert.match(text, /eight-city comparison/);
    assert.match(text, /comparatively steadier historical demand/);
    assert.match(text, /37.2% lower than in 2019/);
    assert.doesNotMatch(text, /37.2% higher|guaranteed|perfectly stable/);
});

test("positive, zero and negative growth are described in plain language", () => {
    assert.equal(demandChangeExplanation(54.6), "Average monthly demand in 2025 was 54.6% higher than in 2019.");
    assert.equal(demandChangeExplanation(0), "Average monthly demand in 2025 was about the same as in 2019.");
    assert.equal(demandChangeExplanation(-37.2), "Average monthly demand in 2025 was 37.2% lower than in 2019.");
    assert.match(memberInsight([city("sydney", 0, 10)], "stabilityScore"), /comparatively more variable/);
});

const monthlySeries = (cityId, baseline = 100, current = 125) => Array.from({ length: 132 }, (_, index) => {
    const year = 2015 + Math.floor(index / 12);
    return { cityId, month: `${year}-${String(index % 12 + 1).padStart(2, "0")}`, value: year === 2025 ? current : baseline };
});

test("market-share rankings retain the eight-city denominator when filtering and use stable ties", () => {
    const shares = [
        { cityId: "sydney", share: 40, growthPct: -20 },
        { cityId: "brisbane", share: 40, growthPct: 10 },
        { cityId: "perth", share: 20, growthPct: 5 },
    ];
    const before = structuredClone(shares);
    assert.deepEqual(rankMarketShares(shares, ["sydney"]), [shares[0]]);
    const tied = rankMarketShares(shares, ["sydney", "brisbane", "perth"]);
    assert.deepEqual(tied.map((item) => item.cityId), ["brisbane", "sydney", "perth"]);
    assert.match(marketShareInsight(tied), /2 selected cities share this top value/);
    const insight = marketShareInsight(rankMarketShares(shares, ["sydney"]));
    assert.match(insight, /40.0%.*2015–2025/);
    assert.match(insight, /20.0% lower than in 2019/);
    assert.deepEqual(shares, before);
});

test("new rankings ignore invalid shares, duplicate city entries and repeated selections", () => {
    const shares = [
        { cityId: "sydney", share: 40, growthPct: 10 },
        { cityId: "sydney", share: 40, growthPct: 10 },
        { cityId: "perth", share: Number.NaN, growthPct: 10 },
        { cityId: "brisbane", share: 20, growthPct: Number.POSITIVE_INFINITY },
        { cityId: "adelaide", share: 101, growthPct: 10 },
    ];
    assert.equal(rankMarketShares(shares, ["sydney", "sydney", "perth", "brisbane", "adelaide"]).length, 1);
    assert.deepEqual(rankMarketShares(shares, []), []);
});

test("trend summaries rank complete 2025 averages and calculate change against exact 2019 data", () => {
    const points = [
        ...monthlySeries("sydney", 100.037, 125.046),
        ...monthlySeries("brisbane", 200, 150),
        { cityId: "sydney", month: "2026-01", value: 100000 },
    ];
    const before = structuredClone(points);
    const ranked = rankDemandTrends(points, ["sydney", "brisbane"]);
    assert.deepEqual(ranked.map((item) => item.cityId), ["brisbane", "sydney"]);
    assert.equal(ranked[0].average, 150);
    assert.ok(Math.abs(ranked[1].growthPct - (125.046 / 100.037 - 1) * 100) < 1e-10);
    assert.match(demandTrendInsight(ranked), /150.*2025.*25.0% lower than in 2019/);
    assert.deepEqual(points, before);
});

test("history summaries match the heatmap's exact December 2025 trailing-year index", () => {
    const points = [...monthlySeries("sydney", 100.037, 125.046), ...monthlySeries("perth", 100, 80)];
    const ranked = rankDemandHistory(points, ["sydney", "perth"]);
    assert.deepEqual(ranked.map((item) => item.cityId), ["sydney", "perth"]);
    assert.ok(Math.abs(ranked[0].index - (125.046 / 100.037 * 100)) < 1e-10);
    assert.notEqual(ranked[0].index, 125.046);
    assert.match(demandHistoryInsight(ranked), /December 2025 index of 125.0.*25.0% above.*2019/);
    assert.match(demandHistoryInsight(rankDemandHistory(points, ["perth"])), /80.0.*20.0% below/);
});

test("missing months never become zero demand or an invented baseline", () => {
    const missingCurrent = monthlySeries("sydney").filter((point) => point.month !== "2025-06");
    assert.deepEqual(rankDemandTrends(missingCurrent, ["sydney"]), []);
    assert.deepEqual(rankDemandHistory(missingCurrent, ["sydney"]), []);
    for (const points of [
        monthlySeries("sydney").filter((point) => point.month !== "2019-04"),
        monthlySeries("sydney", 0, 125),
    ]) {
        const trends = rankDemandTrends(points, ["sydney"]);
        assert.equal(trends[0].average, 125);
        assert.equal(trends[0].growthPct, null);
        assert.match(demandTrendInsight(trends), /baseline is unavailable/);
        assert.deepEqual(rankDemandHistory(points, ["sydney"]), []);
    }
});

test("zero, unchanged and tied indices are described without implying future job security", () => {
    const points = [...monthlySeries("sydney", 100, 100), ...monthlySeries("brisbane", 100, 100)];
    const tied = rankDemandHistory(points, ["sydney", "brisbane"]);
    assert.equal(tied[0].cityId, "brisbane");
    const insight = demandHistoryInsight(tied);
    assert.match(insight, /100.0.*about level with/);
    assert.match(insight, /2 selected cities share this top value/);
    assert.doesNotMatch(insight, /guarantee|future|job security/i);
    const zero = rankDemandHistory(monthlySeries("perth", 100, 0), ["perth"]);
    assert.equal(zero[0].index, 0);
    assert.match(demandHistoryInsight(zero), /100.0% below/);
});

test("monthly rankings handle duplicate points, no selection and unavailable data", () => {
    const points = monthlySeries("sydney");
    assert.deepEqual(rankDemandTrends([...points, points[0]], ["sydney", "sydney"]), rankDemandTrends(points, ["sydney"]));
    assert.deepEqual(rankDemandTrends(points, []), []);
    assert.deepEqual(rankDemandHistory(points, []), []);
    assert.match(marketShareInsight([]), /No market-share data/);
    assert.match(demandTrendInsight([]), /No complete 2025/);
    assert.match(demandHistoryInsight([]), /complete 2019 baseline/);
});
