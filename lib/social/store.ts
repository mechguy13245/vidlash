import "server-only";
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { exportCost } from "@/lib/billing/pricing";
import { getDatabase } from "@/lib/db";
import { SocialError } from "./meta";
import { seal, unseal } from "./security";
import type { Publication, SocialAccount, SocialPlatform } from "./types";

const cost = exportCost("video.mp4");
const database = getDatabase;
type Connection = { platform: SocialPlatform; account_id: string; name: string; token: string; expired: boolean };
type Posted = Publication & { id: string; lesson_id: string; remote_id: string | null; updated_at: Date | string };
const purpose = (owner: string, platform: SocialPlatform, id: string) => `connection:${owner}:${platform}:${id}`;

export async function saveConnections(owner: string, platform: SocialPlatform, accounts: {
  id: string; name: string; token: string; expires: string | null;
}[]) {
  await database().transaction(async tx => {
    for (const account of accounts) {
      await tx.execute(sql`INSERT INTO vidlash.social_connections(owner,platform,account_id,name,token,expires_at)
        VALUES (${owner}::uuid,${platform},${account.id},${account.name.slice(0,120)},
          ${seal(account.token, purpose(owner, platform, account.id))},${account.expires}::timestamptz)
        ON CONFLICT (owner,platform,account_id) DO UPDATE SET
          name=excluded.name,token=excluded.token,expires_at=excluded.expires_at`);
    }
  });
}

export async function connections(owner: string): Promise<SocialAccount[]> {
  const rows = await database().execute<Omit<Connection, "token">>(sql`SELECT platform,account_id,name,
    coalesce(expires_at<=now(),false) AS expired FROM vidlash.social_connections
    WHERE owner=${owner}::uuid ORDER BY platform,name,account_id`);
  return rows.map(row => ({ platform: row.platform, id: row.account_id, name: row.name, reconnect: row.expired }));
}

export async function disconnect(owner: string, platform: SocialPlatform, account: string) {
  await database().execute(sql`DELETE FROM vidlash.social_connections
    WHERE owner=${owner}::uuid AND platform=${platform} AND account_id=${account}`);
}

export async function connectionToken(owner: string, platform: SocialPlatform, account: string) {
  const [row] = await database().execute<Pick<Connection, "token">>(sql`SELECT token FROM vidlash.social_connections
    WHERE owner=${owner}::uuid AND platform=${platform} AND account_id=${account}
    AND (expires_at IS NULL OR expires_at>now())`);
  if (!row) throw new SocialError(409, "Connect this account before publishing.");
  return unseal(row.token, purpose(owner, platform, account));
}

export function publicPost({ platform, account_id, state, url, updated_at }: Posted): Publication {
  return { platform, account_id, state, url, retryable: state === "preparing" && Date.now() - new Date(updated_at).getTime() > 300_000 };
}

export function publications(owner: string, lesson: string) {
  return database().execute<Posted>(sql`SELECT * FROM vidlash.social_publications
    WHERE owner=${owner}::uuid AND lesson_id=${lesson}::uuid`);
}

/** Use the same wallet lock as downloads, so concurrent publishing cannot overdraw credits. */
export async function reservePublication(owner: string, lesson: string, platform: SocialPlatform, account: string) {
  return database().transaction(async tx => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${owner}))`);
    const [previous] = await tx.execute<Posted & { stale: boolean }>(sql`SELECT *,updated_at<now()-interval '5 minutes' AS stale
      FROM vidlash.social_publications WHERE owner=${owner}::uuid AND lesson_id=${lesson}::uuid
      AND platform=${platform} AND account_id=${account}`);
    if (previous && previous.state !== "failed") {
      if (previous.state !== "preparing" || !previous.stale) return { post: previous, start: false };
      await tx.execute(sql`INSERT INTO public.credit_ledger(user_id,delta,kind,reason,idempotency_key)
        VALUES (${owner},${cost},'refund','Unfinished publish',${"publish-refund:" + previous.id})
        ON CONFLICT (idempotency_key) DO NOTHING`);
    }
    const [wallet] = await tx.execute<{ balance: number }>(sql`SELECT coalesce(sum(delta),0)::int AS balance
      FROM public.credit_ledger WHERE user_id=${owner}`);
    if (wallet.balance < cost) throw new SocialError(402, `Publishing needs ${cost} credits. You have ${wallet.balance}.`);
    const id = randomUUID();
    await tx.execute(sql`INSERT INTO public.credit_ledger(user_id,delta,kind,reason,idempotency_key)
      VALUES (${owner},${-cost},'spend','Publish video',${"publish:" + id})`);
    const [post] = await tx.execute<Posted>(sql`INSERT INTO vidlash.social_publications(owner,lesson_id,platform,account_id,id,state)
      VALUES (${owner}::uuid,${lesson}::uuid,${platform},${account},${id}::uuid,'preparing')
      ON CONFLICT (owner,lesson_id,platform,account_id) DO UPDATE SET
        id=excluded.id,state='preparing',remote_id=NULL,url=NULL,updated_at=now()
      RETURNING *`);
    return { post, start: true };
  });
}

export function markSubmitted(owner: string, id: string) {
  return database().execute<Posted>(sql`UPDATE vidlash.social_publications SET state='submitted',updated_at=now()
    WHERE owner=${owner}::uuid AND id=${id}::uuid AND state='preparing' RETURNING *`);
}

export function saveRemotePost(owner: string, id: string, remote: string, state: "submitted" | "published", url?: string) {
  return database().execute<Posted>(sql`UPDATE vidlash.social_publications SET state=${state},remote_id=${remote},
    url=${url ?? null},updated_at=now() WHERE owner=${owner}::uuid AND id=${id}::uuid
    AND state IN ('submitted','published') RETURNING *`);
}

export async function refundPreparation(owner: string, id: string, expected: "preparing" | "submitted" = "preparing") {
  await database().transaction(async tx => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${owner}))`);
    const [post] = await tx.execute(sql`UPDATE vidlash.social_publications SET state='failed',updated_at=now()
      WHERE owner=${owner}::uuid AND id=${id}::uuid AND state=${expected} RETURNING id`);
    if (post) await tx.execute(sql`INSERT INTO public.credit_ledger(user_id,delta,kind,reason,idempotency_key)
      VALUES (${owner},${cost},'refund','Unfinished publish',${"publish-refund:" + id})
      ON CONFLICT (idempotency_key) DO NOTHING`);
  });
}
