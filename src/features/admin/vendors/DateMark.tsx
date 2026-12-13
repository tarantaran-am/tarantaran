"use client";

import { useState } from "react";
import { DateInput } from "@/shared/components/ui/date-input";
import { Button } from "@/shared/components/ui/button";
import { yerevanDay } from "@/shared/lib/vendor-status";

// One of the vendor's dated marks in the admin form: a day, or empty when the mark is off. "Сегодня"
// sets today, "Снять" clears it; any other day can be picked by hand.
export function DateMark({
  name,
  label,
  hint,
  defaultValue,
  error,
}: {
  name: string;
  label: string;
  hint: string;
  defaultValue: string;
  error?: string;
}) {
  const [day, setDay] = useState(defaultValue);
  const today = yerevanDay(new Date());

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={name} className="text-sm text-foreground">
        {label}
        <span className="block text-xs text-muted-foreground">{hint}</span>
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <DateInput
          id={name}
          name={name}
          value={day}
          max={today}
          onChange={(event) => setDay(event.target.value)}
          aria-invalid={error ? true : undefined}
          className="w-44"
        />
        {day !== today && (
          <Button type="button" variant="outline" size="sm" onClick={() => setDay(today)}>
            Сегодня
          </Button>
        )}
        {day && (
          <Button type="button" variant="ghost" size="sm" onClick={() => setDay("")}>
            Снять
          </Button>
        )}
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
