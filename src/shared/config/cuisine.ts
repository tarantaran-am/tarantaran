export const CUISINES = ["armenian", "european", "georgian", "italian", "eastern", "russian"] as const;

export type CuisineSlug = (typeof CUISINES)[number];
