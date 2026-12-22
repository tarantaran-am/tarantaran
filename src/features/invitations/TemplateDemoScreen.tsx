import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getRequestLocale } from "@/i18n/locale";
import { Breadcrumbs } from "@/shared/components/Breadcrumbs";
import { Container } from "@/shared/components/container";
import { Eyebrow } from "@/shared/components/eyebrow";
import { buttonVariants } from "@/shared/components/ui/button";
import type { InvitationLanguage, InvitationTemplateName } from "./content";
import { InvitationPage } from "./InvitationPage";
import { templateNames } from "./InvitationsLanding";
import { invitationMessages } from "./queries";
import { RsvpForm } from "./RsvpForm";
import { sampleView } from "./samples";
import { TemplateCards } from "./TemplateCards";
import { THEMES } from "./themes";

// A template shown filled in with a made-up wedding, in a phone frame like the builder's preview,
// with a button that opens the builder on that template.
export async function TemplateDemoScreen({ template }: { template: InvitationTemplateName }) {
  const locale = (await getRequestLocale()) as InvitationLanguage;
  const [t, tInvitations, tCrumbs, names, view, messages] = await Promise.all([
    getTranslations("InvitationsLanding"),
    getTranslations("Invitations"),
    getTranslations("Breadcrumbs"),
    templateNames(),
    sampleView(template, locale),
    invitationMessages(locale),
  ]);
  const name = names[template];

  return (
    <div className="pt-16 md:pt-[68px]">
      <Container className="py-10 md:py-14">
        <Breadcrumbs
          locale={locale}
          items={[
            { label: tCrumbs("home"), href: "/" },
            { label: tInvitations("newTitle"), href: "/invitations/new" },
            { label: name },
          ]}
        />
        <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-16">
          <div className="flex flex-col gap-6">
            <Eyebrow>{t("demo.eyebrow")}</Eyebrow>
            <h1 className="font-serif text-[length:var(--text-page)] leading-[1.1] text-foreground">
              {t("demo.title", { name })}
            </h1>
            <p className="max-w-xl text-[15px] leading-relaxed text-muted-foreground first-letter:uppercase">
              {t(`descriptions.${template}`)}
            </p>
            <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">{t("demo.note")}</p>
            <div>
              <Link
                href={{ pathname: "/invitations/new", query: { template } }}
                className={buttonVariants({ size: "lg" })}
              >
                {t("demo.use")}
              </Link>
            </div>
            <div className="mt-10">
              <h2 className="mb-6 text-[15px] font-medium text-foreground">{t("demo.others")}</h2>
              <TemplateCards names={names} current={template} />
            </div>
          </div>

          <div className="lg:sticky lg:top-[100px] lg:self-start">
            <div className="mx-auto h-[760px] max-h-[85svh] w-full max-w-[400px] overflow-y-auto rounded-[40px] border-[10px] border-foreground/90 bg-background shadow-xl">
              <InvitationPage
                view={view}
                messages={messages}
                isPast={false}
                screenHeight="min(740px, 85svh - 20px)"
                embedded
                rsvp={<RsvpForm slug={null} view={view} messages={messages} theme={THEMES[template]} />}
                footer={null}
              />
            </div>
          </div>
        </div>
      </Container>
    </div>
  );
}
