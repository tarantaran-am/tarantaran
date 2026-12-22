import Link from "next/link";
import type { Route } from "next";
import type { ReactNode } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { cn } from "cn";
import { buttonVariants } from "@/shared/components/ui/button";
import { requireAdmin } from "@/features/admin/auth/dal";
import { AdminPageHeader } from "@/features/admin/AdminPageHeader";
import { AdminFilterControl, AdminFilterForm } from "@/features/admin/AdminFilters";
import { ClaimLink } from "./ClaimLink";
import { VendorTickBox } from "./VendorTickBox";
import { HideUnconfirmedToggle } from "./HideUnconfirmedToggle";
import { getSiteSettings } from "@/shared/lib/site-settings";
import { OutreachSelect } from "./OutreachSelect";
import { VendorDateInput } from "./VendorDateInput";
import {
  countUnconfirmed,
  getVendorOptions,
  listVendors,
  type VendorListFilters,
  type VendorOutreachFilter,
  type VendorStatusFilter,
} from "./queries";
import { instagramHandle, socialUrl } from "@/shared/config/social";
import { OUTREACH_LABELS, OUTREACH_STATUSES } from "./outreach";
import { nextVendorSort, sortVendors, type VendorSort, type VendorSortColumn } from "./sort";

const STATUS_OPTIONS: { value: VendorStatusFilter; label: string }[] = [
  { value: "all", label: "Все" },
  { value: "published", label: "На сайте" },
  { value: "hidden", label: "Скрытые" },
];

const OUTREACH_OPTIONS: { value: VendorOutreachFilter; label: string }[] = [
  { value: "all", label: "Все статусы" },
  ...OUTREACH_STATUSES.map((value) => ({ value, label: OUTREACH_LABELS[value] })),
];

