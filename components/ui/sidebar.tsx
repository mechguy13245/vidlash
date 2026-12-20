"use client";

/**
 * Collapsible app sidebar (adapted from the Aceternity sidebar on 21st.dev).
 * Desktop: a full panel that collapses to an icon rail with a toggle button.
 * Mobile: a top bar with a menu button that slides the panel in.
 */
import { cn } from "@/lib/utils";
import Link from "next/link";
import React, { createContext, useContext, useEffect, useId, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Menu, X } from "lucide-react";

export type SidebarItem = {
  label: string;
  icon: React.ReactNode;
  /** Navigate to a page… */
  href?: string;
  /** …or run an action. */
  onClick?: () => void;
  active?: boolean;
  badge?: string;
  trailing?: React.ReactNode;
};

type SidebarContextProps = {
  open: boolean;
  setOpen: (open: boolean) => void;
  animate: boolean;
  mobileOpen: boolean;
  setMobileOpen: (open: boolean) => void;
};

const SidebarContext = createContext<SidebarContextProps | undefined>(undefined);

export const useSidebar = () => {
  const context = useContext(SidebarContext);
  if (!context) throw new Error("useSidebar must be used within a Sidebar");
  return context;
};

export const Sidebar = ({
  children,
  open: openProp,
  setOpen: setOpenProp,
  animate = true,
}: {
  children: React.ReactNode;
  open?: boolean;
  setOpen?: (open: boolean) => void;
  animate?: boolean;
}) => {
  const [openState, setOpenState] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const open = openProp ?? openState;
  const setOpen = setOpenProp ?? setOpenState;
  return (
    <SidebarContext.Provider value={{ open, setOpen, animate, mobileOpen, setMobileOpen }}>
      {children}
    </SidebarContext.Provider>
  );
};

export const SidebarBody = ({
  className,
  children,
  mobileTitle,
}: {
  className?: string;
  children: React.ReactNode;
  /** Shown in the mobile top bar next to the menu button. */
  mobileTitle?: React.ReactNode;
}) => (
  <>
    <DesktopSidebar className={className}>{children}</DesktopSidebar>
    <MobileSidebar className={className} title={mobileTitle}>
      {children}
    </MobileSidebar>
  </>
);

export const DesktopSidebar = ({ className, children }: { className?: string; children: React.ReactNode }) => {
  const { open, animate } = useSidebar();
  // CSS reduced-motion rules don't reach framer-motion's JS animations.
  const reduceMotion = useReducedMotion();
  return (
    <motion.aside
      className={cn(
        "hidden h-full shrink-0 flex-col overflow-hidden border-r border-[#e4d6cf] bg-[#fffaf2] px-3 py-4 md:flex",
        className,
      )}
      initial={false}
      animate={{ width: animate ? (open ? 264 : 68) : 264 }}
      transition={{ duration: reduceMotion ? 0 : 0.22, ease: "easeOut" }}
    >
      {children}
    </motion.aside>
  );
};

export const MobileSidebar = ({
  className,
  children,
  title,
}: {
  className?: string;
  children: React.ReactNode;
  title?: React.ReactNode;
}) => {
  const { mobileOpen, setMobileOpen } = useSidebar();
  const panel = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const dialog = panel.current;
    if (!mobileOpen || !dialog) return;
    const desktop = window.matchMedia("(min-width: 768px)");
    const dismissOnResize = () => {
      if (desktop.matches) setMobileOpen(false);
    };
    dialog.showModal();
    desktop.addEventListener("change", dismissOnResize);
    return () => {
      desktop.removeEventListener("change", dismissOnResize);
      dialog.close();
    };
  }, [mobileOpen, setMobileOpen]);
  return (
    <div className="flex h-12 w-full shrink-0 items-center justify-between border-b border-[#e4d6cf] bg-[#fffaf2] px-4 md:hidden">
      <div className="min-w-0">{title}</div>
      <button
        type="button"
        aria-label="Open menu"
        aria-expanded={mobileOpen}
        aria-haspopup="dialog"
        aria-controls={id}
        className="grid size-11 place-items-center rounded-lg border-0 bg-transparent text-[#211a17] hover:bg-[#f4e6df]"
        onClick={() => setMobileOpen(true)}
      >
        <Menu className="size-5" />
      </button>
      <dialog
        ref={panel}
        id={id}
        aria-label="Studio menu"
        onCancel={() => setMobileOpen(false)}
        className={cn("fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-y-auto border-0 bg-[#fffaf2] p-5 text-[#211a17]", className)}
      >
        <button
          type="button"
          aria-label="Close menu"
          className="absolute right-4 top-4 z-50 grid size-11 place-items-center rounded-lg border-0 bg-transparent text-[#211a17] hover:bg-[#f4e6df]"
          onClick={() => setMobileOpen(false)}
        >
          <X className="size-5" />
        </button>
        {mobileOpen && children}
      </dialog>
    </div>
  );
};

/** True when labels should show: the desktop panel is open, or the mobile panel is out. */
export function useSidebarExpanded() {
  const { open, animate, mobileOpen } = useSidebar();
  return !animate || open || mobileOpen;
}

export const SidebarLink = ({ item, className }: { item: SidebarItem; className?: string }) => {
  const { setMobileOpen } = useSidebar();
  const expanded = useSidebarExpanded();
  const reduceMotion = useReducedMotion();
  const classes = cn(
    "group/sidebar relative m-0 flex h-9 w-full items-center gap-3 rounded-lg border-0 bg-transparent px-3 text-left font-[inherit] no-underline text-[15px] text-[#4a3f39] transition-colors hover:bg-[#f4e6df] hover:text-[#211a17]",
    item.active &&
      "font-semibold text-[#211a17] before:absolute before:left-0 before:top-2 before:bottom-2 before:w-[3px] before:rounded-full before:bg-[#c8203a]",
    className,
  );
  const content = (
    <>
      <span className={cn("flex shrink-0 items-center", item.active ? "text-[#c8203a]" : "text-[#786b63]")}>{item.icon}</span>
      <motion.span
        initial={false}
        animate={{ opacity: expanded ? 1 : 0 }}
        transition={reduceMotion ? { duration: 0 } : undefined}
        className={cn("flex-1 whitespace-pre transition-transform duration-150 group-hover/sidebar:translate-x-0.5", !expanded && "hidden")}
      >
        {item.label}
      </motion.span>
      {expanded && item.badge && (
        <span className="rounded-md border border-[#ead0c9] px-1.5 py-px text-[10px] font-bold uppercase tracking-wider text-[#c8203a]">{item.badge}</span>
      )}
      {expanded && item.trailing}
    </>
  );
  const label = expanded ? undefined : item.label;
  if (item.href) {
    return (
      <Link href={item.href} className={classes} title={label} aria-current={item.active ? "page" : undefined} onClick={() => setMobileOpen(false)}>
        {content}
      </Link>
    );
  }
  return (
    <button
      type="button"
      className={classes}
      title={label}
      onClick={() => {
        setMobileOpen(false);
        item.onClick?.();
      }}
    >
      {content}
    </button>
  );
};
