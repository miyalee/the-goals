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
    { id: "brisbane", name: "Brisbane", about: "Queensland's river capital. Subtropical, with hot humid summers and mild dry winters; a relaxed, outdoor lifestyle." },
    { id: "sydney", name: "Sydney", about: "Australia's largest city, built around its harbour and beaches. Temperate and sunny, but the most expensive place to live." },
    { id: "melbourne", name: "Melbourne", about: "Victoria's capital on Port Phillip Bay. Changeable weather with cool winters; known for arts, food, coffee and sport." },
    { id: "perth", name: "Perth", about: "Western Australia's capital on the Swan River, far from the east coast. Mediterranean climate with hot, dry summers and long beaches." },
    { id: "adelaide", name: "Adelaide", about: "South Australia's compact capital between the hills and the gulf. Hot, dry summers, mild winters and nearby wine regions." },
    { id: "gold-coast", name: "Gold Coast", about: "Queensland coastal city south of Brisbane. Sunny and subtropical all year, with surf beaches and a holiday feel." },
    { id: "canberra", name: "Canberra & ACT", about: "The planned national capital, inland and green. Four clear seasons with frosty winters; quiet and government-centred." },
    { id: "newcastle", name: "Newcastle & Hunter", about: "Harbour city two hours north of Sydney, next to the Hunter Valley. Mild coastal climate, beaches and lower living costs." },
];

export function cityName(id: string): string {
    return CITIES.find((city) => city.id === id)?.name ?? id;
}

export type SummaryBlock =
    | { type: "cityOverview" }
    | { type: "marketShare" }
    | { type: "demandTrend" }
    | { type: "demandHistory" }
    | { type: "rankings"; metric: "current2025" | "growthPct" | "stabilityScore"; title: string }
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



export const STEPS: Step[] = [
    {
        "id": "candidate-cities",
        "label": "Candidate cities",
        "title": "Candidate cities around Australia",
        "chips": [
            "Compare city lifestyles",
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
                "title": "Stability ranking"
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
