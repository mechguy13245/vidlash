import type { Metadata } from "next";
import { publicOrigin } from "@/lib/public-origin";
import StudioEntry from "@/components/canvas/client-entry";

export const metadata: Metadata = { alternates: { canonical: publicOrigin + "/" } };

export default function Home() {
  return <StudioEntry />;
}
