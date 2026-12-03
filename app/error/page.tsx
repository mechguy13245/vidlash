import Link from "next/link";

export default function ErrorPage() {
  return (
    <main className="page">
      <Link href="/" className="brand">
        Vidlash
      </Link>
      <h1>We couldn’t complete that request.</h1>
      <p>
        The confirmation link may be invalid or expired. Try signing in or
        request a new confirmation email.
      </p>
      <Link href="/login" className="button">
        Back to sign in
      </Link>
    </main>
  );
}
