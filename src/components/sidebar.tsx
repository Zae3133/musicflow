"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeftRight,
  CreditCard,
  History,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  Plug,
  Settings,
  X,
} from "lucide-react";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { SafeUser } from "@/lib/auth";

const NAV = [
  { href: "/dashboard", label: "Tableau de bord", icon: LayoutDashboard },
  { href: "/connections", label: "Plateformes", icon: Plug },
  { href: "/transfer", label: "Nouveau transfert", icon: ArrowLeftRight },
  { href: "/transfers", label: "Historique", icon: History },
  { href: "/billing", label: "Abonnement", icon: CreditCard },
  { href: "/settings", label: "Paramètres", icon: Settings },
  { href: "/help", label: "Aide", icon: LifeBuoy },
];

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav className="flex flex-col gap-1">
      {NAV.map((item) => {
        const active =
          pathname === item.href ||
          (item.href !== "/dashboard" && pathname.startsWith(item.href));
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={cn(
              "group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors",
              active
                ? "bg-white/[0.07] text-foreground"
                : "text-muted-foreground hover:bg-white/[0.04] hover:text-foreground",
            )}
          >
            <item.icon
              className={cn(
                "h-4 w-4 transition-colors",
                active ? "text-violet-400" : "text-muted-foreground group-hover:text-foreground",
              )}
            />
            {item.label}
            {active && (
              <span className="ml-auto h-1.5 w-1.5 rounded-full bg-violet-400" />
            )}
          </Link>
        );
      })}
    </nav>
  );
}

function UserBlock({ user }: { user: SafeUser }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function logout() {
    setLoading(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/");
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-indigo-700 text-sm font-semibold">
          {user.name.charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{user.name}</p>
          <p className="truncate text-xs text-muted-foreground">{user.email}</p>
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between">
        <Badge variant={user.plan === "PRO" ? "primary" : "muted"}>
          Plan {user.plan === "PRO" ? "Pro" : "Free"}
        </Badge>
        <Button
          variant="ghost"
          size="sm"
          onClick={logout}
          disabled={loading}
          aria-label="Se déconnecter"
        >
          <LogOut className="h-3.5 w-3.5" />
          Déconnexion
        </Button>
      </div>
    </div>
  );
}

export function Sidebar({ user }: { user: SafeUser }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[264px] flex-col border-r border-white/[0.06] bg-background/60 px-4 py-5 backdrop-blur-xl lg:flex">
        <Link href="/dashboard" className="px-2">
          <Logo />
        </Link>
        <div className="mt-8 flex-1">
          <NavLinks />
        </div>
        <UserBlock user={user} />
      </aside>

      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-white/[0.06] bg-background/80 px-4 py-3 backdrop-blur-xl lg:hidden">
        <Link href="/dashboard">
          <Logo />
        </Link>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setOpen(true)}
          aria-label="Ouvrir le menu"
        >
          <Menu className="h-5 w-5" />
        </Button>
      </header>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setOpen(false)}
            aria-label="Fermer le menu"
          />
          <div className="absolute inset-y-0 left-0 flex w-[290px] animate-fade-in flex-col border-r border-white/10 bg-[#0b0b10] px-4 py-5">
            <div className="flex items-center justify-between">
              <Logo />
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setOpen(false)}
                aria-label="Fermer"
              >
                <X className="h-5 w-5" />
              </Button>
            </div>
            <div className="mt-8 flex-1">
              <NavLinks onNavigate={() => setOpen(false)} />
            </div>
            <UserBlock user={user} />
          </div>
        </div>
      )}
    </>
  );
}
