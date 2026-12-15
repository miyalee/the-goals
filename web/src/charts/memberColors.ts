// Colors follow member order, independent of names or occupations.
export const MEMBER_COLORS = [
    "#ec8f2d", // Orange
    "#3c94bf", // Blue
    "#df78a5", // Pink
    "#8b72cf", // Purple
    "#45a493", // Teal
    "#b39a45", // Gold
];

export function memberColor(index: number): string {
    return MEMBER_COLORS[index % MEMBER_COLORS.length];
}
