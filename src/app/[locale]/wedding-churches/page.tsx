import { staticPageMetadata } from "@/shared/config/seo";
import { ChurchesScreen } from "@/features/wedding-places/ChurchesScreen";

export const generateMetadata = staticPageMetadata("ChurchesPage", "/wedding-churches");

export default function WeddingChurchesPage() {
  return <ChurchesScreen />;
}
