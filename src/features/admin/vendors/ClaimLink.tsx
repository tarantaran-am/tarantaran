import { SITE_URL } from "@/shared/config/seo";
import { CopyButton } from "@/features/admin/CopyButton";
import { claimMessage, claimUrl } from "@/features/vendor-claim/token";

// A card's personal link: "Сообщение" copies it with the Armenian line to send in a chat, "Ссылка" alone.
export function ClaimLink({ token }: { token: string }) {
  const url = claimUrl(SITE_URL, token);
  return (
    <div className="flex flex-wrap gap-1.5">
      <CopyButton text={claimMessage(url)} label="Сообщение" title={url} />
      <CopyButton text={url} label="Ссылка" />
    </div>
  );
}
