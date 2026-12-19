import "server-only";
import { getTranslations } from "next-intl/server";
import samplePhoto from "@/assets/backgrounds/inspiration.jpg";
import { startsAt, type InvitationLanguage, type InvitationTemplateName } from "./content";
import type { InvitationView } from "./view";

// A made-up wedding for the template pages: what a filled-in invitation looks like, in the page's language.
// The date stays fixed and in the future, so the countdown runs and the page can be cached.
const SAMPLE_DATE = { date: "2027-06-12", time: "16:00" };

export async function sampleView(
  template: InvitationTemplateName,
  language: InvitationLanguage,
): Promise<InvitationView> {
  const [t, tPlaceholders] = await Promise.all([
    getTranslations({ locale: language, namespace: "InvitationsLanding.sample" }),
    getTranslations({ locale: language, namespace: "Invitations.placeholders" }),
  ]);
  return {
    template,
    language,
    partnerOne: tPlaceholders("partnerOne"),
    partnerTwo: tPlaceholders("partnerTwo"),
    startsAt: startsAt(SAMPLE_DATE).toISOString(),
    venueName: t("venueName"),
    venueAddress: t("venueAddress"),
    // A real share link would open the maps app; the sample has none, so the button stays hidden.
    mapUrl: undefined,
    schedule: [
      { time: "14:00", title: t("ceremony") },
      { time: "17:00", title: t("banquet") },
      { time: "22:00", title: t("cake") },
    ],
    dressCode: t("dressCode"),
    message: t("message"),
    photoUrl: samplePhoto.src,
  };
}
