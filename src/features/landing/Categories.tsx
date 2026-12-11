import { getTranslations } from "next-intl/server";
import { ArrowRight } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { CategoryCard } from "@/features/landing/CategoryCard";
import { getVendorCountByCategory } from "@/shared/lib/queries";
import { getCategories } from "@/shared/lib/categories";
import { Container } from "@/shared/components/container";
import { SectionTitle } from "@/shared/components/SectionTitle";

// The grid repeats a cycle of 7 cards over 3 rows: a row of three, then two tall cards with two short
// ones between them. Starting with the row lets 17 categories end on one (3 + 4 + 3 + 4 + 3), so rows
// and tall blocks alternate. A tall block with fewer than 4 cards would leave a hole, so its cards go
// in a plain row instead.
function bentoClassName(index: number, total: number): string {
  const blockStart = index - (index % 7) + 3;
  if (index < blockStart || total - blockStart < 4) return "";
  switch (index % 7) {
    case 3:
      return "sm:col-start-1 sm:row-span-2";
    case 4:
      return "sm:col-start-2";
    case 5:
      return "sm:col-start-2";
    case 6:
      return "sm:col-start-3 sm:row-span-2";
    default:
      return "";
  }
}

export async function Categories() {
  const [t, categories, counts] = await Promise.all([
    getTranslations("Categories"),
    getCategories(),
    getVendorCountByCategory(),
  ]);

  return (
    <section className="py-24 md:py-32">
      <Container>
        <SectionTitle className="mb-14 max-w-lg" eyebrow={t("eyebrow")} title={t("title")} />

        <div className="grid grid-cols-2 gap-3 sm:grid-flow-row-dense sm:auto-rows-[220px] sm:grid-cols-3 lg:auto-rows-[260px]">
          {categories.map((cat, i) => (
            <CategoryCard
              key={cat.slug}
              slug={cat.slug}
              name={cat.namePlural}
              count={t("vendorCount", { count: counts[cat.slug] ?? 0 })}
              photo={cat.cover}
              className={`sm:aspect-auto sm:h-full ${
                // On phones the grid has 2 columns: an odd last card takes the full row.
                categories.length % 2 === 1 && i === categories.length - 1
                  ? "col-span-2 aspect-video sm:col-span-1"
                  : "aspect-golden-portrait"
              } ${bentoClassName(i, categories.length)}`}
            />
          ))}
        </div>

        <div className="mt-9 flex items-center gap-4">
          <div className="h-px flex-1 bg-border" />
          <Link href="/for-vendors" className="group flex items-center gap-2 text-sm text-foreground">
            <span>{t("vendorCta")}</span>
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </Link>
        </div>
      </Container>
    </section>
  );
}
