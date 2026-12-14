import type { OutreachStatus } from "@/generated/prisma/enums";

// The admin's contact with a vendor, in the order it goes. Only "Подтверждён" shows on the site, as the badge.
export const OUTREACH_STATUSES = [
  "not_contacted",
  "awaiting_reply",
  "agreed",
  "declined",
] as const satisfies readonly OutreachStatus[];

export const OUTREACH_LABELS: Record<OutreachStatus, string> = {
  not_contacted: "Ещё не писал",
  awaiting_reply: "Написал, ждём ответа",
  agreed: "Подтверждён",
  declined: "Не согласен",
};

// In the vendor list: Подтверждён green, waiting yellow, Не согласен red; not written to yet stays grey.
export const OUTREACH_COLORS: Record<OutreachStatus, string> = {
  not_contacted: "text-muted-foreground",
  awaiting_reply: "font-medium text-yellow-600",
  agreed: "font-medium text-emerald-600",
  declined: "font-medium text-destructive",
};
