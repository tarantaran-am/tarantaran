import Link from "next/link";
import { cn } from "cn";
import type { OutreachStatus } from "@/generated/prisma/enums";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/features/admin/auth/dal";
import { AdminPageHeader } from "@/features/admin/AdminPageHeader";
import { VendorForm } from "./VendorForm";
import { PhotoManager } from "@/features/admin/photos/PhotoManager";
import { ClaimLink } from "./ClaimLink";
import { ReleaseVendorButton } from "./ReleaseVendorButton";
import { OutreachSelect } from "./OutreachSelect";
import { DeleteVendorButton } from "./DeleteVendorButton";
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
  const declined = ownership.outreachStatus === "declined";

  return (
    <>
      <Link href="/admin/vendors" className="mb-4 inline-block text-sm text-muted-foreground hover:text-foreground">
        ← Все подрядчики
      </Link>
      <AdminPageHeader
        title={values.nameRu}
        description={
          declined
            ? "Не согласен: на сайте его нет."
            : values.isPublished
              ? "Показывается на сайте."
              : "Скрыт: на сайте его не видно."
        }
        actions={
          values.isPublished &&
          !declined && (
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
      <OutreachBlock
        vendorId={vendorId}
        name={values.nameRu}
        status={ownership.outreachStatus}
        hasOwner={Boolean(ownership.owner)}
      />
      <OwnerBlock vendorId={vendorId} ownership={ownership} />
      <PhotoManager vendorId={vendorId} photos={photos} />
      <VendorForm vendorId={vendorId} initialValues={values} options={options} />
      <section className="mt-12 flex flex-col gap-3 rounded-[20px] border border-destructive/30 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 text-sm">
          <p className="font-medium text-foreground">Удаление</p>
          <p className="mt-1 text-muted-foreground">
            Для неактуальной или ошибочной карточки: она удалится из базы вместе с фото, заявками, статистикой и
            избранным{ownership.owner ? ", а владелец останется без карточки" : ""}. Если подрядчик просто не хочет быть
            на сайте, ставьте «Не согласен»: карточка останется в админке, и его не добавят снова.
          </p>
        </div>
        <DeleteVendorButton
          vendorId={vendorId}
          name={values.nameRu}
          ownerEmail={ownership.owner?.account.email ?? null}
        />
      </section>
    </>
  );
}

function OutreachBlock({
  vendorId,
  name,
  status,
  hasOwner,
}: {
  vendorId: string;
  name: string;
  status: OutreachStatus;
  hasOwner: boolean;
}) {
  const declined = status === "declined";
  return (
    <section
      className={cn(
        "mb-6 flex flex-col gap-3 rounded-[20px] p-5 sm:flex-row sm:items-center sm:justify-between",
        declined ? "bg-destructive/10" : "border border-border",
      )}
    >
      <div className="min-w-0 text-sm">
        <p className="font-medium text-foreground">Статус</p>
        <p className="mt-1 text-muted-foreground">
          {declined
            ? `Скрыт с сайта, фото удалены, личной ссылки нет.${hasOwner ? " Владелец видит в кабинете, что страница снята, и не может её править." : ""}`
            : "Галочка на сайте только у «Подтверждён». «Не согласен» снимает карточку с сайта и удаляет фото."}
        </p>
      </div>
      <OutreachSelect vendorId={vendorId} name={name} status={status} />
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
