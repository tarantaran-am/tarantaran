import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/features/admin/auth/dal";
import { AdminPageHeader } from "@/features/admin/AdminPageHeader";
import { VendorForm } from "./VendorForm";
import { DeleteVendorButton } from "./DeleteVendorButton";
import { PhotoManager } from "@/features/admin/photos/PhotoManager";
import { ClaimLink } from "./ClaimLink";
import { ReleaseVendorButton } from "./ReleaseVendorButton";
import { RemoveOnRequestButton, RestoreVendorButton } from "./RemovalButtons";
import { getVendorFormValues, getVendorOptions, getVendorOwner, getVendorPhotos } from "./queries";

export async function VendorEditScreen({ vendorId }: { vendorId: string }) {
  await requireAdmin();
  const [vendor, options, photos, ownership] = await Promise.all([
    getVendorFormValues(vendorId),
    getVendorOptions(),
    getVendorPhotos(vendorId),
    getVendorOwner(vendorId),
  ]);
  if (!vendor || !ownership) notFound();

  const { values } = vendor;
  const publicUrl = `/ru/catalog/${values.category}/${values.slug}`;
  const removed = ownership.removalRequested;

  return (
    <>
      <Link href="/admin/vendors" className="mb-4 inline-block text-sm text-muted-foreground hover:text-foreground">
        ← Все подрядчики
      </Link>
      <AdminPageHeader
        title={values.nameRu}
        description={
          removed
            ? "Удалён по просьбе подрядчика: на сайте его нет."
            : values.isPublished
              ? "Показывается на сайте."
              : "Скрыт: на сайте его не видно."
        }
        actions={
          values.isPublished &&
          !removed && (
            <a
              href={publicUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-foreground underline underline-offset-4"
            >
              Открыть на сайте ↗
            </a>
          )
        }
      />
      {removed && <RemovedBlock vendorId={vendorId} hasOwner={Boolean(ownership.owner)} />}
      <OwnerBlock vendorId={vendorId} ownership={ownership} />
      <PhotoManager vendorId={vendorId} photos={photos} />
      <VendorForm vendorId={vendorId} initialValues={values} options={options} />
      <div className="mt-12 flex flex-wrap gap-3 border-t pt-6">
        {!removed && <RemoveOnRequestButton vendorId={vendorId} name={values.nameRu} />}
        <DeleteVendorButton vendorId={vendorId} name={values.nameRu} />
      </div>
    </>
  );
}

function RemovedBlock({ vendorId, hasOwner }: { vendorId: string; hasOwner: boolean }) {
  return (
    <section className="mb-6 flex flex-col gap-3 rounded-[20px] bg-destructive/10 p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 text-sm">
        <p className="font-medium text-foreground">Просил удалить</p>
        <p className="mt-1 text-muted-foreground">
          Скрыт с сайта, фото удалены, личной ссылки нет.
          {hasOwner && " Владелец видит в кабинете, что страница снята по его просьбе, и не может её править."}
        </p>
      </div>
      <RestoreVendorButton vendorId={vendorId} />
    </section>
  );
}

function OwnerBlock({
  vendorId,
  ownership: { owner, claimToken },
}: {
  vendorId: string;
  ownership: NonNullable<Awaited<ReturnType<typeof getVendorOwner>>>;
}) {
  return (
    <section className="mb-10 flex flex-col gap-3 rounded-[20px] border border-border p-5 sm:flex-row sm:items-center sm:justify-between">
      {owner ? (
        <>
          <div className="min-w-0 text-sm">
            <p className="font-medium text-foreground">
              Владелец: {owner.account.name ? `${owner.account.name}, ` : ""}
              {owner.account.email}
            </p>
            <p className="mt-1 text-muted-foreground">
              Правит карточку в кабинете, изменения приходят в «Анкеты».
              {owner.status === "pending" && (
                <>
                  {" "}
                  <Link href={`/admin/applications/${owner.id}`} className="text-foreground underline">
                    Есть изменения на проверке
                  </Link>
                </>
              )}
            </p>
          </div>
          <ReleaseVendorButton vendorId={vendorId} email={owner.account.email} />
        </>
      ) : (
        <>
          <div className="min-w-0 text-sm">
            <p className="font-medium text-foreground">Владельца нет</p>
            <p className="mt-1 text-muted-foreground">
              {claimToken
                ? "Отправьте подрядчику ссылку: он войдёт через Google, и карточка станет его."
                : "Ссылки нет."}
            </p>
          </div>
          {claimToken && <ClaimLink token={claimToken} withMessage />}
        </>
      )}
    </section>
  );
}

export async function VendorCreateScreen() {
  await requireAdmin();
  const options = await getVendorOptions();

  return (
    <>
      <Link href="/admin/vendors" className="mb-4 inline-block text-sm text-muted-foreground hover:text-foreground">
        ← Все подрядчики
      </Link>
      <AdminPageHeader
        title="Новый подрядчик"
        description="После создания можно будет добавить фото. Пока не отмечено «Показывать на сайте», подрядчик скрыт."
      />
      <VendorForm vendorId={null} options={options} />
    </>
  );
}
