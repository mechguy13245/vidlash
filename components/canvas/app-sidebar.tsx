"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Clapperboard,
  FolderOpen,
  PanelLeftClose,
  PanelLeftOpen,
  PenLine,
  Plus,
  Settings,
  UserRound,
  WalletMinimal,
  Zap,
} from "lucide-react";
import Brand from "@/components/brand";
import { Sidebar, SidebarBody, SidebarLink, useSidebar, useSidebarExpanded, type SidebarItem } from "@/components/ui/sidebar";
import { IDEA_COST, EXPORT_COST } from "@/lib/billing/pricing";
import { useStudio } from "@/lib/canvas/store";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { useStudioBilling } from "./studio-billing";

const OPEN_KEY = "vidlash-sidebar-open";
const local = process.env.NEXT_PUBLIC_VIDLASH_OFFLINE === "1";
const accountsEnabled =
  !local &&
  Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);

/** The studio's left panel: create, sections, credits and the signed-in user. */
export default function AppSidebar() {
  const [open, setOpenState] = useState(() => {
    try { return window.localStorage.getItem(OPEN_KEY) !== "0"; }
    catch { return true; }
  });
  const setOpen = (next: boolean) => {
    setOpenState(next);
    try { window.localStorage.setItem(OPEN_KEY, next ? "1" : "0"); }
    catch { /* Storage may be disabled. */ }
  };
  return (
    <Sidebar open={open} setOpen={setOpen}>
      <SidebarBody className="gap-2" mobileTitle={<Link href="/" aria-label="VidLash home"><Brand /></Link>}>
        <Panel />
      </SidebarBody>
    </Sidebar>
  );
}

const icon = "size-[19px]";

