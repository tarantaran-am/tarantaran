import { SITE_URL } from "@/shared/config/seo";
import { CopyButton } from "@/features/admin/CopyButton";
import { claimMessage, claimUrl } from "@/features/vendor-claim/token";

// A card's personal link: "Ссылка" copies it alone; with `withMessage`, "Сообщение" copies it with the
// Armenian line to send in a chat. The vendor list shows only the link.
export function ClaimLink({ token, withMessage = false }: { token: string; withMessage?: boolean }) {
  const url = claimUrl(SITE_URL, token);
  return (
    <div className="flex flex-wrap gap-1.5">
      {withMessage && <CopyButton text={claimMessage(url)} label="Сообщение" title={url} />}
      <CopyButton text={url} label="Ссылка" title={url} />
    </div>
  );
}
