import Brand from "@/components/brand";
import Link from "next/link";

export default function ErrorPage() {
  return (
    <main className="page">
      <Link href="/" className="brand">
        <Brand />
      </Link>
      <h1>Confirmation link expired or invalid</h1>
      <p>
        Try signing in or request a new email.
      </p>
      <Link href="/login" className="button">
        Back to sign in
      </Link>
    </main>
  );
}
