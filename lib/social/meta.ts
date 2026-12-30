import "server-only";
import { setTimeout as delay } from "node:timers/promises";
import { z } from "zod";
import { isDatabaseConfigured } from "@/lib/db/connection";
import { publicOrigin } from "@/lib/public-origin";
import { metaId, socialKey } from "./security";
import type { SocialPlatform } from "./types";

export class SocialError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

/** The provider explicitly rejected a request before publishing. */
export class MetaRejection extends SocialError {}

export function metaConfig(platform: SocialPlatform) {
  const prefix = platform === "instagram" ? "VIDLASH_INSTAGRAM" : "VIDLASH_FACEBOOK";
  const id = process.env[prefix + "_APP_ID"]?.trim();
  const secret = process.env[prefix + "_APP_SECRET"]?.trim();
  const version = process.env.VIDLASH_META_GRAPH_VERSION?.trim();
  const configId = platform === "instagram" ? process.env.VIDLASH_INSTAGRAM_CONFIG_ID?.trim() : undefined;
  if (process.env.VIDLASH_OFFLINE === "1" || !id || !secret || !version ||
      (platform === "instagram" && !metaId.safeParse(configId).success) ||
      !/^v\d+\.\d+$/.test(version) || !socialKey() || !isDatabaseConfigured() ||
      !publicOrigin.startsWith("https://")) return;
  return {
    id, secret, version, configId,
    redirect: publicOrigin + "/api/social/callback?platform=" + platform,
    graph: "https://graph.facebook.com/",
  };
}

export function authorizeUrl(platform: SocialPlatform, state: string) {
  const config = metaConfig(platform);
  if (!config) throw new SocialError(503, "This connection isn’t available yet.");
  const url = new URL("https://www.facebook.com/" + config.version + "/dialog/oauth");
  url.search = new URLSearchParams({
    client_id: config.id, redirect_uri: config.redirect, response_type: "code", state,
    ...(config.configId
      ? { config_id: config.configId, prompt: "login" }
      : { scope: "pages_show_list,pages_read_engagement,pages_manage_posts" }),
  }).toString();
  return url;
}

