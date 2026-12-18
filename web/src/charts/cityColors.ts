// City colours stay consistent across members and city filters.
const CITY_COLORS: Record<string, string> = {
    brisbane: "#dd8528",
    sydney: "#3c8dbc",
    melbourne: "#8970ba",
    perth: "#259786",
    adelaide: "#cf6c97",
    "gold-coast": "#b19635",
    canberra: "#60748d",
    newcastle: "#c9694e",
};

export function cityColor(cityId: string): string {
    return CITY_COLORS[cityId] ?? "#7c8493";
}
