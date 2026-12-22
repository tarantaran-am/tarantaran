import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { INVITATION_TEMPLATES, type InvitationTemplateName } from "@/features/invitations/content";
import { TemplateDemoScreen } from "@/features/invitations/TemplateDemoScreen";
import { localizedAlternates, localizedOpenGraph } from "@/shared/config/seo";

// One page per template, filled in with a made-up wedding: indexed, so "a pomegranate wedding
// invitation" or "a minimal invitation" finds the template, and linked from the builder's gallery.
export function generateStaticParams() {
  return INVITATION_TEMPLATES.map((template) => ({ template }));
}

export const dynamicParams = false;

function isTemplate(value: string): value is InvitationTemplateName {
  return (INVITATION_TEMPLATES as readonly string[]).includes(value);
}

export async function generateMetadata(
  props: PageProps<"/[locale]/invitations/templates/[template]">,
): Promise<Metadata> {
  const { template } = await props.params;
  if (!isTemplate(template)) return {};
  const [t, tNames] = await Promise.all([
    getTranslations("InvitationsLanding"),
    getTranslations("Invitations.templates"),
  ]);
  const path = `/invitations/templates/${template}`;
  const name = tNames(template);
  const title = t("demo.metaTitle", { name });
  const description = t("demo.metaDescription", { name, description: t(`descriptions.${template}`) });
  return {
    title,
    description,
    ...(await localizedAlternates(path)),
    openGraph: await localizedOpenGraph(path, { title, description }),
  };
}

export default async function TemplatePage(props: PageProps<"/[locale]/invitations/templates/[template]">) {
  const { template } = await props.params;
  if (!isTemplate(template)) notFound();
  return <TemplateDemoScreen template={template} />;
}
