import type { Metadata } from "next";
import { VendorListScreen } from "@/features/admin/vendors/VendorListScreen";
import type {
  VendorRemovalFilter,
  VendorReplyFilter,
  VendorStatusFilter,
  VendorVerificationFilter,
} from "@/features/admin/vendors/queries";
import { parseVendorSort } from "@/features/admin/vendors/sort";

export const metadata: Metadata = { title: "Подрядчики" };

const STATUSES: VendorStatusFilter[] = ["all", "published", "hidden"];
const REMOVALS: VendorRemovalFilter[] = ["all", "requested", "not_requested"];
const VERIFICATIONS: VendorVerificationFilter[] = ["all", "verified", "unverified"];
const REPLIES: VendorReplyFilter[] = ["all", "waiting", "not_waiting"];

export default async function AdminVendorsPage(props: PageProps<"/admin/vendors">) {
  const params = await props.searchParams;
  const text = (value: string | string[] | undefined) => (typeof value === "string" ? value.trim() : "");
  const status = STATUSES.find((value) => value === params.status) ?? "all";
  const verification = VERIFICATIONS.find((value) => value === params.verified) ?? "all";
  const removal = REMOVALS.find((value) => value === params.removal) ?? "all";
  const reply = REPLIES.find((value) => value === params.reply) ?? "all";

  return (
    <VendorListScreen
      filters={{ query: text(params.q), category: text(params.category), status, verification, removal, reply }}
      sort={parseVendorSort(params.sort, params.dir)}
    />
  );
}
