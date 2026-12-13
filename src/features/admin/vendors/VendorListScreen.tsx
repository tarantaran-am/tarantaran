import Link from "next/link";
import type { Route } from "next";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { cn } from "cn";
import { buttonVariants } from "@/shared/components/ui/button";
import { requireAdmin } from "@/features/admin/auth/dal";
import { AdminPageHeader } from "@/features/admin/AdminPageHeader";
import { AdminFilters } from "@/features/admin/AdminFilters";
import { ClaimLink } from "./ClaimLink";
import { VendorTickBox } from "./VendorTickBox";
import {
  getVendorOptions,
  listVendors,
  type VendorListFilters,
  type VendorRemovalFilter,
  type VendorStatusFilter,
  type VendorVerificationFilter,
} from "./queries";
import { nextVendorSort, sortVendors, type VendorSort, type VendorSortColumn } from "./sort";

const STATUS_OPTIONS: { value: VendorStatusFilter; label: string }[] = [
  { value: "all", label: "Все" },
  { value: "published", label: "Опубликованные" },
  { value: "hidden", label: "Скрытые" },
];

const VERIFICATION_OPTIONS: { value: VendorVerificationFilter; label: string }[] = [
  { value: "all", label: "Любая проверка" },
  { value: "verified", label: "Подтверждённые" },
  { value: "unverified", label: "Не подтверждённые" },
];

const REMOVAL_OPTIONS: { value: VendorRemovalFilter; label: string }[] = [
  { value: "hide", label: "Без просивших удалить" },
  { value: "only", label: "Просили удалить" },
  { value: "all", label: "Все, вместе с удалёнными" },
];

export async function VendorListScreen({ filters, sort }: { filters: VendorListFilters; sort: VendorSort }) {
  await requireAdmin();
  const [found, options] = await Promise.all([listVendors(filters), getVendorOptions()]);
  const categoryLabel = new Map(options.categories.map(({ value, label }) => [value, label]));
  const categoryText = (vendor: (typeof found)[number]) =>
    [vendor.category, ...vendor.extraCategories].map((c) => categoryLabel.get(c)).join(", ");
  const vendors = sortVendors(found, sort, categoryText);
  const filtered = Boolean(
    filters.query ||
    filters.category ||
    filters.status !== "all" ||
    filters.verification !== "all" ||
    filters.removal !== "hide",
  );

  return (
    <>
      <AdminPageHeader
        title="Подрядчики"
        description={`Всего: ${vendors.length}${filtered ? " по фильтру" : ""}.`}
        actions={
          <Link href="/admin/vendors/new" className={buttonVariants()}>
            Добавить подрядчика
          </Link>
        }
      />

      <AdminFilters
        fields={[
          { kind: "search", name: "q", placeholder: "Название или адрес страницы", value: filters.query },
          {
            kind: "select",
            name: "category",
            label: "Категория",
            options: [{ value: "", label: "Все категории" }, ...options.categories],
            value: filters.category,
          },
          { kind: "select", name: "status", label: "Публикация", options: STATUS_OPTIONS, value: filters.status },
          {
            kind: "select",
            name: "verified",
            label: "Проверка",
            options: VERIFICATION_OPTIONS,
            value: filters.verification,
          },
          {
            kind: "select",
            name: "removal",
            label: "Удаление",
            options: REMOVAL_OPTIONS,
            value: filters.removal,
          },
        ]}
      >
        {/* Keep the sort when a filter changes: the filters rebuild the URL from this form. */}
        {sort && (
          <>
            <input type="hidden" name="sort" value={sort.column} />
            <input type="hidden" name="dir" value={sort.direction} />
          </>
        )}
        {(filtered || sort) && (
          <Link href="/admin/vendors" className={buttonVariants({ variant: "ghost" })}>
            Сбросить
          </Link>
        )}
      </AdminFilters>

      {vendors.length === 0 ? (
        <p className="py-16 text-center text-sm text-muted-foreground">Никого не нашлось.</p>
      ) : (
        <div className="overflow-x-auto rounded-[20px] border border-border">
          <table className="w-full text-sm">
            <thead className="text-left text-[10px] tracking-[0.18em] text-muted-foreground uppercase">
              <tr className="border-b border-border">
                <SortHeader column="name" label="Подрядчик" filters={filters} sort={sort} />
                <SortHeader column="category" label="Категория" filters={filters} sort={sort} />
                <SortHeader column="photos" label="Фото" filters={filters} sort={sort} alignRight />
                <SortHeader column="shown" label="На сайте" filters={filters} sort={sort} />
                <SortHeader column="verified" label="Подтверждён" filters={filters} sort={sort} />
                <SortHeader column="owner" label="Владелец" filters={filters} sort={sort} />
                <SortHeader column="removal" label="Удаление" filters={filters} sort={sort} />
              </tr>
            </thead>
            <tbody>
              {vendors.map((vendor) => (
                <tr key={vendor.id} className="border-b border-border last:border-0 hover:bg-muted/40">
                  <td className="px-5 py-3">
                    <Link href={`/admin/vendors/${vendor.id}`} className="font-medium text-foreground hover:underline">
                      {vendor.nameRu}
                    </Link>
                    <div className="text-xs text-muted-foreground">{vendor.slug}</div>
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
                    <VendorTickBox
                      vendorId={vendor.id}
                      kind="verified"
                      checked={vendor.isVerified}
                      label={`Профиль ${vendor.nameRu} подтверждён`}
                    />
                  </td>
                  <td className="px-5 py-3">
                    {vendor.application ? (
                      <span className="text-xs text-muted-foreground">{vendor.application.account.email}</span>
                    ) : vendor.claimToken ? (
                      <ClaimLink token={vendor.claimToken} />
                    ) : null}
                  </td>
                  <td className="px-5 py-3 text-xs whitespace-nowrap text-destructive">
                    {vendor.removalRequested && "Просил удалить"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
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
  if (filters.verification !== "all") params.set("verified", filters.verification);
  if (filters.removal !== "hide") params.set("removal", filters.removal);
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
