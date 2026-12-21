"use client";

import { useTransition } from "react";
import type { ClaimRequestStatus } from "@/generated/prisma/enums";
import { Button } from "@/shared/components/ui/button";
import { markClaimRequestSent, rejectClaimRequest, reopenClaimRequest } from "./actions";

export function ClaimRequestButtons({ requestId, status }: { requestId: string; status: ClaimRequestStatus }) {
  const [pending, startTransition] = useTransition();
  const run = (action: (id: string) => Promise<void>) => startTransition(() => action(requestId));

  if (status !== "new") {
    return (
      <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={() => run(reopenClaimRequest)}>
        Вернуть в новые
      </Button>
    );
  }

  return (
    <div className="flex flex-wrap gap-1.5">
      <Button type="button" size="sm" disabled={pending} onClick={() => run(markClaimRequestSent)}>
        Ссылку отправил
      </Button>
      <Button type="button" variant="outline" size="sm" disabled={pending} onClick={() => run(rejectClaimRequest)}>
        Отклонить
      </Button>
    </div>
  );
}
