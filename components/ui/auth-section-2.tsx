"use client";

/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { login, signInWithGoogle, signup } from "@/app/login/actions";
import { poster } from "@/lib/showcase";

// Frames from the team's own example Shorts (Cloudinary), standing in for generated scenes.
const images = [
  poster("6fNRT8J063A", 480, 600, 3),
  poster("5S0woo3yfyg", 480, 360, 3),
  poster("MIMeRFku8RA", 720, 360, 1),
  poster("uSZt-kEO3a0", 480, 360, 3),
];

// Each prompt describes the scene shown in the matching image tile.
const prompts = [
  {
    topic: "how photosynthesis works",
    rest: "taught by a futuristic gadget cat · ELI5 · 30 seconds · bold pop captions",
  },
  {
    topic: "how the internet actually reaches you",
    rest: "taught by a sarcastic suburban dad · funny · 60 seconds · hormozi captions",
  },
  {
    topic: "how GPS finds your phone",
    rest: "taught by a wise tech wizard · fast tech · 30 seconds · minimal captions",
  },
  {
    topic: "the water cycle",
    rest: "taught by a brooding rooftop vigilante · story · 60 seconds · bold pop captions",
  },
];

export type AuthMode = "signin" | "signup";

export default function AuthSectionTwo({
  mode = "signup",
  message,
}: {
  mode?: AuthMode;
  message?: string;
}) {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setActiveIndex((current) => (current + 1) % images.length);
    }, 2600);
    return () => window.clearInterval(interval);
  }, []);

  return (
    <section className="min-h-screen bg-[#faf7f2] p-3 text-[#211a17] antialiased [font-synthesis:none]">
      <div className="grid min-h-[calc(100vh-1.5rem)] gap-6 lg:grid-cols-[0.94fr_1.06fr]">
        <div className="hidden justify-center overflow-hidden rounded-md bg-[#211a17] px-7 py-12 text-white sm:px-10 lg:flex lg:py-20 xl:py-24">
          <div className="flex w-full max-w-[500px] flex-col items-center">
            <Link
              href="/"
              className="flex items-center gap-2 text-2xl tracking-tight text-white [font-family:var(--display)]"
            >
              VIDLASH<span className="text-[#c8203a]">✳</span>
            </Link>

            <div className="relative mt-8 grid w-full grid-cols-[1.55fr_1fr] gap-2 rounded-md">
              <div className="pointer-events-none absolute inset-x-0 top-0 z-20 h-20 bg-gradient-to-b from-[#211a17] to-transparent" />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-24 bg-gradient-to-t from-[#211a17] to-transparent" />
              <ImageTile src={images[0]} active={activeIndex === 0} className="row-span-2 h-[250px]" />
              <ImageTile src={images[1]} active={activeIndex === 1} className="h-[121px]" />
              <ImageTile src={images[3]} active={activeIndex === 3} className="h-[121px]" />
              <ImageTile src={images[2]} active={activeIndex === 2} className="col-span-2 h-[120px]" />
            </div>

            <div className="mt-6 w-full rounded-[10px] border border-dashed border-white/15 px-5 py-4">
              <div className="flex items-end gap-4">
                <p className="m-0 line-clamp-4 flex-1 text-xs leading-4 text-white/45">
                  <span className="font-semibold text-white">/explain</span>{" "}
                  <span className="text-white/80">{prompts[activeIndex].topic}</span>,{" "}
                  {prompts[activeIndex].rest}
                </p>
                <span
                  aria-hidden="true"
                  className="grid size-8 shrink-0 place-items-center rounded-full bg-[#c8203a] text-white"
                >
                  <ArrowRight className="size-4" />
                </span>
              </div>
            </div>

            <p className="m-0 mt-7 max-w-[320px] text-center text-2xl leading-tight text-white [font-family:var(--display)]">
              TEACH ANYTHING.
              <br />
              <span className="text-[#ead0c9]">GET WATCHED.</span>
            </p>

            <div className="mt-auto flex gap-2 pb-8 pt-8">
              {prompts.map((_, index) => (
                <button
                  key={index}
                  type="button"
                  onClick={() => setActiveIndex(index)}
                  className={
                    activeIndex === index
                      ? "h-1 w-10 rounded-full bg-white p-0"
                      : "h-1 w-4 rounded-full bg-white/35 p-0"
                  }
                  aria-label={`Show example ${index + 1}`}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-center px-6 py-12 sm:px-10 lg:px-14 xl:px-20">
          <AuthForm mode={mode} message={message} />
        </div>
      </div>
    </section>
  );
}

function ImageTile({
  src,
  active,
  className,
}: {
  src: string;
  active: boolean;
  className: string;
}) {
  return (
    <div className={`${className} relative overflow-visible rounded-md ${active ? "z-10" : "z-0"}`}>
      <img
        src={src}
        alt=""
        className={`h-full w-full rounded-md object-cover transition-opacity duration-700 ${active ? "opacity-100" : "opacity-40"}`}
      />
      <FocusCorners active={active} />
    </div>
  );
}

function FocusCorners({ active }: { active: boolean }) {
  const baseClass = `pointer-events-none absolute h-4 w-4 border-white/60 transition-all duration-500 ease-out ${active ? "translate-x-0 translate-y-0 opacity-100" : "opacity-0"}`;
  return (
    <>
      <div className={`${baseClass} -left-2 -top-2 border-l border-t ${active ? "" : "-translate-x-2 -translate-y-2"}`} />
      <div className={`${baseClass} -right-2 -top-2 border-r border-t ${active ? "" : "translate-x-2 -translate-y-2"}`} />
      <div className={`${baseClass} -bottom-2 -left-2 border-b border-l ${active ? "" : "-translate-x-2 translate-y-2"}`} />
      <div className={`${baseClass} -bottom-2 -right-2 border-b border-r ${active ? "" : "translate-x-2 translate-y-2"}`} />
    </>
  );
}

function AuthForm({ mode, message }: { mode: AuthMode; message?: string }) {
  const signingUp = mode === "signup";
  return (
    <div className="mx-auto w-full max-w-[500px] text-center">
      <Link
        href="/"
        className="mb-8 inline-flex items-center gap-1 text-xl text-[#211a17] [font-family:var(--display)] lg:hidden"
      >
        VIDLASH<span className="text-[#c8203a]">✳</span>
      </Link>
      <h1 className="m-0 text-3xl font-medium tracking-[-0.04em] sm:text-4xl lg:text-[42px] lg:leading-[1.05]">
        {signingUp ? "Create an account" : "Welcome back"}
      </h1>
      <p className="m-0 mt-3 text-sm text-[#786b63]">
        {signingUp ? "Your first explainer is a few clicks away." : "Sign in to keep making explainers."}
      </p>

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

      <form className="flex flex-col gap-5 text-left">
        {signingUp && (
          <div className="grid gap-5 sm:grid-cols-2">
            <FieldBox label="First name" name="firstName" autoComplete="given-name" />
            <FieldBox label="Last name" name="lastName" autoComplete="family-name" />
          </div>
        )}
        <FieldBox label="Email" name="email" type="email" autoComplete="email" required />
        <FieldBox
          label="Password"
          name="password"
          type="password"
          autoComplete={signingUp ? "new-password" : "current-password"}
          required
          minLength={signingUp ? 8 : undefined}
        />

        {signingUp && (
          <div className="flex flex-col gap-3 pt-2 text-xs leading-4 text-black/45 sm:text-[13px]">
            <CheckboxLine name="terms" required>
              I agree to the VidLash Terms of Service and Privacy Policy.
            </CheckboxLine>
          </div>
        )}

        {message && (
          <p role="status" className="m-0 rounded-[8px] bg-[#f4e6df] px-4 py-3 text-sm text-[#211a17]">
            {message}
          </p>
        )}

        <button
          formAction={signingUp ? signup : login}
          className="mt-4 flex h-12 w-full items-center justify-center rounded-[10px] border border-[#211a17] bg-[#c8203a] text-lg font-medium text-white transition-colors hover:bg-[#a91a30]"
        >
          {signingUp ? "Create account" : "Sign in"}
        </button>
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
  const [value, setValue] = useState("");
  return (
    <label className="m-0 flex h-11 cursor-text items-center justify-between gap-4 rounded-[8px] border border-black/20 bg-white px-4 text-base leading-none focus-within:border-[#211a17]">
      <input
        type={type}
        name={name}
        value={value}
        aria-label={label}
        autoComplete={autoComplete}
        required={required}
        minLength={minLength}
        onChange={(event) => setValue(event.target.value)}
        className="m-0 h-full w-auto min-w-0 flex-1 truncate rounded-none border-0 bg-transparent p-0 text-[#211a17] shadow-none outline-none focus:shadow-none"
      />
      {!value && <span className="pointer-events-none shrink-0 text-black/45">{label}</span>}
    </label>
  );
}

function CheckboxLine({
  children,
  name,
  required,
}: {
  children: ReactNode;
  name: string;
  required?: boolean;
}) {
  return (
    <label className="m-0 flex items-start gap-3 text-xs font-normal text-black/55">
      <span className="relative mt-0.5 size-3 shrink-0">
        <input
          type="checkbox"
          name={name}
          required={required}
          className="peer m-0 size-full appearance-none rounded-[2px] border border-black/25 bg-white p-0 checked:border-[#211a17] checked:bg-[#211a17]"
        />
        <svg
          viewBox="0 0 12 12"
          className="pointer-events-none absolute inset-0 hidden size-full p-px text-white peer-checked:block"
          fill="none"
          aria-hidden="true"
        >
          <path d="M3 6.2 5 8.1 9 3.9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <span>{children}</span>
    </label>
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
