"use client";

import { useTransition } from "react";
import { Button } from "@/shared/components/ui/button";
import { removeVendorOnRequest, restoreRemovedVendor } from "./actions";

export function RemoveOnRequestButton({ vendorId, name }: { vendorId: string; name: string }) {
  const [pending, startTransition] = useTransition();

  return (
    <Button
      type="button"
      variant="outline"
      disabled={pending}
      onClick={() => {
        if (
          confirm(
            `Убрать «${name}» по просьбе подрядчика? Карточка скроется с сайта, фото удалятся насовсем, галочка и личная ссылка снимутся. Сама карточка останется в админке, чтобы его не добавили снова.`,
          )
        ) {
          startTransition(() => removeVendorOnRequest(vendorId));
        }
      }}
    >
      {pending ? "Убираем…" : "Удалить по просьбе"}
    </Button>
  );
}

export function RestoreVendorButton({ vendorId }: { vendorId: string }) {
  const [pending, startTransition] = useTransition();

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={pending}
      onClick={() => {
        if (confirm("Вернуть карточку на сайт? Фото не вернутся: их нужно будет добавить заново.")) {
          startTransition(() => restoreRemovedVendor(vendorId));
        }
      }}
    >
      {pending ? "Возвращаем…" : "Вернуть на сайт"}
    </Button>
  );
}
