import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { CalendarClock, Languages, MapPin, PencilLine, UsersRound, WifiOff } from "lucide-react";
import { Link, getPathname } from "@/i18n/navigation";
import { getRequestLocale } from "@/i18n/locale";
import { Container } from "@/shared/components/container";
import { FaqList, faqJsonLd } from "@/shared/components/FaqList";
import { JsonLd } from "@/shared/components/JsonLd";
import { SITE_URL } from "@/shared/config/seo";
import { BRAND } from "@/shared/config/site";
import { INVITATION_TEMPLATES, type InvitationTemplateName } from "./content";
import { TemplateCards } from "./TemplateCards";

export const INVITATION_ARTICLE = "/blog/wedding-invitation-text";

const STEPS = ["fill", "publish", "send"] as const;
const FEATURES = [
  { key: "rsvp", icon: UsersRound },
  { key: "map", icon: MapPin },
  { key: "countdown", icon: CalendarClock },
  { key: "languages", icon: Languages },
  { key: "offline", icon: WifiOff },
  { key: "edit", icon: PencilLine },
] as const;
const FAQ = ["free", "languages", "send", "replies", "photo", "privacy", "text"] as const;

const linkClass = "text-foreground underline decoration-foreground/30 underline-offset-2 hover:decoration-foreground";

export async function templateNames(): Promise<Record<InvitationTemplateName, string>> {
  const t = await getTranslations("Invitations.templates");
  return Object.fromEntries(INVITATION_TEMPLATES.map((template) => [template, t(template)])) as Record<
    InvitationTemplateName,
    string
  >;
}

// What search engines and first-time visitors read below the builder: the templates, how it works,
// what guests get, and the questions couples ask. The builder itself is an app with little text.
export async function InvitationsLanding() {
  const [locale, t, tInvitations, names] = await Promise.all([
    getRequestLocale(),
    getTranslations("InvitationsLanding"),
    getTranslations("Invitations"),
    templateNames(),
  ]);

  const url = new URL(getPathname({ href: "/invitations/new", locale }), SITE_URL).toString();
  const appJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: tInvitations("newTitle"),
    url,
    description: tInvitations("newMetaDescription"),
    applicationCategory: "LifestyleApplication",
    operatingSystem: "Any",
    inLanguage: ["hy", "ru", "en"],
    isAccessibleForFree: true,
    offers: { "@type": "Offer", price: "0", priceCurrency: "AMD" },
    provider: { "@type": "Organization", name: BRAND, url: SITE_URL },
  };
  const faqLd = faqJsonLd(FAQ.map((key) => ({ question: t(`faq.${key}.q`), answer: t(`faq.${key}.a`) })));

  return (
    <div className="border-t border-border">
      <JsonLd data={appJsonLd} />
      <JsonLd data={faqLd} />
      <Container className="flex flex-col gap-20 py-20 md:gap-28 md:py-28">
        <Block title={t("templatesTitle")} text={t("templatesText")}>
          <TemplateCards names={names} className="lg:grid-cols-8" />
        </Block>

        <Block title={t("howTitle")}>
          <ol className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {STEPS.map((step, index) => (
              <li key={step} className="rounded-[20px] border border-border p-6">
                <p className="font-serif text-[2rem] leading-none text-muted-foreground">{index + 1}</p>
                <h3 className="mt-4 text-[15px] font-medium text-foreground">{t(`steps.${step}.title`)}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{t(`steps.${step}.text`)}</p>
              </li>
            ))}
          </ol>
        </Block>

        <Block title={t("featuresTitle")}>
          <ul className="grid grid-cols-1 gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ key, icon: Icon }) => (
              <li key={key} className="flex gap-4">
                <Icon className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <div>
                  <h3 className="text-[15px] font-medium text-foreground">{t(`features.${key}.title`)}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{t(`features.${key}.text`)}</p>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-10 text-sm text-muted-foreground">
            {t.rich("articleLink", {
              link: (chunks: ReactNode) => (
                <Link href={INVITATION_ARTICLE} className={linkClass}>
                  {chunks}
                </Link>
              ),
            })}
          </p>
        </Block>

        <Block title={t("faqTitle")}>
          <FaqList
            items={FAQ.map((key) => ({
              id: key,
              question: t(`faq.${key}.q`),
              answer:
                key === "text" ? (
                  <>
                    {t(`faq.${key}.a`)}{" "}
                    <Link href={INVITATION_ARTICLE} className={linkClass}>
                      →
                    </Link>
                  </>
                ) : (
                  t(`faq.${key}.a`)
                ),
            }))}
          />
        </Block>
      </Container>
    </div>
  );
}

function Block({ title, text, children }: { title: string; text?: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="font-serif text-[length:var(--text-section-sm)] leading-[1.15] text-foreground">{title}</h2>
      {text && <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-muted-foreground">{text}</p>}
      <div className="mt-10">{children}</div>
    </section>
  );
}
