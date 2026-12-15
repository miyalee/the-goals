import type { CHARTS } from "./assets.ts";
import type { Occupation } from "../../api/src/types.ts";

export type Member = {
    id: "maya" | "alex";
    name: string;
    occupation: Occupation;
    isYou: boolean;
};

export const MEMBERS: Record<Member["id"], Member> = {
    maya: { id: "maya", name: "Maya", occupation: { code: "2H", title: "Medical Practitioners and Nurses" }, isYou: true },
    alex: { id: "alex", name: "Alex", occupation: { code: "26", title: "ICT Professionals" }, isYou: false },
};

// prettier-ignore
export const CITIES = [
    { id: "brisbane", name: "Brisbane" },
    { id: "sydney", name: "Sydney" },
    { id: "melbourne", name: "Melbourne" },
    { id: "perth", name: "Perth" },
    { id: "adelaide", name: "Adelaide" },
    { id: "gold-coast", name: "Gold Coast" },
    { id: "canberra", name: "Canberra & ACT" },
    { id: "newcastle", name: "Newcastle & Hunter" },
];

export function cityName(id: string): string {
    return CITIES.find((city) => city.id === id)?.name ?? id;
}

export type SummaryBlock =
    | { type: "cityOverview" }
    | { type: "rankings"; metric: "current2025" | "growthPct" | "stabilityScore"; title: string; unit: string }
    | { type: "household" }
    | { type: "recommendation" };

export type Step = {
    id: string;
    label: string;
    title: string;
    titleHelp?: boolean;
    chart: keyof typeof CHARTS;
    chartAlt: string;
    chips: string[];
    highlight?: boolean;
    summary: SummaryBlock[];
};


export const MEMBER_TAGS = ["#Information","#Information","#Information","#Information"];

export const STEPS: Step[] = [
    {
        "id": "candidate-cities",
        "label": "Candidate cities",
        "title": "Candidate cities around Australia",
        "chart": "candidateCities",
        "chartAlt": "Map of Australia marking the eight candidate cities.",
        "chips": [
            "Geographic differences between cities",
            "A different map style",
            "Explore More"
        ],
        "summary": [
            {
                "type": "cityOverview"
            }
        ]
    },
    {
        "id": "job-market",
        "label": "Job market",
        "title": "Job market: Nurse and ICT",
        "chart": "jobMarket",
        "chartAlt": "Treemaps of each city's share of nursing and ICT job demand, coloured by average growth.",
        "chips": [
            "Details about this analysis",
            "A different data style",
            "Explore More"
        ],
        "summary": [
            {
                "type": "rankings",
                "metric": "current2025",
                "title": "Monthly demand · 2025",
                "unit": "Annual monthly average"
            }
        ]
    },
    {
        "id": "demand-trends",
        "label": "Demand trends",
        "title": "Demand trends: ICT and Nurse Jobs Demand Trends 2015~2025",
        "chart": "demandTrends",
        "chartAlt": "Line charts of nursing and ICT job demand by city from 2015 to 2025.",
        "chips": [
            "Details about this analysis",
            "Explore More"
        ],
        "summary": [
            {
                "type": "rankings",
                "metric": "growthPct",
                "title": "Demand change",
                "unit": "2025 average vs 2019 average"
            }
        ]
    },
    {
        "id": "job-history",
        "label": "History of job market",
        "title": "History of Job market : Nurse and ICT",
        "chart": "jobHistory",
        "chartAlt": "Heatmaps of the monthly demand index for nursing and ICT by city, 2019 to 2026.",
        "chips": [
            "Details about this analysis",
            "Explore More"
        ],
        "summary": [
            {
                "type": "rankings",
                "metric": "growthPct",
                "title": "Demand change",
                "unit": "2025 average vs 2019 average"
            }
        ]
    },
    {
        "id": "job-stability",
        "label": "Job stability",
        "title": "Job Stability : Nurse and ICT",
        "chart": "jobStability",
        "chartAlt": "Scatter plot of job growth against stability score for each city, for nursing and ICT.",
        "chips": [
            "Details about this analysis",
            "Explore More"
        ],
        "summary": [
            {
                "type": "rankings",
                "metric": "stabilityScore",
                "title": "Stability ranking",
                "unit": "Score / 100"
            }
        ]
    },
    {
        "id": "career-match-1",
        "label": "Career match",
        "title": "Career match : Nurse and ICT",
        "chart": "careerMatch1",
        "chartAlt": "Scatter plot of nurse stability against ICT stability, sized by household weak-link score.",
        "chips": [
            "Details about this analysis",
            "Explore More"
        ],
        "summary": [
            {
                "type": "household"
            }
        ]
    },
    {
        "id": "recommendation",
        "label": "Final Recommendation",
        "title": "Final Recommendation",
        "chart": "recommendation",
        "chartAlt": "Map of Australia with a column per city showing combined job demand and score; Brisbane is highlighted.",
        "chips": [
            "Details about this analysis",
            "Explore More"
        ],
        "highlight": true,
        "summary": [
            {
                "type": "recommendation"
            }
        ]
    }
];
