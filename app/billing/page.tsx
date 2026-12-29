import { readUserAccount } from "@/lib/server/account-snapshot";
import { BillingView } from "./billing-view";

export const metadata = { title: "Billing · VidLash", robots: { index: false, follow: false } };

export default async function Billing({ searchParams }: { searchParams: Promise<{ plan?: string }> }) {
  const [{ plan }, account] = await Promise.all([searchParams, readUserAccount()]);
  return <BillingView account={account} selected={typeof plan === "string" ? plan : ""} />;
}
