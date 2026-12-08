import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { InvitationPage } from "@/features/invitations/InvitationPage";
import { OfflineCard } from "@/features/invitations/OfflineCard";
import { RsvpForm } from "@/features/invitations/RsvpForm";
import {
  getPublishedInvitation,
  invitationMessages,
  isAcceptingAnswers,
  isAfterWedding,
} from "@/features/invitations/queries";
import { THEMES } from "@/features/invitations/themes";
import { invitationTranslator } from "@/features/invitations/translator";
import { formatWeddingDate, viewFromInvitation } from "@/features/invitations/view";
import { SITE_URL } from "@/shared/config/seo";
import { BRAND } from "@/shared/config/site";

// Edits, publishing and takedowns revalidate the page; the hour only moves the countdown's
// starting point and the switch to "thank you" after the wedding.
export const revalidate = 3600;

export async function generateMetadata({ params }: PageProps<"/i/[slug]">): Promise<Metadata> {
  const invitation = await getPublishedInvitation((await params).slug);
  if (!invitation) return {};
  const view = viewFromInvitation(invitation);
  const t = invitationTranslator(view.language, await invitationMessages(view.language));
  const title = `${view.partnerOne} ${t("and")} ${view.partnerTwo}`;
  return {
    title,
    description: `${formatWeddingDate(view.startsAt, view.language).date} · ${view.venueName}`,
    openGraph: { title, url: `${SITE_URL}/i/${invitation.slug}`, type: "website", siteName: BRAND },
    // Added to the home screen, it opens this invitation under the couple's names (see manifest/route.ts).
    manifest: `/i/${invitation.slug}/manifest`,
    appleWebApp: { capable: true, title },
  };
}

export default async function InvitationRoute({ params }: PageProps<"/i/[slug]">) {
  const invitation = await getPublishedInvitation((await params).slug);
  if (!invitation?.slug) notFound();

  const view = viewFromInvitation(invitation);
  const messages = await invitationMessages(view.language);
  const t = invitationTranslator(view.language, messages);
  const tOffline = await getTranslations({ locale: view.language, namespace: "Offline" });
  const isPast = isAfterWedding(invitation);
  const theme = THEMES[view.template];

  return (
    <InvitationPage
      view={view}
      messages={messages}
      isPast={isPast}
      rsvp={
        <RsvpForm
          slug={invitation.slug}
          view={view}
          messages={messages}
          theme={theme}
          closed={!isAcceptingAnswers(invitation)}
        />
      }
      footer={
        <>
          <OfflineCard
            buttonClassName={theme.button}
            labels={{
              saving: tOffline("invitationSaving"),
              saved: tOffline("invitationSaved"),
              addToHomeScreen: tOffline("addToHomeScreen"),
              iosHint: tOffline("iosInstallHint"),
            }}
          />
          <a href={SITE_URL} className="underline-offset-4 hover:underline">
            {t("madeWith")}
          </a>
        </>
      }
    />
  );
}
