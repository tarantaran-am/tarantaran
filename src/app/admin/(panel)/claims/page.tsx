import type { Metadata } from "next";
import { ClaimRequestListScreen } from "@/features/admin/claims/ClaimRequestListScreen";
import { parseClaimStatus } from "@/features/admin/claims/status";

export const metadata: Metadata = { title: "Доступ к страницам" };

export default async function AdminClaimsPage(props: PageProps<"/admin/claims">) {
  const params = await props.searchParams;
  const page = Math.max(1, Math.floor(Number(params.page)) || 1);
  return <ClaimRequestListScreen filters={{ status: parseClaimStatus(params.status), page }} />;
}
