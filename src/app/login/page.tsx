import { redirect } from "next/navigation";
import { AuthForm } from "@/components/AuthForm";
import { createClient } from "@/lib/supabase/server";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    redirect("/");
  }

  const params = await searchParams;
  const errorMessage =
    params.error === "auth_confirm_failed"
      ? "Confirmation link expired or invalid. Please sign in or request a new link."
      : null;

  return <AuthForm mode="login" initialError={errorMessage} />;
}
