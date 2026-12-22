// Whether saving `next` changes what the site shows of the card, given the card as it is now. Being shown or not
// is no change of content. Lists count as the same in any order: the form sends its ticks in its own order.
export function contentChanged(current: Record<string, unknown>, next: Record<string, unknown>): boolean {
  return Object.keys(next).some((key) => key !== "isPublished" && normalized(current[key]) !== normalized(next[key]));
}

const normalized = (value: unknown) => JSON.stringify(Array.isArray(value) ? [...value].sort() : (value ?? null));
