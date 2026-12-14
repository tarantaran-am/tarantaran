"use client";

import { useOptimistic, useTransition } from "react";
import type { OutreachStatus } from "@/generated/prisma/enums";
import { setVendorOutreach } from "./actions";
import { ChevronsUpDown } from "lucide-react";
import { cn } from "cn";
import { OUTREACH_COLORS, OUTREACH_LABELS, OUTREACH_STATUSES } from "./outreach";

// The vendor's status, saved as soon as it is picked: a full select on the vendor's page, and in the list
// (`compact`) the coloured label with a separate small icon next to it, an invisible native select over
// the icon. "Не согласен" takes the card down, so it, and bringing such a card back, are confirmed first.
export function OutreachSelect({
  vendorId,
  name,
  status,
  compact,
}: {
  vendorId: string;
  name: string;
  status: OutreachStatus;
  compact?: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [shown, setShown] = useOptimistic(status);

  const select = (
    <select
      value={shown}
      disabled={pending}
      aria-label={`Статус ${name}`}
      onChange={(event) => {
        const next = event.target.value as OutreachStatus;
        if (next === "declined" && !confirm(DECLINE_WARNING(name))) return;
        if (status === "declined" && !confirm(RESTORE_WARNING)) return;
        startTransition(async () => {
          setShown(next);
          await setVendorOutreach(vendorId, next);
        });
      }}
      className={
        compact
          ? "absolute inset-0 cursor-pointer opacity-0 disabled:cursor-wait"
          : "h-10 rounded-full border border-input bg-background px-4 text-sm text-foreground disabled:opacity-60"
      }
    >
      {OUTREACH_STATUSES.map((value) => (
        <option key={value} value={value}>
          {OUTREACH_LABELS[value]}
        </option>
      ))}
    </select>
  );

  if (!compact) return select;
  return (
    <span className="inline-flex items-center gap-1.5 text-xs whitespace-nowrap">
      <span className={OUTREACH_COLORS[shown]}>{OUTREACH_LABELS[shown]}</span>
      <span
        className={cn(
          "relative inline-flex size-6 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground",
          pending && "opacity-60",
        )}
        title="Сменить статус"
      >
        <ChevronsUpDown className="size-3.5" aria-hidden />
        {select}
      </span>
    </span>
  );
}

const DECLINE_WARNING = (name: string) =>
  `«${name}» не согласен? Карточка скроется с сайта, фото удалятся насовсем, личная ссылка снимется. Сама карточка останется в админке, чтобы его не добавили снова.`;

const RESTORE_WARNING = "Вернуть карточку на сайт? Фото не вернутся: их нужно будет добавить заново.";
