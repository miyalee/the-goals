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
    | { type: "marketShare" }
    | { type: "demandTrend" }
    | { type: "demandHistory" }
    | { type: "rankings"; metric: "current2025" | "growthPct" | "stabilityScore"; title: string; unit: string }
    | { type: "household" }
    | { type: "recommendation" };

export type Step = {
    id: string;
    label: string;
    title: string;
    titleHelp?: boolean;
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
        "title": "Job market",
        "chips": [
            "Details about this analysis",
            "A different data style",
            "Explore More"
        ],
        "summary": [
            {
                "type": "marketShare"
            }
        ]
    },
    {
        "id": "demand-trends",
        "label": "Demand trends",
        "title": "Demand trends",
        "chips": [
            "Details about this analysis",
            "Explore More"
        ],
        "summary": [
            {
                "type": "demandTrend"
            }
        ]
    },
    {
        "id": "job-history",
        "label": "History of job market",
        "title": "History of job market",
        "chips": [
            "Details about this analysis",
            "Explore More"
        ],
        "summary": [
            {
                "type": "demandHistory"
            }
        ]
    },
    {
        "id": "job-stability",
        "label": "Job stability",
        "title": "Job stability",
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
        "title": "Career match",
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
