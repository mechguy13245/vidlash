import "server-only";
import { cookies } from "next/headers";
import { createHash, randomBytes } from "node:crypto";

const session = "vidlash-library";

export async function existingLibraryId() {
  const key = (await cookies()).get(session)?.value;
  return key && /^[a-f0-9]{64}$/.test(key) ? createHash("sha256").update(key).digest("hex") : null;
}

export async function libraryId() {
  const jar = await cookies();
  let key = jar.get(session)?.value;
  if (!key || !/^[a-f0-9]{64}$/.test(key)) {
    key = randomBytes(32).toString("hex");
    jar.set(session, key, {
      maxAge: 30 * 86400,
      httpOnly: true,
      sameSite: "strict",
      path: "/",
      secure: process.env.NEXT_PUBLIC_SITE_URL?.startsWith("https://") === true,
    });
  }
  return createHash("sha256").update(key).digest("hex");
}

/** Explicit sign-out must also end access to the separate browser library. */
export async function clearLibrarySession() {
  const jar = await cookies();
  jar.delete(session);
}
