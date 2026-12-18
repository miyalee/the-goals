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

test("history includes eleven prior months before the January 2019 result", () => {
    const points = [
        ...pointsFor("sydney", "2018-01", "2018-12", 50),
        ...pointsFor("sydney", "2019-01", "2019-12", 100),
    ];
    const [history] = buildDemandHistory(points);
    assert.equal(history.cells.length, 84);
    assert.equal(history.baseline, 100);
    assert.equal(history.cells[0].month, "2019-01");
    assert.ok(Math.abs(history.cells[0].index - (11 * 50 + 100) / 12) < 1e-10);
    assert.equal(history.cells[11].index, 100);
});

test("history uses an exact independent 2019 baseline for each city", () => {
    const points = [
        ...pointsFor("sydney", "2018-01", "2019-12", 1.04),
        ...pointsFor("sydney", "2020-01", "2020-12", 2.08),
        ...pointsFor("perth", "2018-01", "2020-12", 10),
    ];
    const histories = buildDemandHistory(points);
    const sydney = histories.find((city) => city.cityId === "sydney");
    const perth = histories.find((city) => city.cityId === "perth");
    assert.ok(Math.abs(sydney.baseline - 1.04) < 1e-10);
    assert.ok(Math.abs(sydney.cells.find((cell) => cell.month === "2020-12").index - 200) < 1e-10);
    assert.equal(perth.cells.find((cell) => cell.month === "2020-12").index, 100);
});

test("a missing rolling month stays unavailable instead of averaging fewer months", () => {
    const points = pointsFor("sydney", "2018-01", "2021-12", 100).filter((point) => point.month !== "2020-03");
    const [history] = buildDemandHistory(points);
    assert.equal(history.cells.find((cell) => cell.month === "2020-02").index, 100);
    assert.equal(history.cells.find((cell) => cell.month === "2020-03").index, null);
    assert.equal(history.cells.find((cell) => cell.month === "2021-02").index, null);
    assert.equal(history.cells.find((cell) => cell.month === "2021-03").index, 100);
});

test("zero or incomplete baselines cannot produce a demand index", () => {
    const points = [
        ...pointsFor("perth", "2018-01", "2020-12", 0),
        ...pointsFor("sydney", "2018-01", "2020-12", 100).filter((point) => point.month !== "2019-06"),
    ];
    for (const history of buildDemandHistory(points)) {
        assert.equal(history.baseline, null);
        assert.ok(history.cells.every((cell) => cell.index === null));
    }
    assert.deepEqual(buildDemandHistory([]), []);
});

test("calendar ranges cross year boundaries and reject invalid or reversed ranges", () => {
    assert.deepEqual(calendarMonths("2019-11", "2020-02"), ["2019-11", "2019-12", "2020-01", "2020-02"]);
    assert.deepEqual(calendarMonths("2020-01", "2019-01"), []);
    assert.deepEqual(calendarMonths("2019-13", "2020-01"), []);
});