export async function VendorListScreen({ filters, sort }: { filters: VendorListFilters; sort: VendorSort }) {
  await requireAdmin();
  const [found, options, settings, counts] = await Promise.all([
    listVendors(filters),
    getVendorOptions(),
    getSiteSettings(),
    countUnconfirmed(),
  ]);
  const categoryLabel = new Map(options.categories.map(({ value, label }) => [value, label]));
  const categoryText = (vendor: (typeof found)[number]) =>
    [vendor.category, ...vendor.extraCategories].map((c) => categoryLabel.get(c)).join(", ");
  const vendors = sortVendors(found, sort, categoryText);
  const filtered = Boolean(filters.query || filters.category || filters.status !== "all" || filters.outreach !== "all");

  return (
    <>
      <AdminPageHeader
        title="Подрядчики"
        description={`Всего: ${vendors.length}${filtered ? " по фильтру" : ""}.`}
        actions={
          <div className="flex flex-wrap items-center gap-4">
            <HideUnconfirmedToggle checked={settings.hideUnconfirmedVendors} counts={counts} />
            <Link href="/admin/vendors/new" className={buttonVariants()}>
              Добавить подрядчика
            </Link>
          </div>
        }
      />

      {/* Each filter sits over its own column; the form wraps the table so they all go into one URL. */}
      <AdminFilterForm>
        {/* Keep the sort when a filter changes: the filters rebuild the URL from this form. */}
        {sort && (
          <>
            <input type="hidden" name="sort" value={sort.column} />
            <input type="hidden" name="dir" value={sort.direction} />
          </>
        )}
        <div className="overflow-x-auto rounded-[20px] border border-border">
          <table className="w-full text-sm">
            <thead className="text-left text-[10px] tracking-[0.18em] text-muted-foreground uppercase">
              <tr className="tracking-normal normal-case">
                <FilterCell>
                  <AdminFilterControl
                    field={{
                      kind: "search",
                      name: "q",
                      placeholder: "Название или Instagram",
                      value: filters.query,
                    }}
                    className="w-full min-w-48"
                  />
                </FilterCell>
                <FilterCell />
                <FilterCell>
                  <AdminFilterControl
                    field={{
                      kind: "select",
                      name: "category",
                      label: "Категория",
                      options: [{ value: "", label: "Все категории" }, ...options.categories],
                      value: filters.category,
                    }}
                  />
                </FilterCell>
                <FilterCell />
                <FilterCell>
                  <AdminFilterControl
                    field={{
                      kind: "select",
                      name: "status",
                      label: "На сайте",
                      options: STATUS_OPTIONS,
                      value: filters.status,
                    }}
                    className="min-w-32"
                  />
                </FilterCell>
                <FilterCell>
                  <AdminFilterControl
                    field={{
                      kind: "select",
                      name: "outreach",
                      label: "Статус",
                      options: OUTREACH_OPTIONS,
                      value: filters.outreach,
                    }}
                  />
                </FilterCell>
                <FilterCell />
                <FilterCell />
                <FilterCell>
                  {(filtered || sort) && (
                    <Link href="/admin/vendors" className={buttonVariants({ variant: "ghost" })}>
                      Сбросить
                    </Link>
                  )}
                </FilterCell>
              </tr>
              <tr className="border-b border-border">
                <SortHeader column="name" label="Подрядчик" filters={filters} sort={sort} />
                <SortHeader column="instagram" label="Instagram" filters={filters} sort={sort} />
                <SortHeader column="category" label="Категория" filters={filters} sort={sort} />
                <SortHeader column="photos" label="Фото" filters={filters} sort={sort} alignRight />
                <SortHeader column="shown" label="На сайте" filters={filters} sort={sort} />
                <SortHeader column="outreach" label="Статус" filters={filters} sort={sort} />
                <SortHeader column="confirmed" label="Подтверждён" filters={filters} sort={sort} />
                <SortHeader column="trial" label="Trial до" filters={filters} sort={sort} />
                <SortHeader column="owner" label="Владелец" filters={filters} sort={sort} />
              </tr>
            </thead>
            <tbody>
              {vendors.length === 0 && (
                <tr>
                  <td colSpan={9} className="py-16 text-center text-sm text-muted-foreground">
                    Никого не нашлось.
                  </td>
                </tr>
              )}
              {vendors.map((vendor) => (
                <tr key={vendor.id} className="border-b border-border last:border-0 hover:bg-muted/40">
                  <td className="px-5 py-3">
                    <Link href={`/admin/vendors/${vendor.id}`} className="font-medium text-foreground hover:underline">
                      {vendor.nameRu}
                    </Link>
                    <div className="text-xs text-muted-foreground">{vendor.slug}</div>
                  </td>
                  <td className="px-5 py-3 whitespace-nowrap">
                    {vendor.instagram && (
                      <a
                        href={socialUrl("instagram", vendor.instagram)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-foreground hover:underline"
                      >
                        @{instagramHandle(vendor.instagram)}
                      </a>
                    )}
                  </td>
                  <td className="px-5 py-3 text-muted-foreground">{categoryText(vendor)}</td>
                  <td className="px-5 py-3 text-right tabular-nums">{vendor._count.photos}</td>
                  <td className="px-5 py-3">
                    <VendorTickBox
                      vendorId={vendor.id}
                      kind="published"
                      checked={vendor.isPublished}
                      label={`Показывать ${vendor.nameRu} на сайте`}
                    />
                  </td>
                  <td className="px-5 py-3">
                    <OutreachSelect vendorId={vendor.id} name={vendor.nameRu} status={vendor.outreachStatus} compact />
                  </td>
                  <td className="px-5 py-3">
                    {/* Only agreed vendors have these dates; a date left from before is still shown, to be cleared. */}
                    {(vendor.outreachStatus === "agreed" || vendor.confirmedAt) && (
                      <VendorDateInput
                        vendorId={vendor.id}
                        field="confirmedAt"
                        name={vendor.nameRu}
                        value={vendor.confirmedAt?.toISOString().slice(0, 10) ?? ""}
                      />
                    )}
                  </td>
                  <td className="px-5 py-3">
                    {(vendor.outreachStatus === "agreed" || vendor.trialUntil) && (
                      <VendorDateInput
                        vendorId={vendor.id}
                        field="trialUntil"
                        name={vendor.nameRu}
                        value={vendor.trialUntil?.toISOString().slice(0, 10) ?? ""}
                      />
                    )}
                  </td>
                  <td className="px-5 py-3">
                    {vendor.application ? (
                      <span className="text-xs text-muted-foreground">{vendor.application.account.email}</span>
                    ) : vendor.claimToken ? (
                      <ClaimLink token={vendor.claimToken} />
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </AdminFilterForm>
    </>
  );
}

function FilterCell({ children }: { children?: ReactNode }) {
  return <td className="px-3 pt-3 pb-1 align-top">{children}</td>;
}

function SortHeader({
  column,
  label,
  filters,
  sort,
  alignRight,
}: {
  column: VendorSortColumn;
  label: string;
  filters: VendorListFilters;
  sort: VendorSort;
  alignRight?: boolean;
}) {
  const active = sort?.column === column ? sort.direction : null;
  const next = nextVendorSort(sort, column);
  const params = new URLSearchParams();
  if (filters.query) params.set("q", filters.query);
  if (filters.category) params.set("category", filters.category);
  if (filters.status !== "all") params.set("status", filters.status);
  if (filters.outreach !== "all") params.set("outreach", filters.outreach);
  params.set("sort", next.column);
  params.set("dir", next.direction);
  const Icon = active === "asc" ? ArrowUp : active === "desc" ? ArrowDown : ArrowUpDown;

  return (
    <th
      className={cn("px-5 py-3 font-normal", alignRight && "text-right")}
      aria-sort={active === "asc" ? "ascending" : active === "desc" ? "descending" : undefined}
    >
      <Link
        href={`/admin/vendors?${params}` as Route}
        scroll={false}
        replace
        className={cn(
          "inline-flex items-center gap-1 uppercase hover:text-foreground",
          active && "text-foreground",
          alignRight && "flex-row-reverse",
        )}
      >
        {label}
        <Icon className={cn("size-3", !active && "opacity-40")} aria-hidden />
      </Link>
    </th>
  );
}
