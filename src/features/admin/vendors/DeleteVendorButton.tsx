"use client";

import { useTransition } from "react";
import { Button } from "@/shared/components/ui/button";
import { deleteVendor } from "./actions";

export function DeleteVendorButton({
  vendorId,
  name,
  ownerEmail,
}: {
  vendorId: string;
  name: string;
  ownerEmail: string | null;
}) {
  const [pending, startTransition] = useTransition();

  return (
    <Button
      type="button"
      variant="destructive"
      disabled={pending}
      onClick={() => {
        if (confirm(DELETE_WARNING(name, ownerEmail))) startTransition(() => deleteVendor(vendorId));
      }}
    >
      {pending ? "Удаляем…" : "Удалить насовсем"}
    </Button>
  );
}

const DELETE_WARNING = (name: string, ownerEmail: string | null) =>
  `Удалить «${name}» насовсем? Карточка, фото, заявки, статистика и избранное удалятся из базы, вернуть их нельзя.${
    ownerEmail ? ` Анкета владельца (${ownerEmail}) тоже удалится, его аккаунт останется без карточки.` : ""
  }`;
