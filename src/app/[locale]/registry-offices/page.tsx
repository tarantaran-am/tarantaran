import { staticPageMetadata } from "@/shared/config/seo";
import { RegistryOfficesScreen } from "@/features/wedding-places/RegistryOfficesScreen";

export const generateMetadata = staticPageMetadata("RegistryOfficesPage", "/registry-offices");

export default function RegistryOfficesPage() {
  return <RegistryOfficesScreen />;
}
