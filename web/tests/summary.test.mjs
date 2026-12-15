import { test } from "node:test";
import assert from "node:assert/strict";
import { demandChangeExplanation, householdInsight, memberInsight, rankCities, selectedHousehold } from "../src/summary.ts";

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
