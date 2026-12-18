import { test } from "node:test";
import assert from "node:assert/strict";
import { buildDemandHistory, calendarMonths, groupDemandPoints } from "../src/charts/demandTransforms.ts";

const pointsFor = (cityId, start, end, value) => calendarMonths(start, end).map((month) => ({
    cityId, month, value: typeof value === "function" ? value(month) : value,
}));

test("demand series use calendar order, retain zero and leave gaps in missing months", () => {
    const input = [
        { cityId: "sydney", month: "2015-03", value: 12 },
        { cityId: "sydney", month: "2015-01", value: 0 },
        { cityId: "sydney", month: "2015-13", value: 900 },
        { cityId: "sydney", month: "2015-04", value: NaN },
        { cityId: "sydney", month: "2015-05", value: -1 },
    ];
    const before = structuredClone(input);
    const [series] = groupDemandPoints(input);
    assert.equal(series.points.length, 132);
    assert.deepEqual(series.points.slice(0, 3), [
        { month: "2015-01", value: 0 },
        { month: "2015-02", value: null },
        { month: "2015-03", value: 12 },
    ]);
    assert.equal(series.points[4].value, null);
    assert.deepEqual(input, before);
});

test("annual history averages twelve months into seven years without mixing neighbouring years", () => {
    const points = [
        ...pointsFor("sydney", "2018-01", "2018-12", 10000),
        ...pointsFor("sydney", "2019-01", "2019-12", (month) => Number(month.slice(5))),
        ...pointsFor("sydney", "2026-01", "2026-12", 10000),
    ];
    const before = structuredClone(points);
    const [history] = buildDemandHistory(points);
    assert.deepEqual(history.cells.map((cell) => cell.year), ["2019", "2020", "2021", "2022", "2023", "2024", "2025"]);
    assert.equal(history.cells[0].average, 6.5);
    assert.ok(history.cells.slice(1).every((cell) => cell.average === null));
    assert.deepEqual(points, before);
});

test("annual history preserves each city's actual demand without index normalisation", () => {
    const points = [
        ...pointsFor("sydney", "2019-01", "2019-12", 1.04),
        ...pointsFor("sydney", "2020-01", "2020-12", 2.08),
        ...pointsFor("perth", "2019-01", "2020-12", 10),
    ];
    const histories = buildDemandHistory(points);
    const sydney = histories.find((city) => city.cityId === "sydney");
    const perth = histories.find((city) => city.cityId === "perth");
    assert.ok(Math.abs(sydney.cells.find((cell) => cell.year === "2020").average - 2.08) < 1e-10);
    assert.equal(perth.cells.find((cell) => cell.year === "2020").average, 10);
});

test("a missing month invalidates only its own annual average", () => {
    const points = pointsFor("sydney", "2019-01", "2021-12", 100).filter((point) => point.month !== "2020-03");
    const [history] = buildDemandHistory(points);
    assert.equal(history.cells.find((cell) => cell.year === "2019").average, 100);
    assert.equal(history.cells.find((cell) => cell.year === "2020").average, null);
    assert.equal(history.cells.find((cell) => cell.year === "2021").average, 100);
});

test("zero demand is valid and an incomplete 2019 year does not invalidate later years", () => {
    const points = [
        ...pointsFor("perth", "2019-01", "2025-12", 0),
        ...pointsFor("sydney", "2019-01", "2025-12", 100).filter((point) => point.month !== "2019-06"),
    ];
    const histories = buildDemandHistory(points);
    assert.ok(histories.find((row) => row.cityId === "perth").cells.every((cell) => cell.average === 0));
    const sydney = histories.find((row) => row.cityId === "sydney");
    assert.equal(sydney.cells[0].average, null);
    assert.equal(sydney.cells[6].average, 100);
    assert.deepEqual(buildDemandHistory([]), []);
});

test("calendar ranges cross year boundaries and reject invalid or reversed ranges", () => {
    assert.deepEqual(calendarMonths("2019-11", "2020-02"), ["2019-11", "2019-12", "2020-01", "2020-02"]);
    assert.deepEqual(calendarMonths("2020-01", "2019-01"), []);
    assert.deepEqual(calendarMonths("2019-13", "2020-01"), []);
});
