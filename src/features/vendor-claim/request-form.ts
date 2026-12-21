import { z } from "zod";

// The "Is this your page?" form's fields and their rules, shared by the server and the browser.

export type ClaimRequestField = "name" | "contact";
export type ClaimRequestValues = Record<ClaimRequestField, string>;

export const CLAIM_REQUEST_MAX_LENGTH = { name: 100, contact: 200 } as const;

const schema = z.object({
  name: z.string().trim().min(1).max(CLAIM_REQUEST_MAX_LENGTH.name),
  // An Instagram name, a phone number or a link: at least a few characters to reach them by.
  contact: z.string().trim().min(3).max(CLAIM_REQUEST_MAX_LENGTH.contact),
});

export function checkClaimRequest(
  values: ClaimRequestValues,
): { invalid: ClaimRequestField[] } | { request: ClaimRequestValues } {
  const parsed = schema.safeParse(values);
  if (parsed.success) return { request: parsed.data };
  return { invalid: [...new Set(parsed.error.issues.map((issue) => issue.path[0] as ClaimRequestField))] };
}

export function claimRequestValuesFrom(formData: FormData): ClaimRequestValues {
  const text = (key: string) => {
    const value = formData.get(key);
    return typeof value === "string" ? value : "";
  };
  return { name: text("name"), contact: text("contact") };
}
