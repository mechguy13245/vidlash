"use client";

import Link from "next/link";
import Brand from "@/components/brand";

export default function PageError({ reset }: { reset: () => void }) {
  return (
    <main className="page">
      <Link href="/" className="brand" aria-label="VidLash home"><Brand /></Link>
      <h1 className="normal-case [font-family:inherit] [font-weight:650] tracking-[-0.045em] leading-[1.1] text-balance" role="alert">Couldn’t load this page</h1>
      <div className="actions">
        <button type="button" onClick={reset}>Try again</button>
        <Link href="/#videos" className="button secondary">My videos</Link>
      </div>
    </main>
  );
}
