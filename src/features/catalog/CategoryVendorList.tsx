import { useTranslations } from "next-intl";
import { VendorCard } from "@/shared/components/VendorCard";
import { FavoriteButton } from "@/features/favorites/FavoriteButton";
import { MarzFilter } from "@/features/catalog/MarzFilter";
import { VerifiedFilter } from "@/features/catalog/VerifiedFilter";
import type { Vendor } from "@/shared/model/types";

export function CategoryVendorList({
  vendors,
  marz,
  verified,
}: {
  vendors: Vendor[];
  marz: string;
  verified: boolean;
}) {
  const t = useTranslations("CategoryVendorList");

  return (
    <div>
      <div className="mb-9 flex flex-wrap items-center gap-3">
        <MarzFilter marz={marz} />
        <VerifiedFilter verified={verified} />
      </div>

      {vendors.length === 0 ? (
        <p className="py-16 text-center text-sm text-muted-foreground">{t("empty")}</p>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {vendors.map((vendor, i) => (
            <VendorCard
              key={vendor.id}
              vendor={vendor}
              priority={i < 3}
              action={<FavoriteButton vendorId={vendor.id} />}
            />
          ))}
        </div>
      )}
    </div>
  );
}
