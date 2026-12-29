import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import Brand from "@/components/brand";
import css from "./billing.module.css";

export function BillingPage({ title, children, credits = false }: {
  title: string; children: ReactNode; credits?: boolean;
}) {
  return (
    <main className={css.page}>
      <header>
        <Link href="/" aria-label="VidLash home"><Brand /></Link>
        <Link href="/"><ArrowLeft size={16} aria-hidden="true" /> Workspace</Link>
      </header>
      <h1>{title}</h1>
      {children}
      <footer>
        {credits ? <Link href="/billing">Manage plan</Link> : <Link href="/pricing">Compare plans</Link>}
        <a href="mailto:team@helion.agency">Billing support</a>
      </footer>
    </main>
  );
}
