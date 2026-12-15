// Shared with the frontend, which imports this file with `import type`

export type City = {
    id: string;
    name: string;
    state: string;
    lat: number;
    lng: number;
};

export type Occupation = {
    code: string;
    title: string;
};

// Raw aggregates from SQL, before scoring
export type CityMetrics = {
    cityId: string;
    current2025: number;
    baseline2019: number;
    cv: number;
};

export type CityScore = {
    cityId: string;
    current2025: number;
    baseline2019: number;
    growthPct: number;
    cv: number;
    currentScore: number;
    growthScore: number;
    stabilityScore: number;
    sustainabilityScore: number;
};

export type HouseholdScore = {
    cityId: string;
    score: number;
    rank: number;
};

export type MemberScores = {
    occupation: Occupation;
    cities: CityScore[];
};

export type ScoresResponse = {
    members: MemberScores[]; // Same order as the occupations in the query
    household: HouseholdScore[]; // Best city first
};
