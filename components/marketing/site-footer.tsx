import Link from "next/link";
import css from "./marketing.module.css";

/** Pages that exist today. Add policy or contact links only once those pages do. */
export default function SiteFooter({ current }: { current: "home" | "pricing" }) {
  return (
    <footer className={css.footer}>
      <nav aria-label="Footer">
        <ul>
          <li>
            <Link href="/pricing" aria-current={current === "pricing" ? "page" : undefined}>Pricing</Link>
          </li>
          <li>
            {/* On the creator page the view follows the hash, which only a
                same-page link changes with a hashchange event. */}
            {current === "home" ? <a href="#videos">My videos</a> : <Link href="/#videos">My videos</Link>}
          </li>
          <li><Link href="/studio" prefetch={false}>Advanced studio</Link></li>
        </ul>
      </nav>
    </footer>
  );
}
