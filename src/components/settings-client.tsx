"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Loader2, Lock, Trash2, UserRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function SettingsClient({
  user,
}: {
  user: { name: string; email: string; plan: string };
}) {
  const router = useRouter();
  const [savingName, setSavingName] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmText, setConfirmText] = useState("");

  async function saveName(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavingName(true);
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: form.get("name") }),
      });
      const data = await response.json();
      if (!response.ok) {
        toast.error(data?.error ?? "Enregistrement impossible.");
        return;
      }
      toast.success("Nom mis à jour.");
      router.refresh();
    } catch {
      toast.error("Erreur réseau.");
    } finally {
      setSavingName(false);
    }
  }

  async function savePassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setSavingPassword(true);
    const form = new FormData(formElement);
    try {
      const response = await fetch("/api/settings/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: form.get("currentPassword"),
          newPassword: form.get("newPassword"),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        toast.error(data?.error ?? "Changement impossible.");
        return;
      }
      toast.success("Mot de passe mis à jour.");
      formElement.reset();
    } catch {
      toast.error("Erreur réseau.");
    } finally {
      setSavingPassword(false);
    }
  }

  async function deleteAccount() {
    if (confirmText !== "SUPPRIMER") {
      toast.error('Tapez "SUPPRIMER" pour confirmer.');
      return;
    }
    setDeleting(true);
    try {
      const response = await fetch("/api/settings", { method: "DELETE" });
      if (!response.ok) {
        const data = await response.json();
        toast.error(data?.error ?? "Suppression impossible.");
        return;
      }
      toast.success("Compte supprimé.");
      router.push("/");
      router.refresh();
    } catch {
      toast.error("Erreur réseau.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-sm">
            <UserRound className="h-4 w-4 text-violet-300" />
            Profil
          </CardTitle>
          <CardDescription>Votre nom visible dans l'application.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={saveName} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1 space-y-2">
              <Label htmlFor="name">Nom</Label>
              <Input id="name" name="name" defaultValue={user.name} required minLength={2} maxLength={60} />
            </div>
            <div className="flex-1 space-y-2">
              <Label htmlFor="email">E-mail</Label>
              <Input id="email" value={user.email} disabled />
            </div>
            <Button type="submit" disabled={savingName}>
              {savingName && <Loader2 className="h-4 w-4 animate-spin" />}
              Enregistrer
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-sm">
            <Lock className="h-4 w-4 text-violet-300" />
            Mot de passe
          </CardTitle>
          <CardDescription>
            Hash bcrypt (coût 12). Déconnectez les autres sessions en cas de doute.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={savePassword} className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="currentPassword">Mot de passe actuel</Label>
              <Input
                id="currentPassword"
                name="currentPassword"
                type="password"
                autoComplete="current-password"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="newPassword">Nouveau mot de passe</Label>
              <Input
                id="newPassword"
                name="newPassword"
                type="password"
                autoComplete="new-password"
                required
                minLength={10}
              />
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" variant="secondary" disabled={savingPassword}>
                {savingPassword && <Loader2 className="h-4 w-4 animate-spin" />}
                Changer le mot de passe
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-sm">
            <Download className="h-4 w-4 text-violet-300" />
            Vos données (RGPD)
          </CardTitle>
          <CardDescription>
            Exportez l'ensemble de vos données au format JSON, sans tokens.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild variant="secondary">
            <a href="/api/settings/export" download>
              <Download className="h-4 w-4" />
              Télécharger mes données
            </a>
          </Button>
        </CardContent>
      </Card>

      <Card className="border-red-500/25 bg-red-500/[0.04]">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-sm text-red-200">
            <Trash2 className="h-4 w-4" />
            Supprimer le compte
          </CardTitle>
          <CardDescription>
            Suppression définitive du compte, des connexions et de l'historique.
            Action irréversible.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-2">
            <Label htmlFor="confirm">Tapez « SUPPRIMER » pour confirmer</Label>
            <Input
              id="confirm"
              value={confirmText}
              onChange={(event) => setConfirmText(event.target.value)}
              placeholder="SUPPRIMER"
            />
          </div>
          <Button
            variant="destructive"
            onClick={deleteAccount}
            disabled={deleting || confirmText !== "SUPPRIMER"}
          >
            {deleting && <Loader2 className="h-4 w-4 animate-spin" />}
            Supprimer définitivement mon compte
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
