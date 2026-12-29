import { readUserAccount } from "@/lib/server/account-snapshot";
import { CreditsView } from "./credits-view";

export const metadata = { title: "Buy credits · VidLash", robots: { index: false, follow: false } };

export default async function CreditsPage() {
  return <CreditsView account={await readUserAccount()} />;
}
