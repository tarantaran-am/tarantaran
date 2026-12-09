"use client";

import { useTransition } from "react";
import { Button } from "@/shared/components/ui/button";
import { releaseVendor } from "./actions";

export function ReleaseVendorButton({ vendorId, email }: { vendorId: string; email: string }) {
  const [pending, startTransition] = useTransition();

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={pending}
      onClick={() => {
        if (
          confirm(
            `Отвязать карточку от ${email}? Аккаунт больше не сможет её править, неотправленные изменения пропадут. Для карточки появится новая ссылка, старая перестанет работать.`,
          )
        ) {
          startTransition(() => releaseVendor(vendorId));
        }
      }}
    >
      {pending ? "Отвязываем…" : "Отвязать"}
    </Button>
  );
}
