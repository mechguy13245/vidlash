import AuthSectionTwo from "@/components/ui/auth-section-2";
import { cleanTopic } from "@/lib/pending-topic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ message?: string; topic?: string }>;
}) {
  const { message, topic } = await searchParams;
  return <AuthSectionTwo mode="signin" message={message} topic={cleanTopic(topic)} />;
}
