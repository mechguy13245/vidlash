import type { Metadata } from "next";
import { catalog } from "@/lib/lessons/references";
import { metaConfig } from "@/lib/social/meta";
import { socialPlatforms } from "@/lib/social/types";
import { publicOrigin } from "@/lib/public-origin";
import LessonStudio from "@/components/lessons/lesson-studio";
import { SITE_DESCRIPTION, SITE_TITLE } from "@/components/marketing/site";
import SiteFooter from "@/components/marketing/site-footer";

// The layout's title template doesn't apply to a page in the same segment.
// No openGraph here, so the layout's share card and image apply.
export const metadata: Metadata = {
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  alternates: { canonical: publicOrigin + "/" },
};

export default function Home() {
  return (
    <>
      <LessonStudio catalog={catalog} publishingEnabled={socialPlatforms.some(platform => !!metaConfig(platform))} />
      <SiteFooter current="home" />
    </>
  );
}
