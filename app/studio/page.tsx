import type { Metadata } from "next";
import StudioEntry from "@/components/canvas/client-entry";

export const metadata: Metadata = {
  // Absolute, so a title template in the root layout can't prefix "VidLash" twice.
  title: { absolute: "VidLash · Advanced studio" },
};

export default function Studio() {
  return <StudioEntry />;
}
