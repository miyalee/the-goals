// Shared API contracts; frontend import type references do not bundle server implementation code.
// Types are compile-time checks; validate requests with Zod and check numeric inputs before scoring.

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

// Raw SQL aggregates before normalisation or rounding.
export type CityMetrics = {
    cityId: string;
    current2025: number;
    baseline2019: number;
    cv: number; // Relative demand variation: standard deviation / mean.
};

export type CityScore = {
    cityId: string;
    current2025: number;
    baseline2019: number;
    growthPct: number; // Percentage change: -37.2 represents a 37.2% decrease.
    cv: number;
    currentScore: number;
    growthScore: number;
    stabilityScore: number;
    sustainabilityScore: number; // Mean of the normalised demand, growth and stability scores.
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

export type DemandPoint = {
    cityId: string;
    month: string; // YYYY-MM, from January 2015 through December 2025.
    value: number;
};

export type DemandResponse = {
    occupation: Occupation;
    points: DemandPoint[]; // City ID, then month, in ascending order.
};

export type MarketShare = {
    cityId: string;
    share: number; // Percentage of all eight cities' 2015–2025 mean monthly demand.
    growthPct: number; // Same 2025-versus-2019 change as /scores.
};

export type MarketShareResponse = {
    occupation: Occupation;
    cities: MarketShare[]; // City ID in ascending order; rounded shares may not sum to exactly 100.
};
