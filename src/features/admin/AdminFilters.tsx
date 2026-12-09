"use client";

import { useEffect, useRef, useTransition, type ReactNode } from "react";
import type { Route } from "next";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "cn";
import { FormSelect, type FormSelectOption } from "@/shared/components/FormSelect";
import { adminControlClass } from "@/features/admin/styles";

export type AdminFilterField =
  | { kind: "search"; name: string; placeholder: string; value: string }
  | { kind: "select"; name: string; label: string; options: readonly FormSelectOption[]; value: string };

const SEARCH_PAUSE_MS = 400;

// Filters over an admin list. They live in the URL and apply on their own: a select as soon as it is
// picked, the search box once typing pauses (or at once on Enter). Changing a filter drops the page number.
export function AdminFilters({ fields, children }: { fields: AdminFilterField[]; children?: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const formRef = useRef<HTMLFormElement>(null);
  const searchTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [pending, startTransition] = useTransition();

  useEffect(() => () => clearTimeout(searchTimer.current), []);

  // A select's own input still holds its old value when it reports a pick, so the pick comes in `changed`.
  function apply(changed?: { name: string; value: string }) {
    clearTimeout(searchTimer.current);
    const form = formRef.current;
    if (!form) return;
    const params = new URLSearchParams();
    for (const [name, value] of new FormData(form)) {
      if (typeof value === "string" && value.trim()) params.set(name, value.trim());
    }
    if (changed?.value) params.set(changed.name, changed.value);
    else if (changed) params.delete(changed.name);
    const query = params.toString();
    startTransition(() => router.replace((query ? `${pathname}?${query}` : pathname) as Route, { scroll: false }));
  }

  function applyAfterTyping() {
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => apply(), SEARCH_PAUSE_MS);
  }

  return (
    <form
      ref={formRef}
      aria-busy={pending}
      className={cn("mb-6 flex flex-wrap gap-3 transition-opacity", pending && "opacity-60")}
      onSubmit={(event) => {
        event.preventDefault();
        apply();
      }}
    >
      {fields.map((field) =>
        field.kind === "search" ? (
          <SearchField
            key={field.name}
            name={field.name}
            placeholder={field.placeholder}
            value={field.value}
            onType={applyAfterTyping}
            onEnter={() => apply()}
          />
        ) : (
          // Keyed by the value so the select follows the URL when it changes from outside (Reset, Back).
          <FormSelect
            key={`${field.name}:${field.value}`}
            name={field.name}
            aria-label={field.label}
            defaultValue={field.value}
            options={field.options}
            className="w-auto"
            onValueChange={(value) => apply({ name: field.name, value })}
          />
        ),
      )}
      {children}
    </form>
  );
}

function SearchField({
  name,
  placeholder,
  value,
  onType,
  onEnter,
}: {
  name: string;
  placeholder: string;
  value: string;
  onType: () => void;
  onEnter: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  // Follow the URL when it changes from outside (Reset, Back), but never while the admin is typing in it.
  useEffect(() => {
    const input = inputRef.current;
    if (input && document.activeElement !== input) input.value = value;
  }, [value]);

  return (
    <input
      ref={inputRef}
      type="search"
      name={name}
      defaultValue={value}
      placeholder={placeholder}
      aria-label={placeholder}
      className={cn(adminControlClass, "min-w-56 flex-1")}
      onChange={onType}
      onKeyDown={(event) => {
        // The selects' hidden inputs stop Enter from submitting the form by itself.
        if (event.key === "Enter" && !event.nativeEvent.isComposing) {
          event.preventDefault();
          onEnter();
        }
      }}
    />
  );
}
