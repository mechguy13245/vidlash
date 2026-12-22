import { BillingView } from "./billing-view";

export const metadata = { title: "Billing · VidLash", robots: { index: false, follow: false } };
export default function Billing(props: { searchParams: Promise<{ plan?: string }> }) {
  return <BillingView {...props} />;
}
