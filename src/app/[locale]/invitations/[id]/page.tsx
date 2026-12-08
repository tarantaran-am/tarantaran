import { notFound } from "next/navigation";
import { requireAccount } from "@/features/auth/dal";
import { BuilderScreen } from "@/features/invitations/BuilderScreen";
import { draftFromInvitation } from "@/features/invitations/content";
import { getOwnInvitation } from "@/features/invitations/queries";

export { generateMetadata } from "@/features/invitations/metadata";

export default async function EditInvitationPage(props: PageProps<"/[locale]/invitations/[id]">) {
  const [account, { id }] = await Promise.all([requireAccount(), props.params]);
  const invitation = await getOwnInvitation(id, account.id);
  if (!invitation) notFound();

  return (
    <BuilderScreen
      signedIn
      photoUrl={invitation.photoUrl ?? undefined}
      saved={{
        id: invitation.id,
        slug: invitation.slug,
        isPublished: invitation.isPublished,
        isBlocked: invitation.isBlocked,
      }}
      initial={draftFromInvitation(invitation)}
    />
  );
}
