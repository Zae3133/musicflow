import type { Metadata } from "next";
import { AuthShell } from "@/components/auth-shell";
import { AuthForm } from "@/components/auth-form";

export const metadata: Metadata = { title: "Inscription" };

export default function RegisterPage() {
  return (
    <AuthShell
      title="Créer un compte"
      subtitle="Commencez avec 3 transferts offerts, sans carte bancaire."
      footer="En créant un compte, vous acceptez un traitement conforme au RGPD."
    >
      <AuthForm mode="register" />
    </AuthShell>
  );
}
