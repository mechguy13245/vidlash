import type { Metadata } from "next";
import { catalog } from "@/lib/lessons/references";
import { publicOrigin } from "@/lib/public-origin";
import LessonStudio from "@/components/lessons/lesson-studio";

export const metadata: Metadata = {
  title: "VidLash • Make an explainer video",
  description:
    "Turn a question or a script into a short educational video with narration, illustrations and captions.",
  alternates: { canonical: publicOrigin + "/" },
};

export default function Home() {
  return <LessonStudio catalog={catalog} />;
}