async function fetchMeta(url: string | URL, init?: RequestInit): Promise<unknown> {
  const response = await fetch(url, {
    ...init, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(15_000),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data || data.error) {
    if ([400, 401, 403, 422].includes(response.status) &&
        Number.isInteger(data?.error?.code) && !data.error.is_transient) {
      if (data.error.code === 190) throw new MetaRejection(409, "Reconnect this account and try again.");
      throw new MetaRejection(400, "Meta rejected the request. Check your permissions and try again.");
    }
    throw new SocialError(502, "Meta couldn’t complete the request. Check your connection and try again.");
  }
  return data;
}

function graph(platform: SocialPlatform, path: string, token: string, fields?: string, form?: Record<string, string>) {
  const config = metaConfig(platform);
  if (!config) throw new SocialError(503, "Publishing isn’t available yet.");
  const url = new URL(config.version + "/" + path, config.graph);
  if (fields) url.searchParams.set("fields", fields);
  return fetchMeta(url, {
    headers: { Authorization: "Bearer " + token },
    ...(form && { method: "POST", body: new URLSearchParams(form) }),
  });
}

const tokenResponse = z.object({ access_token: z.string().min(1), expires_in: z.number().optional() });
type RemoteAccount = { id: string; name: string; token: string; expires: string | null };

const paging = z.object({
  next: z.string().optional(),
  cursors: z.object({ after: z.string().optional() }).optional(),
}).optional();

async function discoverAccounts<T>(url: URL, token: string, schema: z.ZodType<T>,
  convert: (account: T) => RemoteAccount | undefined) {
  const pageSchema = z.object({ data: z.array(schema), paging });
  const found = new Map<string, RemoteAccount>();
  const cursors = new Set<string>();
  // Keep requests on the configured Graph host. Never follow a returned URL with our token.
  for (let index = 0; index < 20; index++) {
    const page = pageSchema.parse(await fetchMeta(url, { headers: { Authorization: "Bearer " + token } }));
    for (const row of page.data) {
      const account = convert(row);
      if (account) found.set(account.id, account);
    }
    const after = page.paging?.next && page.paging.cursors?.after;
    if (!after || cursors.has(after)) break;
    cursors.add(after);
    url.searchParams.set("after", after);
  }
  return [...found.values()];
}

export async function exchangeAccounts(platform: SocialPlatform, code: string): Promise<RemoteAccount[]> {
  const config = metaConfig(platform);
  if (!config) throw new SocialError(503, "This connection isn’t available yet.");
  const params = { client_id: config.id, client_secret: config.secret, redirect_uri: config.redirect, code };
  const url = new URL(config.version + "/oauth/access_token", config.graph);
  url.search = new URLSearchParams(params).toString();
  const short = tokenResponse.parse(await fetchMeta(url));
  if (platform === "instagram") {
    const assigned = new URL(config.version + "/me/assigned_instagram_accounts", config.graph);
    assigned.searchParams.set("fields", "id,username");
    const expires = short.expires_in && short.expires_in > 0
      ? new Date(Date.now() + 1000 * short.expires_in).toISOString() : null;
    return discoverAccounts(assigned, short.access_token, z.object({ id: metaId, username: z.string().min(1) }),
      account => ({ id: account.id, name: account.username, token: short.access_token, expires }));
  }
  url.search = new URLSearchParams({
    grant_type: "fb_exchange_token", client_id: config.id, client_secret: config.secret, fb_exchange_token: short.access_token,
  }).toString();
  const token = tokenResponse.parse(await fetchMeta(url));
  const accounts = new URL(config.version + "/me/accounts", config.graph);
  accounts.search = new URLSearchParams({ fields: "id,name,access_token,tasks", limit: "100" }).toString();
  return discoverAccounts(accounts, token.access_token, z.object({
    id: metaId, name: z.string(), access_token: z.string(), tasks: z.array(z.string()),
  }), page => {
    const canPublish = page.tasks.some(task =>
      ["CREATE_CONTENT", "MANAGE", "PROFILE_PLUS_CREATE_CONTENT", "PROFILE_PLUS_FULL_CONTROL"].includes(task));
    if (canPublish) return { id: page.id, name: page.name, token: page.access_token, expires: null };
  });
}

const reelId = z.object({ id: metaId });
export async function prepareReel(platform: SocialPlatform, account: string, token: string, video: string, caption: string) {
  if (platform === "facebook") {
    const draft = z.object({ video_id: metaId, upload_url: z.string().url() }).parse(
      await graph(platform, account + "/video_reels", token, undefined, { upload_phase: "start" }),
    );
    const upload = new URL(draft.upload_url);
    if (upload.origin !== "https://rupload.facebook.com" || upload.username || upload.password)
      throw new SocialError(502, "Facebook returned an unexpected upload destination.");
    z.object({ success: z.literal(true) }).parse(await fetchMeta(upload, {
      method: "POST", headers: { Authorization: "OAuth " + token, file_url: video },
    }));
    return draft.video_id;
  }
  const { id } = reelId.parse(await graph(platform, account + "/media", token, undefined, {
    media_type: "REELS", video_url: video, caption, share_to_feed: "true",
  }));
  for (let i = 0; i < 15; i++) {
    const { status_code } = z.object({ status_code: z.string() }).parse(await graph(platform, id, token, "status_code"));
    if (status_code === "FINISHED") return id;
    if (status_code !== "IN_PROGRESS") break;
    await delay(4_000);
  }
  throw new SocialError(502, "Instagram couldn’t prepare this video. Try again or download it.");
}

export async function submitReel(platform: SocialPlatform, account: string, token: string, draft: string, caption: string) {
  if (platform === "facebook") {
    z.object({ success: z.literal(true) }).parse(await graph(platform, account + "/video_reels", token, undefined, {
      upload_phase: "finish", video_state: "PUBLISHED", video_id: draft, description: caption,
    }));
    return draft;
  }
  return reelId.parse(await graph(platform, account + "/media_publish", token, undefined, { creation_id: draft })).id;
}

export async function reelLink(platform: SocialPlatform, id: string, token: string) {
  const result = z.object({ permalink: z.string().optional(), permalink_url: z.string().optional(),
    status: z.object({ video_status: z.string().optional(), publishing_phase: z.object({ status: z.string() }).optional() }).optional(),
  }).parse(await graph(platform, id, token, platform === "instagram" ? "permalink" : "permalink_url,status"));
  if (platform === "facebook" && [result.status?.video_status, result.status?.publishing_phase?.status]
    .some(status => status === "error" || status === "failed"))
    throw new SocialError(422, "Facebook couldn’t publish this video.");
  if (platform === "facebook" && result.status?.publishing_phase?.status !== "complete") return;
  const value = result.permalink ?? result.permalink_url ?? (platform === "facebook" ? "https://www.facebook.com/reel/" + id : undefined);
  if (!value || !URL.canParse(value, "https://www.facebook.com")) return;
  const url = new URL(value, "https://www.facebook.com");
  const host = platform === "instagram" ? "instagram.com" : "facebook.com";
  if (url.protocol === "https:" && !url.username && !url.password &&
      (url.hostname === host || url.hostname === "www." + host)) return url.toString();
}
