import "server-only";
import { getTranslations } from "next-intl/server";
import { getPathname } from "@/i18n/navigation";
import type { Category } from "@/generated/prisma/client";
import { SITE_URL } from "@/shared/config/seo";
import { socialUrl } from "@/shared/config/social";
import { escapeHtml, sendTelegramMessage } from "@/shared/lib/telegram";
import type { Locale } from "@/shared/model/types";

const ADMIN_LOCALE = "ru";
const LANGUAGE_NAMES: Record<Locale, string> = { hy: "армянский", ru: "русский", en: "английский" };

const link = (href: string, label: string) => `<a href="${escapeHtml(href)}">${escapeHtml(label)}</a>`;

export type ClaimRequestNotification = {
  vendor: {
    slug: string;
    category: Category;
    nameRu: string;
    phone: string | null;
    instagram: string | null;
    whatsapp: string | null;
  };
  request: { name: string; contact: string; locale: Locale };
};

// Tells the admin someone says a page is theirs, with the card's own contacts beside the one they left:
// the link goes only to the card's.
export async function notifyClaimRequest({ vendor, request }: ClaimRequestNotification): Promise<void> {
  const tCategory = await getTranslations({ locale: ADMIN_LOCALE, namespace: "Category" });
  const vendorUrl = new URL(
    getPathname({ href: `/catalog/${vendor.category}/${vendor.slug}`, locale: ADMIN_LOCALE }),
    SITE_URL,
  ).toString();

  const cardContacts = [
    vendor.instagram && link(socialUrl("instagram", vendor.instagram), "Instagram"),
    vendor.whatsapp && link(socialUrl("whatsapp", vendor.whatsapp), "WhatsApp"),
    vendor.phone && escapeHtml(vendor.phone),
  ].filter(Boolean);

  const lines = [
    "<b>🙋 Это ваша страница? — новый запрос</b>",
    "",
    `<b>Страница:</b> ${link(vendorUrl, vendor.nameRu)} · ${escapeHtml(tCategory(`${vendor.category}.name`))}`,
    `<b>Контакты в карточке:</b> ${cardContacts.length > 0 ? cardContacts.join(" · ") : "не указаны"}`,
    "",
    `<b>Кто пишет:</b> ${escapeHtml(request.name)}`,
    `<b>Оставил контакт:</b> ${escapeHtml(request.contact)}`,
    `<b>Язык сайта:</b> ${LANGUAGE_NAMES[request.locale]}`,
    "",
    "Ссылку отправляйте только на контакт из карточки.",
    link(new URL("/admin/claims", SITE_URL).toString(), "Открыть запросы в админке"),
  ];
  await sendTelegramMessage(lines.join("\n"), { html: true });
}
