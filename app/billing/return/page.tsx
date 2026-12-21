import type { Metadata } from "next";
import Link from "next/link";
import Brand from "@/components/brand";
import CheckoutReturn from "@/components/billing/checkout-return";

export const metadata: Metadata = { title: "Your plan · VidLash", robots: { index: false, follow: false } };

/** Customers land here from the hosted checkout. The plan turns on once the payment is confirmed. */
export default async function BillingReturn({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const value = (key: string) => (typeof query[key] === "string" ? (query[key] as string) : null);
  return (
    <main className="page">
      <Link href="/" className="brand" aria-label="VidLash home"><Brand /></Link>
      <CheckoutReturn key={value("checkout")} checkoutId={value("checkout")} gatewayStatus={value("status")} />
    </main>
  );
}
