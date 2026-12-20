"use client";

import { useOptimistic, useTransition } from "react";
import { cn } from "cn";
import { setVendorDate, type VendorDateField } from "./actions";

const LABELS: Record<VendorDateField, string> = { confirmedAt: "Подтверждён", trialUntil: "Trial до" };

// A date cell of the vendor list ("Подтверждён", "Trial до"), saved as soon as a whole date is picked or the
// field is cleared. It has no name, so the filter form around the table never sends it.
export function VendorDateInput({
  vendorId,
  field,
  name,
  value: saved,
}: {
  vendorId: string;
  field: VendorDateField;
  name: string;
  value: string;
}) {
  const [pending, startTransition] = useTransition();
  const [value, setValue] = useOptimistic(saved);

  return (
    <input
      type="date"
      value={value}
      disabled={pending}
      aria-label={`${LABELS[field]}: ${name}`}
      onChange={(event) => {
        const next = event.target.value;
        if (next === value) return;
        startTransition(async () => {
          setValue(next);
          await setVendorDate(vendorId, field, next);
        });
      }}
      className={cn(
        "h-8 rounded-full border border-input bg-background px-3 text-xs text-foreground tabular-nums disabled:opacity-60",
        !value && "text-muted-foreground",
      )}
    />
  );
}
