"use client";

import { useOptimistic, useTransition } from "react";
import { cn } from "cn";
import { setVendorTrialUntil } from "./actions";

// "Trial до" in the vendor list, saved as soon as a whole date is picked or the field is cleared. It has
// no name, so the filter form around the table never sends it.
export function TrialUntilInput({ vendorId, name, value: saved }: { vendorId: string; name: string; value: string }) {
  const [pending, startTransition] = useTransition();
  const [value, setValue] = useOptimistic(saved);

  return (
    <input
      type="date"
      value={value}
      disabled={pending}
      aria-label={`Trial до: ${name}`}
      onChange={(event) => {
        const next = event.target.value;
        if (next === value) return;
        startTransition(async () => {
          setValue(next);
          await setVendorTrialUntil(vendorId, next);
        });
      }}
      className={cn(
        "h-8 rounded-full border border-input bg-background px-3 text-xs text-foreground tabular-nums disabled:opacity-60",
        !value && "text-muted-foreground",
      )}
    />
  );
}
