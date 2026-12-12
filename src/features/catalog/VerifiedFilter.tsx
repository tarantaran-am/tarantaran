"use client";

import { useTranslations } from "next-intl";
import { BadgeCheck } from "lucide-react";
import { useSetSearchParams } from "@/shared/lib/use-set-search-params";

// Narrows the list to vendors we have personally contacted (`?verified=1`).
export function VerifiedFilter({ verified }: { verified: boolean }) {
  const t = useTranslations("VerifiedFilter");
  const setSearchParams = useSetSearchParams();

  return (
    <label className="inline-flex cursor-pointer items-center gap-2 text-sm whitespace-nowrap text-foreground select-none">
      <input
        type="checkbox"
        checked={verified}
        onChange={(event) => setSearchParams({ verified: event.target.checked ? "1" : undefined })}
        className="size-4 accent-primary"
      />
      {t("label")}
      <BadgeCheck className="size-4 fill-primary text-primary-foreground" aria-hidden />
    </label>
  );
}
