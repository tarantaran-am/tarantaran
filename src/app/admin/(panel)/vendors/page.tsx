import type { Metadata } from "next";
import { VendorListScreen } from "@/features/admin/vendors/VendorListScreen";
import type { VendorOutreachFilter, VendorStatusFilter } from "@/features/admin/vendors/queries";
import { OUTREACH_STATUSES } from "@/features/admin/vendors/outreach";
import { parseVendorSort } from "@/features/admin/vendors/sort";

export const metadata: Metadata = { title: "Подрядчики" };

const STATUSES: VendorStatusFilter[] = ["all", "published", "hidden"];
const OUTREACH: VendorOutreachFilter[] = ["all", ...OUTREACH_STATUSES];

export default async function AdminVendorsPage(props: PageProps<"/admin/vendors">) {
  const params = await props.searchParams;
  const text = (value: string | string[] | undefined) => (typeof value === "string" ? value.trim() : "");
  const status = STATUSES.find((value) => value === params.status) ?? "all";
  const outreach = OUTREACH.find((value) => value === params.outreach) ?? "all";

  return (
    <VendorListScreen
      filters={{ query: text(params.q), category: text(params.category), status, outreach }}
      sort={parseVendorSort(params.sort, params.dir)}
    />
  );
}
