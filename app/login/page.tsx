import Brand from "@/components/brand";
import Link from "next/link";
import { login, signup } from "./actions";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ message?: string }>;
}) {
  const { message } = await searchParams;
  return (
    <main className="page">
      <Link href="/" className="brand">
        <Brand />
      </Link>
      <h1>Sign in</h1>
      <p>Use your email and password, or create an account.</p>
      <form className="form-widget">
        <label htmlFor="email">Email</label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
        />
        <label htmlFor="password">Password</label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />
        <div className="actions">
          <button formAction={login}>Sign in</button>
          <button formAction={signup} className="secondary">
            Create account
          </button>
        </div>
        {message && <p role="status">{message}</p>}
      </form>
    </main>
  );
}
