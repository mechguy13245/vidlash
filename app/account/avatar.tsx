"use client";

import { useEffect, useState, type ChangeEvent } from "react";
import Image from "next/image";
import { createClient } from "@/lib/supabase/client";

export default function Avatar({
  uid,
  url,
  size,
  onUpload,
  disabled,
}: {
  uid: string;
  url: string | null;
  size: number;
  onUpload: (url: string) => void;
  disabled: boolean;
}) {
  const [supabase] = useState(createClient);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    if (!url) return;

    async function downloadImage() {
      const { data, error } = await supabase.storage
        .from("avatars")
        .download(url!);
      if (!active) return;
      if (error) {
        setError("Unable to load your avatar.");
        return;
      }
      objectUrl = URL.createObjectURL(data);
      setAvatarUrl(objectUrl);
    }

    void downloadImage().catch(() => { if (active) setError("Couldn’t load your photo."); });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [url, supabase]);

  async function uploadAvatar(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    if (!file) return;
    event.currentTarget.value = "";
    const extensions: Record<string, string> = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
    };
    if (!extensions[file.type] || !file.size || file.size > 2 * 1024 * 1024) {
      setError("Choose a JPG, PNG, or WebP image under 2 MB.");
      return;
    }
    setError("");
    setUploading(true);
    try {
      const path =
        uid + "/" + crypto.randomUUID() + "." + extensions[file.type];
      const { error } = await supabase.storage
        .from("avatars")
        .upload(path, file, { contentType: file.type });
      if (error) throw error;
      onUpload(path);
    } catch {
      setError(
        "Couldn’t upload the photo. Check your connection and retry.",
      );
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="avatar-picker">
      {avatarUrl && url ? (
        <Image
          width={size}
          height={size}
          src={avatarUrl}
          unoptimized
          alt="Your profile avatar"
          className="avatar"
        />
      ) : (
        <div
          className="avatar avatar-placeholder"
          style={{ width: size, height: size }}
          aria-label="No avatar selected"
        />
      )}
      <label htmlFor="avatar">Profile photo</label>
      <input
        id="avatar"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={uploadAvatar}
        disabled={disabled || uploading}
      />
      <p className="help">
        JPG, PNG, or WebP, up to 2 MB. Save your profile to keep the photo.
      </p>
      <p role="status">{uploading ? "Uploading…" : error}</p>
    </div>
  );
}
