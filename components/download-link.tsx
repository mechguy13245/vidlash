"use client";

import { useRef, useState, type ReactNode } from "react";

// Keep a failed file request on the player. Browser-native links would save
// an error response as a file or replace the current page with the API error.
export default function DownloadLink({ href, className, children }: {
  href: string;
  className?: string;
  children: ReactNode;
}) {
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function download() {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setError("");
    try {
      const res = await fetch(href, { cache: "no-store", signal: AbortSignal.timeout(90000) });
      if (res.status === 404 || res.status === 410) {
        setError("File unavailable. Check My videos.");
        return;
      }
      const mime = res.headers.get("content-type")?.split(";")[0];
      const filename = res.headers.get("content-disposition")?.match(/filename="([^"]+)"/i)?.[1];
      if (res.status !== 200 || !filename || !["video/mp4", "text/plain", "text/vtt"].includes(mime ?? "")) {
        throw new Error();
      }
      const file = await res.blob();
      if (!file.size) throw new Error();
      const url = URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch {
      setError("Download failed. Try again.");
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  return (
    <>
      <a
        className={className}
        href={href}
        download
        aria-busy={pending}
        aria-disabled={pending}
        onClick={(event) => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          void download();
        }}
      >
        {pending ? "Downloading…" : children}
      </a>
      {error && <span className="block w-full text-sm text-[#a8172c]" role="alert">{error}</span>}
    </>
  );
}
