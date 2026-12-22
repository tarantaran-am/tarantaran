import type { Metadata } from "next";
import { localizedAlternates, localizedOpenGraph } from "@/shared/config/seo";
import { HomeScreen } from "@/features/landing/HomeScreen";

export async function generateMetadata(): Promise<Metadata> {
  return { ...(await localizedAlternates("/")), openGraph: await localizedOpenGraph("/") };
}

export default function Home() {
  return <HomeScreen />;
}
