import Link from "next/link";
import type { Route } from "next";
import { requireAdmin } from "@/features/admin/auth/dal";
import { AdminPageHeader } from "@/features/admin/AdminPageHeader";
import { AdminFilters } from "@/features/admin/AdminFilters";
import { ClaimLink } from "@/features/admin/vendors/ClaimLink";
import { formatReceivedAt } from "@/features/admin/leads/format";
import { OUTREACH_COLORS, OUTREACH_LABELS } from "@/features/admin/vendors/outreach";
import { claimMessage, claimUrl } from "@/features/vendor-claim/token";
import { SITE_URL } from "@/shared/config/seo";
import { socialUrl } from "@/shared/config/social";
import { cn } from "cn";
import { ClaimRequestButtons } from "./ClaimRequestButtons";
import { listClaimRequests } from "./queries";
import { CLAIM_STATUSES, CLAIM_STATUS_COLORS, CLAIM_STATUS_LABELS, type ClaimStatusFilter } from "./status";

const externalLink =
  "text-foreground underline decoration-foreground/25 underline-offset-4 hover:decoration-foreground";

// «Это ваша страница?» requests. The link is sent only to the contacts the card lists (shown beside the
// one the person left), so a stranger who asks for someone else's page gets nothing.
export async function ClaimRequestListScreen({ filters }: { filters: { status: ClaimStatusFilter; page: number } }) {
  await requireAdmin();
  const { requests, total, totalPages } = await listClaimRequests(filters);

  const pageHref = (page: number) => {
    const params = new URLSearchParams();
    if (filters.status !== "new") params.set("status", filters.status);
    if (page > 1) params.set("page", String(page));
    const query = params.toString();
    return (query ? `/admin/claims?${query}` : "/admin/claims") as Route;
  };

  return (
    <>
      <AdminPageHeader
        title="Доступ к страницам"
        description={`Запросы «Это ваша страница?». Найдено: ${total}. Ссылку отправляйте только на контакт из карточки.`}
      />

      <AdminFilters
        fields={[
          {
            kind: "select",
            name: "status",
            label: "Статус",
            options: [
              ...CLAIM_STATUSES.map((status) => ({ value: status, label: CLAIM_STATUS_LABELS[status] })),
              { value: "all", label: "Все" },
            ],
            value: filters.status,
          },
        ]}
      />

      {requests.length === 0 ? (
        <p className="py-16 text-center text-sm text-muted-foreground">Запросов нет.</p>
      ) : (
        <div className="overflow-x-auto rounded-[20px] border border-border">
          <table className="w-full text-sm">
            <thead className="text-left text-[10px] tracking-[0.18em] text-muted-foreground uppercase">
              <tr className="border-b border-border">
                <th className="px-5 py-3 font-normal">Пришёл</th>
                <th className="px-5 py-3 font-normal">Страница</th>
                <th className="px-5 py-3 font-normal">Кто пишет</th>
                <th className="px-5 py-3 font-normal">Контакты в карточке</th>
                <th className="px-5 py-3 font-normal">Ссылка</th>
                <th className="px-5 py-3 font-normal">Статус</th>
              </tr>
            </thead>
            <tbody>
              {requests.map((request) => {
                const { vendor } = request;
                const token = vendor.claimToken;
                const message = token ? claimMessage(claimUrl(SITE_URL, token)) : null;
                // WhatsApp opens with the message typed in; Instagram can't, so it is copied below.
                const whatsappUrl = vendor.whatsapp
                  ? socialUrl("whatsapp", vendor.whatsapp)
                  : vendor.phone && `https://wa.me/${vendor.phone.replace(/\D/g, "")}`;
                const whatsappWithText = whatsappUrl ? new URL(whatsappUrl) : null;
                if (whatsappWithText && message) whatsappWithText.searchParams.set("text", message);

                return (
                  <tr key={request.id} className="border-b border-border align-top last:border-0 hover:bg-muted/40">
                    <td className="px-5 py-3 whitespace-nowrap text-muted-foreground">
                      {formatReceivedAt(request.createdAt)}
                    </td>
                    <td className="px-5 py-3">
                      <Link
                        href={`/admin/vendors/${vendor.id}` as Route}
                        className="font-medium text-foreground hover:underline"
                      >
                        {vendor.nameRu}
                      </Link>
                      <div className="mt-0.5 flex gap-2 text-xs">
                        <a
                          href={`/ru/catalog/${vendor.category}/${vendor.slug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={externalLink}
                        >
                          на сайте
                        </a>
                        <span className={OUTREACH_COLORS[vendor.outreachStatus]}>
                          {OUTREACH_LABELS[vendor.outreachStatus]}
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-3">
                      <div className="text-foreground">{request.name}</div>
                      <div className="text-xs break-all text-muted-foreground">{request.contact}</div>
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex flex-col gap-1 text-xs">
                        {vendor.instagram && (
                          <a
                            href={socialUrl("instagram", vendor.instagram)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={externalLink}
                          >
                            Instagram: {vendor.instagram}
                          </a>
                        )}
                        {whatsappWithText && (
                          <a
                            href={whatsappWithText.toString()}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={externalLink}
                          >
                            WhatsApp{message ? " (с текстом)" : ""}
                          </a>
                        )}
                        {vendor.phone && <span className="text-muted-foreground">{vendor.phone}</span>}
                        {!vendor.instagram && !whatsappWithText && !vendor.phone && (
                          <span className="text-muted-foreground">не указаны</span>
                        )}
                      </div>
                    </td>
                    <td className="px-5 py-3">
                      {token ? (
                        <ClaimLink token={token} withMessage />
                      ) : (
                        <span className="text-xs text-muted-foreground">У карточки уже есть владелец</span>
                      )}
                    </td>
                    <td className="px-5 py-3">
                      <div className={cn("mb-2 text-xs whitespace-nowrap", CLAIM_STATUS_COLORS[request.status])}>
                        {CLAIM_STATUS_LABELS[request.status]}
                      </div>
                      <ClaimRequestButtons requestId={request.id} status={request.status} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <nav className="mt-6 flex items-center gap-4 text-sm">
          {filters.page > 1 && (
            <Link href={pageHref(filters.page - 1)} className="text-foreground hover:underline">
              ← Новее
            </Link>
          )}
          <span className="text-muted-foreground">
            Страница {filters.page} из {totalPages}
          </span>
          {filters.page < totalPages && (
            <Link href={pageHref(filters.page + 1)} className="text-foreground hover:underline">
              Старше →
            </Link>
          )}
        </nav>
      )}
    </>
  );
}
