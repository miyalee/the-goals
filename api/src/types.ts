// 前后端共享的数据约定。前端通过 import type 引用，不会把服务端代码打包进去。
// TypeScript 类型仅做编译检查；外部请求仍需 Zod 校验，计算前也要检查数值。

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

// SQL 汇总值，还没有归一化或舍入。
export type CityMetrics = {
    cityId: string;
    current2025: number;
    baseline2019: number;
    cv: number; // 需求波动相对均值的大小：标准差 / 均值。
};

export type CityScore = {
    cityId: string;
    current2025: number;
    baseline2019: number;
    growthPct: number; // 百分数，例如 -37.2 表示下降 37.2%，不是 -0.372。
    cv: number;
    currentScore: number;
    growthScore: number;
    stabilityScore: number;
    sustainabilityScore: number; // 需求、增长、稳定性三项归一化分数的平均值。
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
