"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ChevronRight,
  Coins,
  Gift,
  Layers,
  Monitor,
  MoreVertical,
  PanelLeftClose,
  PanelLeftOpen,
  Plug,
  Plus,
  Settings,
  Smartphone,
  UserRound,
  Wrench,
} from "lucide-react";
import Brand from "@/components/brand";
import { Sidebar, SidebarBody, SidebarLink, useSidebar, useSidebarExpanded, type SidebarItem } from "@/components/ui/sidebar";
import { useStudio } from "@/lib/canvas/store";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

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
  return (
    <Sidebar open={open} setOpen={setOpen}>
      <SidebarBody className="gap-2" mobileTitle={<Brand />}>
        <Panel />
      </SidebarBody>
    </Sidebar>
  );
}

const soon = (what: string) => () => useStudio.setState({ toast: `${what} is coming soon.` });
const icon = "size-[19px]";

function Panel() {
  const expanded = useSidebarExpanded();
  const reset = useStudio((s) => s.reset);
  const hasWork = useStudio((s) => Boolean(s.script) || s.brief.topic.trim().length > 0);

  const create: SidebarItem[] = [
    { label: "Avatars", icon: <UserRound className={icon} />, badge: "NEW", onClick: soon("Avatars") },
    { label: "Long-form videos", icon: <Monitor className={icon} />, onClick: soon("Long-form videos") },
    { label: "Short-form videos", icon: <Smartphone className={icon} />, href: "/", active: true },
    {
      label: "More tools",
      icon: <Wrench className={icon} />,
      trailing: <ChevronRight className="size-4 text-[#a99a91]" />,
      onClick: soon("More tools"),
    },
  ];
  const library: SidebarItem[] = [
    { label: "My videos", icon: <Layers className={icon} />, onClick: soon("My videos") },
    { label: "MCP", icon: <Plug className={icon} />, onClick: soon("The VidLash MCP server") },
    { label: "Settings", icon: <Settings className={icon} />, href: "/account" },
    { label: "Affiliates", icon: <Gift className={icon} />, onClick: soon("The affiliate program") },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col">
      <Header />

      <button
        type="button"
        onClick={() => {
          if (!hasWork || window.confirm("Start a new video? This clears the current canvas.")) reset();
        }}
        title={expanded ? undefined : "New video"}
        className={cn(
          "mt-5 flex h-11 shrink-0 items-center gap-2 rounded-xl border border-[#211a17] bg-[#c8203a] font-semibold text-white shadow-[0_3px_0_#211a17] transition-[transform,box-shadow,background] hover:bg-[#a91a30] active:translate-y-[2px] active:shadow-[0_1px_0_#211a17]",
          expanded ? "px-4" : "justify-center px-0",
        )}
      >
        <Plus className="size-5 shrink-0" />
        {expanded && <span>New video</span>}
      </button>

      <nav className="mt-4 flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto overflow-x-hidden" aria-label="Studio">
        {create.map((item) => (
          <SidebarLink key={item.label} item={item} />
        ))}
        <div className="mx-2 my-3 h-px shrink-0 bg-[#e4d6cf]" />
        {library.map((item) => (
          <SidebarLink key={item.label} item={item} />
        ))}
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

function CreditsBox() {
  const credits = useStudio((s) => s.credits);
  const expanded = useSidebarExpanded();
  const addCredits = soon("Buying credits (crypto checkout)");
  if (!expanded) {
    return (
      <button
        type="button"
        onClick={addCredits}
        title={`${credits} credits · Add credits`}
        className="mt-3 flex shrink-0 flex-col items-center gap-0.5 rounded-xl border border-[#e4d6cf] bg-white py-2 text-[#211a17] hover:bg-[#f4e6df]"
      >
        <Coins className="size-4 text-[#c8203a]" />
        <span className="text-xs font-bold">{credits}</span>
      </button>
    );
  }
  return (
    <section className="mt-3 shrink-0 rounded-2xl border border-[#e4d6cf] bg-white p-4" aria-label="Credits">
      <div className="flex items-center gap-2 text-sm text-[#786b63]">
        <Coins className="size-4 text-[#c8203a]" />
        Credits
      </div>
      <p className="m-0 mt-1 text-3xl leading-tight text-[#211a17] [font-family:var(--display)]">{credits}</p>
      <button
        type="button"
        onClick={addCredits}
        className="mt-3 flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-[#211a17] bg-[#fffaf2] text-sm font-semibold text-[#211a17] transition-colors hover:bg-[#211a17] hover:text-[#faf7f2]"
      >
        <Plus className="size-4" />
        Add credits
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
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#f4b183] to-[#c8203a] text-sm font-bold text-white">
        {who.name.charAt(0).toUpperCase()}
      </span>
      {expanded && (
        <>
          <span className="min-w-0 flex-1 truncate text-sm font-semibold">{who.name}</span>
          <MoreVertical className="size-4 shrink-0 text-[#a99a91]" />
        </>
      )}
    </Link>
  );
}
