import Link from "next/link";

export default function Home() {
  return (
    <main className="page">
      <span className="brand">Vidlash</span>
      <h1>Ready to build.</h1>
      <p>
        Next.js with Supabase authentication, profile storage, and Drizzle for
        PostgreSQL.
      </p>
      <div className="actions">
        <Link className="button" href="/login">
          Sign in
        </Link>
        <Link className="button secondary" href="/account">
          Your account
        </Link>
      </div>
    </main>
  );
}
