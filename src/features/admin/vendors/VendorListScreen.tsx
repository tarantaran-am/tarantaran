import Link from "next/link";
import { cn } from "cn";
import { buttonVariants } from "@/shared/components/ui/button";
import { FormSelect } from "@/shared/components/FormSelect";
import { requireAdmin } from "@/features/admin/auth/dal";
import { AdminPageHeader } from "@/features/admin/AdminPageHeader";
import { adminControlClass } from "@/features/admin/styles";
import { ClaimLink } from "./ClaimLink";
import { MessagedCheckbox } from "./MessagedCheckbox";
import {
  getVendorOptions,
  listVendors,
  type VendorListFilters,
  type VendorStatusFilter,
  type VendorVerificationFilter,
} from "./queries";

const STATUS_OPTIONS: { value: VendorStatusFilter; label: string }[] = [
  { value: "all", label: "Все" },
  { value: "published", label: "Опубликованные" },
  { value: "hidden", label: "Скрытые" },
];

const VERIFICATION_OPTIONS: { value: VendorVerificationFilter; label: string }[] = [
  { value: "all", label: "Любая проверка" },
  { value: "verified", label: "Подтверждённые" },
  { value: "unverified", label: "Не подтверждённые" },
  { value: "notMessaged", label: "Не подтверждённые, не писал" },
  { value: "messaged", label: "Не подтверждённые, написал" },
];

export async function VendorListScreen({ filters }: { filters: VendorListFilters }) {
  await requireAdmin();
  const [vendors, options] = await Promise.all([listVendors(filters), getVendorOptions()]);
  const categoryLabel = new Map(options.categories.map(({ value, label }) => [value, label]));
  const filtered = Boolean(
    filters.query || filters.category || filters.status !== "all" || filters.verification !== "all",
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

      {/* A plain GET form: filters live in the URL, no client code needed. */}
      <form className="mb-6 flex flex-wrap gap-3">
        <input
          type="search"
          name="q"
          defaultValue={filters.query}
          placeholder="Название или адрес страницы"
          className={cn(adminControlClass, "min-w-56 flex-1")}
        />
        <FormSelect
          name="category"
          aria-label="Категория"
          defaultValue={filters.category}
          options={[{ value: "", label: "Все категории" }, ...options.categories]}
          className="w-auto"
        />
        <FormSelect
          name="status"
          aria-label="Публикация"
          defaultValue={filters.status}
          options={STATUS_OPTIONS}
          className="w-auto"
        />
        <FormSelect
          name="verified"
          aria-label="Проверка"
          defaultValue={filters.verification}
          options={VERIFICATION_OPTIONS}
          className="w-auto"
        />
        <button type="submit" className={buttonVariants({ variant: "outline" })}>
          Показать
        </button>
        {filtered && (
          <Link href="/admin/vendors" className={buttonVariants({ variant: "ghost" })}>
            Сбросить
          </Link>
        )}
      </form>

      {vendors.length === 0 ? (
        <p className="py-16 text-center text-sm text-muted-foreground">Никого не нашлось.</p>
      ) : (
        <div className="overflow-x-auto rounded-[20px] border border-border">
          <table className="w-full text-sm">
            <thead className="text-left text-[10px] tracking-[0.18em] text-muted-foreground uppercase">
              <tr className="border-b border-border">
                <th className="px-5 py-3 font-normal">Подрядчик</th>
                <th className="px-5 py-3 font-normal">Категория</th>
                <th className="px-5 py-3 text-right font-normal">Фото</th>
                <th className="px-5 py-3 text-right font-normal">Заявки</th>
                <th className="px-5 py-3 font-normal">Статус</th>
                <th className="px-5 py-3 font-normal">Сообщение</th>
                <th className="px-5 py-3 font-normal">Владелец</th>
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
                  <td className="px-5 py-3 text-muted-foreground">
                    {[vendor.category, ...vendor.extraCategories].map((c) => categoryLabel.get(c)).join(", ")}
                  </td>
                  <td className="px-5 py-3 text-right tabular-nums">{vendor._count.photos}</td>
                  <td className="px-5 py-3 text-right tabular-nums">{vendor._count.leads}</td>
                  <td className="px-5 py-3">
                    <div className="flex gap-1.5">
                      <StatusBadge published={vendor.isPublished} />
                      {vendor.isVerified && (
                        <span className="inline-flex rounded-full bg-primary/10 px-2.5 py-0.5 text-xs whitespace-nowrap text-primary">
                          Подтверждён
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-5 py-3">
                    {!vendor.isVerified && <MessagedCheckbox vendorId={vendor.id} messagedAt={vendor.messagedAt} />}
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
      )}
    </>
  );
}

function StatusBadge({ published }: { published: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2.5 py-0.5 text-xs whitespace-nowrap",
        published ? "bg-emerald-500/10 text-emerald-700" : "bg-muted text-muted-foreground",
      )}
    >
      {published ? "На сайте" : "Скрыт"}
    </span>
  );
}
