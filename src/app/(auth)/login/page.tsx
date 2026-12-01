import type { Metadata } from "next";
import { AuthShell } from "@/components/auth-shell";
import { AuthForm } from "@/components/auth-form";

export const metadata: Metadata = { title: "Connexion" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  return (
    <AuthShell
      title="Connexion"
      subtitle="Accédez à votre espace de transfert musical."
      footer="Vos tokens de plateforme restent chiffrés et privés."
    >
      <AuthForm mode="login" next={next} />
    </AuthShell>
  );
}
