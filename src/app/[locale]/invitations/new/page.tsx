import { getLocale, getTranslations } from "next-intl/server";
import { getAccount } from "@/features/auth/dal";
import { BuilderScreen } from "@/features/invitations/BuilderScreen";
import {
  EMPTY_DRAFT,
  INVITATION_TEMPLATES,
  type InvitationLanguage,
  type InvitationTemplateName,
} from "@/features/invitations/content";
import { InvitationsLanding } from "@/features/invitations/InvitationsLanding";
import { staticPageMetadata } from "@/shared/config/seo";

// Unlike a couple's own invitations, the builder is public and indexed: header and footer link to it.
export const generateMetadata = staticPageMetadata("Invitations", "/invitations/new", {
  title: "newMetaTitle",
  description: "newMetaDescription",
});

function isTemplate(value: unknown): value is InvitationTemplateName {
  return typeof value === "string" && (INVITATION_TEMPLATES as readonly string[]).includes(value);
}

// Open to guests too: the draft stays in the browser, and signing in is asked only to publish.
// The invitation starts in the language the couple uses the site in, and on the template a template
// page sent them from (?template=garden).
export default async function NewInvitationPage(props: PageProps<"/[locale]/invitations/new">) {
  const [locale, account, searchParams, t] = await Promise.all([
    getLocale(),
    getAccount(),
    props.searchParams,
    getTranslations("InvitationsLanding"),
  ]);
  const requested = isTemplate(searchParams.template) ? searchParams.template : undefined;
  return (
    <>
      <BuilderScreen
        initial={{
          ...EMPTY_DRAFT,
          template: requested ?? EMPTY_DRAFT.template,
          language: locale as InvitationLanguage,
        }}
        requestedTemplate={requested}
        signedIn={Boolean(account)}
        subtitle={t("subtitle")}
      />
      <InvitationsLanding />
    </>
  );
}
