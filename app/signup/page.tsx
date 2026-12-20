import type { Metadata } from "next";
import AuthSectionTwo from "@/components/ui/auth-section-2";
import { cleanTopic } from "@/lib/pending-topic";

export const metadata: Metadata = { title: "Create account" };

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ message?: string; topic?: string }>;
}) {
  const { message, topic } = await searchParams;
  return <AuthSectionTwo mode="signup" message={message} topic={cleanTopic(topic)} />;
}
