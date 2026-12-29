"use client";

import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";
import styles from "./sidebar.module.css";

// Keep the same navigation mounted between the desktop sidebar and the mobile drawer.
const desktopQuery = "(min-width: 1000px)";
const CloseSidebarContext = createContext<() => void>(() => {});

export function Sidebar({ children, footer, className }: { children: ReactNode; footer?: ReactNode; className?: string }) {
  const id = useId();
  const drawer = useRef<HTMLDialogElement>(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const panel = drawer.current;
    if (!panel) return;
    const desktop = window.matchMedia(desktopQuery);

    function syncMode() {
      if (!panel) return;
      if (desktop.matches) {
        if (panel.matches(":modal")) panel.close();
        panel.setAttribute("role", "presentation");
        panel.removeAttribute("aria-label");
      } else {
        panel.removeAttribute("role");
        panel.setAttribute("aria-label", "Workspace menu");
      }
    }

    syncMode();
    // The connection result dialog can open on return from Instagram.
    const url = new URL(window.location.href);
    const returning = !desktop.matches && url.searchParams.has("social") && !url.hash.startsWith("#watch/");
    if (returning && !panel.open) panel.showModal();
    const frame = returning ? requestAnimationFrame(() => setMobileOpen(panel.matches(":modal"))) : null;
    desktop.addEventListener("change", syncMode);
    return () => {
      if (frame !== null) cancelAnimationFrame(frame);
      desktop.removeEventListener("change", syncMode);
    };
  }, []);

  const closeMenu = () => {
    if (drawer.current?.matches(":modal")) drawer.current.close();
  };

  return (
    <div className={cn(styles.slot, className)}>
      <button
        type="button"
        className={styles.menu}
        aria-haspopup="dialog"
        aria-expanded={mobileOpen}
        aria-controls={id}
        onClick={() => {
          if (!drawer.current?.open) drawer.current?.showModal();
          setMobileOpen(true);
        }}
      >
        <Menu size={18} aria-hidden="true" /> Workspace
      </button>
      <dialog
        ref={drawer}
        id={id}
        className={styles.drawer}
        role="presentation"
        onClose={() => setMobileOpen(drawer.current?.matches(":modal") ?? false)}
        onClick={event => { if (event.target === event.currentTarget) closeMenu(); }}
      >
        <div className={styles.content}>
          <div className={styles.controls}>
            <span className={styles.title}>Workspace</span>
            <button type="button" className={styles.close} aria-label="Close workspace menu" onClick={closeMenu}>
              <X size={20} aria-hidden="true" />
            </button>
          </div>
          <CloseSidebarContext.Provider value={closeMenu}>
            {children}
            {footer && <div className={styles.footer}>{footer}</div>}
          </CloseSidebarContext.Provider>
        </div>
      </dialog>
    </div>
  );
}

export function SidebarLink({ href, label, icon, active, className, children }: {
  href: string;
  label: string;
  icon: ReactNode;
  active?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  const closeMenu = useContext(CloseSidebarContext);
  return (
    <a href={href} title={label} aria-current={active ? "page" : undefined} className={className} onClick={closeMenu}>
      {icon}
      <span data-sidebar-label>{label}</span>
      {children}
    </a>
  );
}
