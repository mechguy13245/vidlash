import type { Metadata } from "next";
import Link from "next/link";
import Brand from "@/components/brand";
import { SITE_NAME } from "@/components/marketing/site";

export const metadata: Metadata = {
  title: { absolute: `${SITE_NAME} · Page not found` },
};

export default function NotFound() {
  return (
    <main className="page">
      <Link href="/" className="brand" aria-label="VidLash home"><Brand /></Link>
      {/* The creator's heading style: Geist, semibold, tight tracking. */}
      <h1 className="normal-case [font-family:inherit] [font-weight:650] tracking-[-0.045em] leading-[1.1] text-balance">
        Page not found
      </h1>
      <div className="actions">
        <Link href="/" className="button">New video</Link>
        <Link href="/#videos" className="button secondary">My videos</Link>
      </div>
    </main>
  );
}
