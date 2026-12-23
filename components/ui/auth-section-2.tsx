"use client";

import Link from "next/link";
import { useEffect, type ReactNode } from "react";
import { login, signInWithGoogle, signup } from "@/app/login/actions";
import { savePendingTopic } from "@/lib/pending-topic";
import { authPreviews, moreAuthPreviews } from "@/lib/lesson-previews";
import ExamplePreview from "@/components/lessons/example-preview";
import VideoFormatReferences from "./video-format-references";
import { authMessage } from "@/lib/auth-messages";

export type AuthMode = "signin" | "signup";

export default function AuthSectionTwo({
  mode = "signup",
  message,
  topic,
}: {
  mode?: AuthMode;
  message?: string;
  /** Topic typed on the landing page; the studio opens with it filled in. */
  topic?: string;
}) {
  useEffect(() => {
    try { if (topic) savePendingTopic(topic); } catch { /* Storage may be disabled. */ }
  }, [topic]);

  return (
    <section className="min-h-screen bg-[#faf7f2] p-3 text-[#211a17] antialiased [font-synthesis:none]">
      <div className="mx-auto grid min-h-[calc(100svh-1.5rem)] max-w-lg items-center gap-12 px-3 py-8 md:max-w-5xl md:grid-cols-2 md:gap-10 md:px-8">
        <AuthForm mode={mode} message={authMessage(message)} topic={topic} />
        <section aria-labelledby="auth-examples" className="mx-auto w-full max-w-[380px] border-t border-black/10 pt-6 md:border-t-0 md:pt-0">
          <h2 id="auth-examples" className="mb-4 text-lg font-semibold normal-case tracking-tight [font-family:inherit]">Made with VidLash</h2>
          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            {authPreviews.map((example) => <ExamplePreview key={example.id} example={example} />)}
          </div>
          <details className="mt-4">
            <summary className="w-fit cursor-pointer text-sm font-semibold underline underline-offset-4">
              More VidLash videos
            </summary>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:gap-4">
              {moreAuthPreviews.map((example) => <ExamplePreview key={example.id} example={example} />)}
            </div>
          </details>
          <VideoFormatReferences />
        </section>
      </div>
    </section>
  );
}

function AuthForm({ mode, message, topic }: { mode: AuthMode; message?: string; topic?: string }) {
  const signingUp = mode === "signup";
  return (
    <div className="mx-auto w-full max-w-[500px] text-center">
      <Link
        href="/"
        className="mb-8 inline-flex items-center gap-1 text-xl text-[#211a17] [font-family:var(--display)]"
      >
        VIDLASH<span className="text-[#c8203a]">✳</span>
      </Link>
      <h1 className="m-0 text-3xl normal-case [font-family:inherit] font-semibold tracking-[-0.04em] sm:text-4xl lg:text-[42px] lg:leading-[1.05]">
        {signingUp ? "Create an account" : "Sign in"}
      </h1>
      {topic && <p className="m-0 mt-3 break-words text-sm text-[#665c56]">“{topic}”</p>}

      <form action={signInWithGoogle} className="mt-7">
        <SocialButton
          icon={<GoogleIcon />}
          label={signingUp ? "Sign up with Google" : "Continue with Google"}
        />
      </form>

      <div className="my-8 flex items-center gap-4 text-sm text-black/60">
        <div className="h-px flex-1 bg-black/15" />
        or
        <div className="h-px flex-1 bg-black/15" />
      </div>

      <form action={signingUp ? signup : login} className="flex flex-col gap-5 text-left">
        <FieldBox label="Email" name="email" type="email" autoComplete="email" required />
        <FieldBox
          label="Password"
          name="password"
          type="password"
          autoComplete={signingUp ? "new-password" : "current-password"}
          required
          minLength={signingUp ? 8 : undefined}
        />

        {signingUp && <span className="-mt-3 text-sm text-[#665c56]">Use at least 8 characters.</span>}
        {message && (
          <p role="status" className="m-0 rounded-[8px] bg-[#f4e6df] px-4 py-3 text-sm text-[#211a17]">
            {message}
            {message === authMessage("signout") && <> <Link href="/account" className="underline">Back to account</Link></>}
          </p>
        )}

        <button
          type="submit"
          className="mt-4 flex h-12 w-full items-center justify-center rounded-[10px] border border-[#211a17] bg-[#c8203a] text-lg font-medium text-white transition-colors hover:bg-[#a91a30]"
        >
          {signingUp ? "Create account" : "Sign in"}
        </button>
        {signingUp && (
          <p className="m-0 text-center text-xs text-black/45">
            By continuing, you agree to the VidLash Terms of Service and Privacy Policy.
          </p>
        )}
      </form>

      <p className="m-0 mt-6 text-sm text-[#786b63]">
        {signingUp ? "Already have an account? " : "New to VidLash? "}
        <Link
          href={signingUp ? "/login" : "/signup"}
          className="font-semibold text-[#211a17] underline underline-offset-2"
        >
          {signingUp ? "Sign in" : "Create an account"}
        </Link>
      </p>
    </div>
  );
}

function SocialButton({ icon, label }: { icon: ReactNode; label: string }) {
  return (
    <button className="flex h-11 w-full items-center justify-center gap-2 rounded-[8px] border border-black/25 bg-white px-3 text-sm leading-none text-black transition-colors hover:bg-black/[0.03]">
      <span className="shrink-0">{icon}</span>
      <span className="whitespace-nowrap">{label}</span>
    </button>
  );
}

function FieldBox({
  label,
  name,
  type = "text",
  autoComplete,
  required,
  minLength,
}: {
  label: string;
  name: string;
  type?: string;
  autoComplete?: string;
  required?: boolean;
  minLength?: number;
}) {
  return (
    <input
      type={type}
      name={name}
      aria-label={label}
      placeholder={label}
      autoComplete={autoComplete}
      required={required}
      minLength={minLength}
      className="m-0 h-11 w-full rounded-[8px] border border-black/20 bg-white px-4 text-left text-base text-[#211a17] shadow-none outline-none placeholder:text-black/45 focus:border-[#211a17]"
    />
  );
}

function GoogleIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09Z" fill="#4285F4" />
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23Z" fill="#34A853" />
      <path d="M5.84 14.1c-.22-.66-.35-1.36-.35-2.1s.13-1.44.35-2.1V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l3.66-2.84Z" fill="#FBBC05" />
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84C6.71 7.3 9.14 5.38 12 5.38Z" fill="#EB4335" />
    </svg>
  );
}
