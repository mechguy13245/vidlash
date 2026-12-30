import { z } from "zod";
import { publicOrigin } from "@/lib/public-origin";
import { getOwnerId } from "@/lib/server/auth";
import { parseBody } from "@/lib/server/http";
import { subscription } from "@/lib/server/subscriptions";
import { ownedArtifacts } from "@/lib/lessons/jobs-postgres";
import { metaConfig, MetaRejection, prepareReel, reelLink, SocialError, submitReel } from "@/lib/social/meta";
import { mediaTicket, metaId, videoId } from "@/lib/social/security";
import { socialPlatforms } from "@/lib/social/types";
import {
  connections, connectionToken, disconnect, markSubmitted, publicPost, publications,
  refundPreparation, reservePublication, saveRemotePost,
} from "@/lib/social/store";

export const maxDuration = 300;

const platform = z.enum(socialPlatforms);
const body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("disconnect"), platform, account: metaId }).strict(),
  z.object({ action: z.literal("publish"), platform, account: metaId, lesson: videoId, caption: z.string().trim().max(2200) }).strict(),
]);
const reply = (value: unknown, status = 200) => Response.json(value, { status, headers: { "Cache-Control": "private, no-store" } });
const failure = (error: unknown) => error instanceof SocialError ? reply({ error: error.message }, error.status)
  : reply({ error: "Publishing is temporarily unavailable." }, 503);
const enabled = () => socialPlatforms.filter(p => !!metaConfig(p));

export async function GET(request: Request) {
  const available = enabled();
  if (!available.length) return reply({ available, accounts: [], posts: [] });
  const owner = await getOwnerId();
  if (!owner) return reply({ error: "Sign in to connect an account." }, 401);
  try {
    const lesson = videoId.safeParse(new URL(request.url).searchParams.get("lesson"));
    const posts = lesson.success ? await publications(owner, lesson.data) : [];
    if (new URL(request.url).searchParams.get("check") === "1") {
      const query = new URL(request.url).searchParams;
      const post = posts.find(p => p.platform === query.get("platform") && p.account_id === query.get("account") &&
        p.remote_id && !p.url && (p.state === "submitted" || p.state === "published"));
      if (post?.remote_id && metaConfig(post.platform)) {
        try {
          const token = await connectionToken(owner, post.platform, post.account_id);
          const url = await reelLink(post.platform, post.remote_id, token);
          if (url) Object.assign(post, (await saveRemotePost(owner, post.id, post.remote_id, "published", url))[0]);
        } catch (error) {
          if (error instanceof SocialError && error.status === 422) {
            await refundPreparation(owner, post.id, "submitted");
            if (post.state === "submitted") post.state = "failed";
          }
        }
      }
    }
    return reply({ available, accounts: await connections(owner), posts: posts.map(publicPost) });
  } catch (error) { return failure(error); }
}

export async function POST(request: Request) {
  const owner = await getOwnerId();
  if (!owner) return reply({ error: "Sign in to manage publishing." }, 401);
  const parsed = await parseBody(request, body);
  if (parsed.error) return parsed.error;
  const data = parsed.data;
  try {
    if (!metaConfig(data.platform)) throw new SocialError(503, "This connection isn’t available yet.");
    if (data.action === "disconnect") {
      await disconnect(owner, data.platform, data.account);
      return reply({ ok: true });
    }
    if (!await subscription(owner)) throw new SocialError(402, "A paid plan is required to publish.");
    try { await ownedArtifacts(owner, data.lesson); }
    catch { throw new SocialError(404, "This video is no longer available to publish."); }
    const token = await connectionToken(owner, data.platform, data.account);
    const { post, start } = await reservePublication(owner, data.lesson, data.platform, data.account);
    if (!start) return reply({ post: publicPost(post) });
    let submitted = false;
    try {
      const video = publicOrigin + "/api/social/media/" + mediaTicket(owner, data.lesson);
      const draft = await prepareReel(data.platform, data.account, token, video, data.caption);
      if (!await subscription(owner)) throw new SocialError(402, "Renew your plan to publish.");
      // Re-check access after preparation in case the video or connection was removed.
      await ownedArtifacts(owner, data.lesson);
      const currentToken = await connectionToken(owner, data.platform, data.account);
      const [pending] = await markSubmitted(owner, post.id);
      if (!pending) throw new SocialError(409, "This publish request expired. Try again.");
      submitted = true;
      const remote = await submitReel(data.platform, data.account, currentToken, draft, data.caption);
      const state = data.platform === "instagram" ? "published" : "submitted";
      const [saved] = await saveRemotePost(owner, post.id, remote, state);
      const url = await reelLink(data.platform, remote, currentToken).catch(() => undefined);
      if (url) return reply({ post: publicPost((await saveRemotePost(owner, post.id, remote, "published", url))[0]) });
      return reply({ post: publicPost(saved) });
    } catch (error) {
      if (submitted && error instanceof MetaRejection) {
        await refundPreparation(owner, post.id, "submitted");
        throw error;
      }
      // A lost reply after the publish call might mean Meta posted it. Keep
      // the reservation and never issue a second publish automatically.
      if (submitted) return reply({ post: publicPost({ ...post, state: "submitted" }) }, 202);
      await refundPreparation(owner, post.id);
      throw error;
    }
  } catch (error) { return failure(error); }
}
