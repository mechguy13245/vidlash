"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Clapperboard,
  Drama,
  FolderOpen,
  HandCoins,
  PanelLeftClose,
  PanelLeftOpen,
  PenLine,
  Plug,
  Plus,
  Settings,
  Sparkles,
  UserRound,
  WalletMinimal,
  Zap,
} from "lucide-react";
import Brand from "@/components/brand";
import { Sidebar, SidebarBody, SidebarLink, useSidebar, useSidebarExpanded, type SidebarItem } from "@/components/ui/sidebar";
import { fullVideoCredits } from "@/lib/billing/pricing";
import { useStudio } from "@/lib/canvas/store";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import CreditsDialog from "./credits-dialog";

const OPEN_KEY = "vidlash-sidebar-open";

/** The studio's left panel: create, sections, credits and the signed-in user. */
export default function AppSidebar() {
  const [open, setOpenState] = useState(() =>
    typeof window === "undefined" ? true : window.localStorage.getItem(OPEN_KEY) !== "0",
  );
  const setOpen = (next: boolean) => {
    setOpenState(next);
    window.localStorage.setItem(OPEN_KEY, next ? "1" : "0");
  };
  const creditsOpen = useStudio((s) => s.creditsOpen);
  const closeCredits = useStudio((s) => s.closeCredits);
  return (
    <>
      <Sidebar open={open} setOpen={setOpen}>
        <SidebarBody className="gap-2" mobileTitle={<Brand />}>
          <Panel />
        </SidebarBody>
      </Sidebar>
      {/* Rendered once, outside the desktop and mobile copies of the panel. */}
      <CreditsDialog open={creditsOpen} onClose={closeCredits} />
    </>
  );
}

const soon = (what: string) => () => useStudio.setState({ toast: `${what} is coming soon.` });
const icon = "size-[19px]";

function Panel() {
  const expanded = useSidebarExpanded();
  const reset = useStudio((s) => s.reset);
  const hasWork = useStudio((s) => Boolean(s.script) || s.brief.topic.trim().length > 0);

  const studio: SidebarItem[] = [
    { label: "Shorts studio", icon: <Zap className={icon} />, href: "/", active: true },
    { label: "Explainer series", icon: <Clapperboard className={icon} />, badge: "Soon", onClick: soon("Long explainer videos") },
    { label: "Characters", icon: <Drama className={icon} />, badge: "New", onClick: soon("The character library") },
    { label: "Toolbox", icon: <Sparkles className={icon} />, onClick: soon("More tools") },
  ];
  const yours: SidebarItem[] = [
    { label: "Library", icon: <FolderOpen className={icon} />, onClick: soon("Your video library") },
    { label: "Connect via MCP", icon: <Plug className={icon} />, onClick: soon("The VidLash MCP server") },
    { label: "Refer & earn", icon: <HandCoins className={icon} />, onClick: soon("Referrals") },
    { label: "Preferences", icon: <Settings className={icon} />, href: "/account" },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col">
      <Header />

      <button
        type="button"
        onClick={() => {
          if (!hasWork || window.confirm("Start a new explainer? This clears the current canvas.")) reset();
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
      <UserRow />
    </div>
  );
}

function Header() {
  const { open, setOpen } = useSidebar();
  const expanded = useSidebarExpanded();
  return (
    <div className={cn("flex h-9 shrink-0 items-center", expanded ? "justify-between pl-2" : "justify-center")}>
      {expanded && (
        <Link href="/" className="flex items-center gap-2 text-lg text-[#211a17] no-underline [font-family:var(--display)]">
          <Brand />
          <span className="rounded-md bg-[#f4e6df] px-1.5 py-0.5 font-sans text-[11px] font-bold text-[#c8203a]">BETA</span>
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
        <span className="px-3 pb-1 text-[11px] font-bold uppercase tracking-[0.14em] text-[#a99a91]">{label}</span>
      ) : (
        <span className="mx-auto mb-1 h-px w-6 bg-[#e4d6cf]" aria-hidden="true" />
      )}
      {items.map((item) => (
        <SidebarLink key={item.label} item={item} />
      ))}
    </div>
  );
}

/** A dark "wallet" card: balance, roughly how many videos it covers, and a top-up pill. */
function CreditsBox() {
  const credits = useStudio((s) => s.credits);
  const known = useStudio((s) => s.creditsKnown);
  const expanded = useSidebarExpanded();
  const addCredits = useStudio((s) => s.openCredits);
  const videos = Math.floor(credits / fullVideoCredits(6));

  if (!expanded) {
    return (
      <button
        type="button"
        onClick={addCredits}
        title={`${known ? credits : "—"} credits · Top up`}
        className="mt-3 flex shrink-0 flex-col items-center gap-1 rounded-2xl border-0 bg-[#211a17] py-2.5 text-[#faf7f2] hover:bg-[#3a2f2a]"
      >
        <WalletMinimal className="size-4 text-[#f4b183]" />
        <span className="text-xs font-bold">{known ? credits : "—"}</span>
      </button>
    );
  }
  return (
    <section
      aria-label="Credits"
      className="relative mt-3 shrink-0 overflow-hidden rounded-2xl bg-[#211a17] p-4 text-[#faf7f2]"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -right-8 -top-10 size-28 rounded-full bg-[radial-gradient(circle,#c8203a_0%,transparent_70%)] opacity-60"
      />
      <div className="relative flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#f4b183]">
          <WalletMinimal className="size-3.5" />
          Wallet
        </span>
        <button
          type="button"
          onClick={addCredits}
          className="flex h-7 items-center gap-1 rounded-full border-0 bg-[#faf7f2] px-3 text-xs font-bold text-[#211a17] transition-colors hover:bg-[#f4b183]"
        >
          <Plus className="size-3.5" />
          Top up
        </button>
      </div>
      <p className="relative m-0 mt-3 flex items-baseline gap-1.5">
        <span className="text-[28px] leading-none [font-family:var(--display)]">{known ? credits.toLocaleString("en-US") : "—"}</span>
        <span className="text-sm text-[#c9b8ae]">credits</span>
      </p>
      <p className="relative m-0 mt-1.5 text-xs text-[#a99a91]">
        {!known ? "Sign in to see your balance" : videos > 0 ? `Enough for ~${videos} video${videos === 1 ? "" : "s"}` : "Top up to make your next video"}
      </p>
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
