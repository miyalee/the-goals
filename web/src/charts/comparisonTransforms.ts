import type { CityScore, HouseholdScore, MemberScores } from "../../../api/src/types.ts";

export type CareerPair = {
    cityId: string;
    first: CityScore;
    second: CityScore;
    score: number;
};

// Join by city ID: API arrays need not arrive in the same order.
export function careerPairs(first: MemberScores, second: MemberScores, household: HouseholdScore[]): CareerPair[] {
    const secondByCity = new Map(second.cities.map((city) => [city.cityId, city]));
    const householdByCity = new Map(household.map((city) => [city.cityId, city.score]));
    return first.cities.flatMap((city) => {
        const other = secondByCity.get(city.cityId);
        const score = householdByCity.get(city.cityId);
        if (!other || score === undefined || ![city.stabilityScore, other.stabilityScore, score].every(Number.isFinite)) {
            return [];
        }
        return [{ cityId: city.cityId, first: city, second: other, score }];
    });
}

// A shared domain makes the same shade mean the same growth rate for all members.
export function growthDomain(values: number[]): [number, number] {
    const finite = values.filter(Number.isFinite);
    const min = Math.min(0, ...finite);
    const max = Math.max(0, ...finite);
    return min === max ? [-1, 1] : [min, max];
}