function Panel() {
  const expanded = useSidebarExpanded();
  const reset = useStudio((s) => s.reset);
  const hasWork = useStudio((s) => Boolean(s.script) || s.brief.topic.trim().length > 0);

  const { setMobileOpen } = useSidebar();
  const studio: SidebarItem[] = [
    { label: "Quick video", icon: <Zap className={icon} />, href: "/" },
    { label: "Advanced studio", icon: <Clapperboard className={icon} />, href: "/studio", active: true },
  ];
  const yours: SidebarItem[] = [
    { label: "My videos", icon: <FolderOpen className={icon} />, href: "/#videos" },
  ];
  if (accountsEnabled) {
    yours.push({ label: "Preferences", icon: <Settings className={icon} />, href: "/account" });
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <Header />

      <button
        type="button"
        onClick={() => {
          if (hasWork && !window.confirm("Start a new explainer? This clears the current studio draft.")) return;
          reset();
          setMobileOpen(false);
        }}
        title={expanded ? undefined : "New explainer"}
        className={cn(
          "group mt-5 flex h-12 shrink-0 items-center gap-3 rounded-2xl border-2 border-dashed border-[#c8203a]/50 bg-[#fff3ef] font-semibold text-[#c8203a] transition-colors hover:border-[#c8203a] hover:bg-[#ffe9e3]",
          expanded ? "px-2.5" : "justify-center px-0",
        )}
      >
        <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-[#c8203a] text-white transition-transform group-hover:rotate-90">
          <Plus className="size-4" />
        </span>
        {expanded && (
          <span className="flex flex-1 items-center justify-between">
            New explainer
            <PenLine className="size-4 opacity-60" />
          </span>
        )}
      </button>

      <nav className="mt-3 flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden" aria-label="Studio">
        <Group label="Studio" items={studio} />
        <Group label="Yours" items={yours} />
      </nav>

      <CreditsBox />
      {accountsEnabled && <UserRow />}
    </div>
  );
}

function Header() {
  const { open, setOpen } = useSidebar();
  const expanded = useSidebarExpanded();
  return (
    <div className={cn("flex h-9 shrink-0 items-center", expanded ? "justify-between pl-2" : "justify-center")}>
      {expanded && (
        <Link href="/" aria-label="VidLash home" className="flex items-center gap-2 text-lg text-[#211a17] no-underline [font-family:var(--display)]">
          <Brand />
        </Link>
      )}
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-label={open ? "Collapse sidebar" : "Expand sidebar"}
        className="hidden size-9 place-items-center rounded-lg text-[#786b63] hover:bg-[#f4e6df] hover:text-[#211a17] md:grid"
      >
        {open ? <PanelLeftClose className="size-[18px]" /> : <PanelLeftOpen className="size-[18px]" />}
      </button>
    </div>
  );
}

function Group({ label, items }: { label: string; items: SidebarItem[] }) {
  const expanded = useSidebarExpanded();
  return (
    <div className="mt-3 flex flex-col gap-0.5 first:mt-1">
      {expanded ? (
        <span className="px-3 pb-1 text-[11px] font-bold uppercase tracking-[0.14em] text-[#76655a]">{label}</span>
      ) : (
        <span className="mx-auto mb-1 h-px w-6 bg-[#e4d6cf]" aria-hidden="true" />
      )}
      {items.map((item) => (
        <SidebarLink key={item.label} item={item} />
      ))}
    </div>
  );
}

function CreditsBox() {
  const { balance, loading, paid, signedIn, sandbox, openPlans } = useStudioBilling();
  const { setMobileOpen } = useSidebar();
  const expanded = useSidebarExpanded();
  const plan = loading || !signedIn ? "Studio credits" : paid ? "Paid plan" : "Free plan";
  const label = sandbox ? `Sandbox · ${plan}` : plan;
  const display = balance?.toLocaleString("en-US") ?? "—";

  return (
    <section
      aria-label={`${label}, ${display} credits`}
      title={expanded ? undefined : `${label} · ${display} credits`}
      className={cn("mt-3 shrink-0 rounded-2xl bg-[#211a17] text-[#faf7f2]", expanded ? "p-4" : "py-3 text-center text-xs")}
    >
      <div className="flex items-center justify-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.1em] text-[#f4b183]">
        <WalletMinimal className="size-4" />
        {expanded && label}
      </div>
      <p className={cn("m-0 mt-1 font-bold", expanded && "text-center text-2xl")} aria-live="polite">
        {display}{expanded && " credits"}
      </p>
      {expanded && (
        <p className="m-0 mt-1.5 text-center text-xs text-[#c9b8ae]">
          {IDEA_COST} per idea · {EXPORT_COST} per MP4
          {!paid && <><br />Downloads require a paid plan.</>}
        </p>
      )}
      <button
        type="button"
        className="mt-3 flex min-h-9 w-full items-center justify-center gap-1 rounded-xl bg-[#fffaf2] text-xs font-semibold text-[#211a17]"
        onClick={() => { setMobileOpen(false); openPlans(); }}
        aria-label="View plans"
        title="View plans"
      >
        <Plus className="size-4" />
        {expanded && "View plans"}
      </button>
    </section>
  );
}

type Who = { name: string; email: string } | null;

function UserRow() {
  const expanded = useSidebarExpanded();
  const [who, setWho] = useState<Who | undefined>(undefined);
  useEffect(() => {
    createClient()
      .auth.getUser()
      .then(({ data }) => {
        const u = data.user;
        const email = u?.email ?? "";
        const meta = (u?.user_metadata ?? {}) as { full_name?: string; name?: string };
        setWho(u ? { email, name: meta.full_name || meta.name || email.split("@")[0] || "You" } : null);
      })
      .catch(() => setWho(null));
  }, []);

  if (who === undefined) return <div className="mt-3 h-12 shrink-0" />;
  if (!who) {
    return (
      <Link
        href="/login"
        className={cn(
          "mt-3 flex h-12 shrink-0 items-center gap-3 rounded-xl px-2 text-sm font-semibold text-[#211a17] no-underline hover:bg-[#f4e6df]",
          !expanded && "justify-center",
        )}
        title={expanded ? undefined : "Sign in"}
      >
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[#f4e6df] text-[#c8203a]">
          <UserRound className="size-4" />
        </span>
        {expanded && "Sign in"}
      </Link>
    );
  }
  return (
    <Link
      href="/account"
      className={cn(
        "mt-3 flex h-12 shrink-0 items-center gap-3 rounded-xl px-2 text-[#211a17] no-underline hover:bg-[#f4e6df]",
        !expanded && "justify-center",
      )}
      title={expanded ? who.email : `${who.name} · ${who.email}`}
    >
      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[#f4e6df] text-sm font-bold text-[#c8203a] ring-1 ring-[#ead0c9]">
        {who.name.charAt(0).toUpperCase()}
      </span>
      {expanded && (
        <>
          <span className="flex min-w-0 flex-1 flex-col leading-tight">
            <span className="truncate text-sm font-semibold">{who.name}</span>
            <span className="truncate text-xs text-[#a99a91]">Your account</span>
          </span>
        </>
      )}
    </Link>
  );
}
