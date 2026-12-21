import type { ClaimRequestStatus } from "@/generated/prisma/enums";

export const CLAIM_STATUSES = ["new", "sent", "rejected"] as const satisfies readonly ClaimRequestStatus[];

export const CLAIM_STATUS_LABELS: Record<ClaimRequestStatus, string> = {
  new: "Новый",
  sent: "Ссылка отправлена",
  rejected: "Отклонён",
};

export const CLAIM_STATUS_COLORS: Record<ClaimRequestStatus, string> = {
  new: "font-medium text-yellow-600",
  sent: "font-medium text-emerald-600",
  rejected: "text-muted-foreground",
};

// The list's filter: one status, or every request ("all"). New ones by default.
export type ClaimStatusFilter = ClaimRequestStatus | "all";

export function parseClaimStatus(value: unknown): ClaimStatusFilter {
  return value === "all" || CLAIM_STATUSES.includes(value as ClaimRequestStatus) ? (value as ClaimStatusFilter) : "new";
}
