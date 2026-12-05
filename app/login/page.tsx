import AuthSectionTwo from "@/components/ui/auth-section-2";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ message?: string }>;
}) {
  const { message } = await searchParams;
  return <AuthSectionTwo mode="signin" message={message} />;
}
