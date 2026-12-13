"use client";

import { useOptimistic, useTransition } from "react";
import { setVendorPublished, setVendorVerified } from "./actions";

const ACTIONS = { published: setVendorPublished, verified: setVendorVerified };

// A tick in the vendor list, saved as soon as it is clicked: "На сайте" or "Подтверждён".
export function VendorTickBox({
  vendorId,
  kind,
  checked: saved,
  label,
}: {
  vendorId: string;
  kind: keyof typeof ACTIONS;
  checked: boolean;
  label: string;
}) {
  const [pending, startTransition] = useTransition();
  const [checked, setChecked] = useOptimistic(saved);

  return (
    <label className="inline-flex cursor-pointer items-center gap-2 text-xs whitespace-nowrap text-muted-foreground">
      <input
        type="checkbox"
        checked={checked}
        disabled={pending}
        aria-label={label}
        onChange={(event) => {
          const next = event.target.checked;
          startTransition(async () => {
            setChecked(next);
            await ACTIONS[kind](vendorId, next);
          });
        }}
        className="size-4 accent-foreground"
      />
    </label>
  );
}
