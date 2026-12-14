"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useTransition, type ReactNode } from "react";
import type { Route } from "next";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "cn";
import { FormSelect, type FormSelectOption } from "@/shared/components/FormSelect";
import { adminControlClass } from "@/features/admin/styles";

export type AdminFilterField =
  | { kind: "search"; name: string; placeholder: string; value: string }
  | { kind: "select"; name: string; label: string; options: readonly FormSelectOption[]; value: string };

const SEARCH_PAUSE_MS = 400;

type FilterApi = {
  // A select's own input still holds its old value when it reports a pick, so the pick comes in `changed`.
  apply: (changed?: { name: string; value: string }) => void;
  applyAfterTyping: () => void;
};

const FilterContext = createContext<FilterApi | null>(null);

function useFilterApi(): FilterApi {
  const api = useContext(FilterContext);
  if (!api) throw new Error("Admin filter fields must be inside AdminFilterForm");
  return api;
}

// The form behind admin filters. They live in the URL and apply on their own: a select as soon as it is
// picked, the search box once typing pauses (or at once on Enter). Changing a filter drops the page number.
// The fields can sit anywhere inside it, a table header included.
export function AdminFilterForm({ className, children }: { className?: string; children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const formRef = useRef<HTMLFormElement>(null);
  const searchTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [pending, startTransition] = useTransition();

  useEffect(() => () => clearTimeout(searchTimer.current), []);

  const api = useMemo<FilterApi>(() => {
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
    return {
      apply,
      applyAfterTyping() {
        clearTimeout(searchTimer.current);
        searchTimer.current = setTimeout(() => apply(), SEARCH_PAUSE_MS);
      },
    };
  }, [router, pathname]);

  return (
    <FilterContext value={api}>
      <form
        ref={formRef}
        aria-busy={pending}
        className={cn("transition-opacity", pending && "opacity-60", className)}
        onSubmit={(event) => {
          event.preventDefault();
          api.apply();
        }}
      >
        {children}
      </form>
    </FilterContext>
  );
}

export function AdminFilterControl({ field, className }: { field: AdminFilterField; className?: string }) {
  const { apply, applyAfterTyping } = useFilterApi();
  return field.kind === "search" ? (
    <SearchField
      name={field.name}
      placeholder={field.placeholder}
      value={field.value}
      onType={applyAfterTyping}
      onEnter={() => apply()}
      className={className}
    />
  ) : (
    // Keyed by the value so the select follows the URL when it changes from outside (Reset, Back).
    <FormSelect
      key={`${field.name}:${field.value}`}
      name={field.name}
      aria-label={field.label}
      defaultValue={field.value}
      options={field.options}
      className={className ?? "w-auto"}
      onValueChange={(value) => apply({ name: field.name, value })}
    />
  );
}

// Filters in a row over an admin list.
export function AdminFilters({ fields, children }: { fields: AdminFilterField[]; children?: ReactNode }) {
  return (
    <AdminFilterForm className="mb-6 flex flex-wrap gap-3">
      {fields.map((field) => (
        <AdminFilterControl
          key={field.name}
          field={field}
          className={field.kind === "search" ? "min-w-56 flex-1" : undefined}
        />
      ))}
      {children}
    </AdminFilterForm>
  );
}

function SearchField({
  name,
  placeholder,
  value,
  onType,
  onEnter,
  className,
}: {
  name: string;
  placeholder: string;
  value: string;
  onType: () => void;
  onEnter: () => void;
  className?: string;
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
      className={cn(adminControlClass, className)}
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
