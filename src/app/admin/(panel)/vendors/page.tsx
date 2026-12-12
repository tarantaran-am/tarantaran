import type { Metadata } from "next";
import { VendorListScreen } from "@/features/admin/vendors/VendorListScreen";
import type {
  VendorMessagedFilter,
  VendorStatusFilter,
  VendorVerificationFilter,
} from "@/features/admin/vendors/queries";
import { parseVendorSort } from "@/features/admin/vendors/sort";

export const metadata: Metadata = { title: "Подрядчики" };

const STATUSES: VendorStatusFilter[] = ["all", "published", "hidden", "removal"];
const VERIFICATIONS: VendorVerificationFilter[] = ["all", "verified", "unverified"];
const MESSAGED: VendorMessagedFilter[] = ["all", "yes", "no"];

export default async function AdminVendorsPage(props: PageProps<"/admin/vendors">) {
  const params = await props.searchParams;
  const text = (value: string | string[] | undefined) => (typeof value === "string" ? value.trim() : "");
  const status = STATUSES.find((value) => value === params.status) ?? "all";
  const verification = VERIFICATIONS.find((value) => value === params.verified) ?? "all";
  const messaged = MESSAGED.find((value) => value === params.messaged) ?? "all";

  return (
    <VendorListScreen
      filters={{ query: text(params.q), category: text(params.category), status, verification, messaged }}
      sort={parseVendorSort(params.sort, params.dir)}
    />
  );
}
