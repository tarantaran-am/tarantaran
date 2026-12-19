"use client";

import { useOptimistic, useTransition } from "react";
import { setHideUnconfirmedVendors } from "./actions";

// The site-wide «Скрыть неподтверждённых» tick over the vendor list, saved as soon as it is clicked.
export function HideUnconfirmedToggle({ checked: saved }: { checked: boolean }) {
  const [pending, startTransition] = useTransition();
  const [checked, setChecked] = useOptimistic(saved);

  return (
    <label
      className="inline-flex cursor-pointer items-center gap-2 text-sm whitespace-nowrap text-foreground"
      title="На сайте останутся только подрядчики со статусом «Подтверждён». Остальные карточки сохраняются и вернутся, если снять галочку."
    >
      <input
        type="checkbox"
        checked={checked}
        disabled={pending}
        onChange={(event) => {
          const next = event.target.checked;
          startTransition(async () => {
            setChecked(next);
            await setHideUnconfirmedVendors(next);
          });
        }}
        className="size-4 accent-foreground"
      />
      Скрыть неподтверждённых
    </label>
  );
}
