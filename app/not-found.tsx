import Link from "next/link";
import Brand from "@/components/brand";

export default function NotFound() {
  return (
    <main className="page">
      <Link href="/" className="brand" aria-label="VidLash home"><Brand /></Link>
      <h1 className="normal-case [font-family:inherit]">Page not found</h1>
      <div className="actions">
        <Link href="/" className="button">New video</Link>
        <Link href="/#videos" className="button secondary">My videos</Link>
      </div>
    </main>
  );
}
