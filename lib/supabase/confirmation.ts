import type { EmailOtpType, SupabaseClient } from "@supabase/supabase-js";

const types = new Set<EmailOtpType>(["signup", "invite", "magiclink", "recovery", "email_change", "email"]);

// Support existing token-hash emails and standard links returning a PKCE code.
export async function confirmEmail(
  query: URLSearchParams,
  auth: Pick<SupabaseClient["auth"], "verifyOtp" | "exchangeCodeForSession">,
) {
  if (query.has("error") || query.has("error_code")) return false;
  for (const field of ["code", "token_hash", "type"]) {
    if (query.getAll(field).length > 1) return false;
  }
  const code = query.get("code");
  const hash = query.get("token_hash");
  const type = query.get("type") as EmailOtpType | null;
  if (code && !query.has("token_hash")) return !(await auth.exchangeCodeForSession(code)).error;
  if (hash && !query.has("code") && type && types.has(type)) {
    return !(await auth.verifyOtp({ type, token_hash: hash })).error;
  }
  return false;
}
