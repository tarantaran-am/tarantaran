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
