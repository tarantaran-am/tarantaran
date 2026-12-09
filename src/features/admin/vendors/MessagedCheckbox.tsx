"use client";

import { useOptimistic, useTransition } from "react";
import { setVendorMessaged } from "./actions";

// A tick for "I messaged them that they are on the site", before verifying the vendor by hand.
export function MessagedCheckbox({ vendorId, messagedAt }: { vendorId: string; messagedAt: Date | null }) {
  const [, startTransition] = useTransition();
  const [checked, setChecked] = useOptimistic(messagedAt !== null);
  const date = messagedAt?.toLocaleDateString("ru-RU", { day: "numeric", month: "long", timeZone: "Asia/Yerevan" });

  return (
    <label
      className="inline-flex cursor-pointer items-center gap-2 text-xs whitespace-nowrap text-muted-foreground"
      title={checked && date ? `Написал ${date}` : "Отметьте, когда напишете подрядчику, что он есть на сайте"}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => {
          const next = event.target.checked;
          startTransition(async () => {
            setChecked(next);
            await setVendorMessaged(vendorId, next);
          });
        }}
        className="size-4 accent-primary"
      />
      {checked ? "Написал" : "Не писал"}
    </label>
  );
}
