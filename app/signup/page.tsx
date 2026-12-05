import AuthSectionTwo from "@/components/ui/auth-section-2";

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ message?: string }>;
}) {
  const { message } = await searchParams;
  return <AuthSectionTwo mode="signup" message={message} />;
}
