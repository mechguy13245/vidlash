"use client";

import { useState, useTransition } from "react";
import type { Profile } from "@/lib/db/schema";
import Avatar from "./avatar";
import { updateProfile } from "./actions";

export default function AccountForm({
  email,
  userId,
  profile,
  databaseReady,
}: {
  email: string;
  userId: string;
  profile: Profile | null;
  databaseReady: boolean;
}) {
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatarUrl ?? "");
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();

  function save(form: FormData) {
    setMessage("");
    startTransition(async () => {
      const result = await updateProfile(form);
      setMessage(result.error ?? result.success ?? "");
    });
  }

  return (
    <>
      <form className="form-widget" action={save}>
        <Avatar
          uid={userId}
          url={avatarUrl || null}
          size={120}
          onUpload={setAvatarUrl}
          disabled={!databaseReady || pending}
        />
        <input type="hidden" name="avatarUrl" value={avatarUrl} />
        <label htmlFor="email">Email</label>
        <input id="email" type="email" value={email} disabled />
        <label htmlFor="fullName">Full name</label>
        <input
          id="fullName"
          name="fullName"
          autoComplete="name"
          defaultValue={profile?.fullName ?? ""}
          maxLength={120}
        />
        <label htmlFor="username">Username</label>
        <input
          id="username"
          name="username"
          autoComplete="username"
          defaultValue={profile?.username ?? ""}
          pattern="[a-zA-Z0-9_]{3,40}"
        />
        <label htmlFor="website">Website</label>
        <input
          id="website"
          name="website"
          type="url"
          defaultValue={profile?.website ?? ""}
          placeholder="https://"
        />
        <button type="submit" disabled={pending || !databaseReady}>
          {pending ? "Saving…" : "Save profile"}
        </button>
        <p role="status" aria-live="polite">
          {message}
        </p>
      </form>
      <form action="/auth/signout" method="post">
        <button type="submit" className="secondary">
          Sign out
        </button>
      </form>
    </>
  );
}
