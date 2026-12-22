"use client";

import { useOptimistic, useTransition } from "react";
import { setHideUnconfirmedVendors } from "./actions";
import type { UnconfirmedCounts } from "./queries";

// The site-wide «Скрыть неподтверждённых» tick over the vendor list, saved as soon as it is clicked. Turning it on
// takes most of the catalog off the site and out of search, so it asks first.
export function HideUnconfirmedToggle({ checked: saved, counts }: { checked: boolean; counts: UnconfirmedCounts }) {
  const [pending, startTransition] = useTransition();
  const [checked, setChecked] = useOptimistic(saved);

  return (
    <label
      className="inline-flex cursor-pointer items-center gap-2 text-sm whitespace-nowrap text-foreground"
      title="На сайте останутся только подрядчики со статусом «Подтверждён». Остальные карточки сохраняются и вернутся, если снять галочку."
    >
      <input
        type="checkbox"
        checked={checked}
        disabled={pending}
        onChange={(event) => {
          const next = event.target.checked;
          if (next && !confirm(hideWarning(counts))) return;
          startTransition(async () => {
            setChecked(next);
            await setHideUnconfirmedVendors(next);
          });
        }}
        className="size-4 accent-foreground"
      />
      Скрыть неподтверждённых
    </label>
  );
}

const hideWarning = ({ total, confirmed, venues, confirmedVenues }: UnconfirmedCounts) =>
  `Скрыть неподтверждённых? С сайта исчезнут карточки: ${total - confirmed} из ${total}. ` +
  `Останутся подтверждённые: ${confirmed}, из них залов ${confirmedVenues} из ${venues}.\n\n` +
  "Страницы скрытых карточек станут отвечать 404, и Google уберёт их из поиска вместе с переходами. " +
  "Если потом снять галочку, вернуться в поиск они могут не сразу.";
