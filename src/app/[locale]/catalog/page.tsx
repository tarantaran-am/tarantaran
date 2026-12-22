import { getCatalogMetadata } from "@/features/catalog/metadata";
import { CatalogScreen } from "@/features/catalog/CatalogScreen";

export async function generateMetadata(props: PageProps<"/[locale]/catalog">) {
  return getCatalogMetadata(await props.searchParams);
}

export default async function CatalogPage(props: PageProps<"/[locale]/catalog">) {
  return <CatalogScreen searchParams={await props.searchParams} />;
}
