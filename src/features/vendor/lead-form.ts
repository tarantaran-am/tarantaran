import { z } from "zod";
import { isValidPhone } from "@/shared/lib/phone";
import { MESSAGE_MAX_LENGTH, isEventDateInRange } from "./lead-limits";

// The request form's fields and their rules, shared by the server and the browser: a request made
// without a connection is checked on the device before it waits in the queue, so the visitor fixes it
// now rather than hearing of it later.

export type LeadField = "name" | "phone" | "eventDate" | "message";

export type LeadValues = {
  name: string;
  phoneCountry: string;
  phone: string;
  eventDate: string;
  message: string;
  whatsapp: boolean;
  telegram: boolean;
};

const leadSchema = z.object({
  name: z.string().trim().min(1).max(100),
  eventDate: z.union([z.literal(""), z.iso.date().refine((date) => isEventDateInRange(date))]),
  message: z.string().trim().max(MESSAGE_MAX_LENGTH),
});

export type CheckedLead = { name: string; eventDate: string; message: string };

export function checkLead(values: LeadValues): { invalid: LeadField[] } | { lead: CheckedLead } {
  const parsed = leadSchema.safeParse(values);
  // Checked apart from the schema so a bad phone is reported together with any other invalid field.
  const phoneValid = isValidPhone(values.phoneCountry, values.phone);
  if (parsed.success && phoneValid) return { lead: parsed.data };
  const invalid = new Set(parsed.error?.issues.map((issue) => issue.path[0] as LeadField));
  if (!phoneValid) invalid.add("phone");
  return { invalid: [...invalid] };
}

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export function leadValuesFrom(formData: FormData): LeadValues {
  return {
    name: text(formData, "name"),
    phoneCountry: text(formData, "phoneCountry"),
    phone: text(formData, "phone"),
    eventDate: text(formData, "eventDate"),
    message: text(formData, "message"),
    whatsapp: formData.get("whatsapp") === "on",
    telegram: formData.get("telegram") === "on",
  };
}
