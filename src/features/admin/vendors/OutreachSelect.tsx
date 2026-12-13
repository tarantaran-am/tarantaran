"use client";

import { useOptimistic, useTransition } from "react";
import type { OutreachStatus } from "@/generated/prisma/enums";
import { setVendorOutreach } from "./actions";
import { OUTREACH_LABELS, OUTREACH_STATUSES } from "./outreach";

// The vendor's status on their page, saved as soon as it is picked. "Не согласен" takes the card down, so
// it, and bringing such a card back, are confirmed first.
export function OutreachSelect({ vendorId, name, status }: { vendorId: string; name: string; status: OutreachStatus }) {
  const [pending, startTransition] = useTransition();
  const [shown, setShown] = useOptimistic(status);

  return (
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
      className="h-10 rounded-full border border-input bg-background px-4 text-sm text-foreground disabled:opacity-60"
    >
      {OUTREACH_STATUSES.map((value) => (
        <option key={value} value={value}>
          {OUTREACH_LABELS[value]}
        </option>
      ))}
    </select>
  );
}

const DECLINE_WARNING = (name: string) =>
  `«${name}» не согласен? Карточка скроется с сайта, фото удалятся насовсем, личная ссылка снимется. Сама карточка останется в админке, чтобы его не добавили снова.`;

const RESTORE_WARNING = "Вернуть карточку на сайт? Фото не вернутся: их нужно будет добавить заново.";
