import { Badge } from "@/components/ui/badge";

const MAP: Record<
  string,
  { label: string; variant: "default" | "primary" | "success" | "warning" | "destructive" | "muted" }
> = {
  PENDING: { label: "En attente", variant: "muted" },
  MATCHING: { label: "Analyse", variant: "primary" },
  REVIEW: { label: "À vérifier", variant: "warning" },
  TRANSFERRING: { label: "Transfert", variant: "primary" },
  COMPLETED: { label: "Terminé", variant: "success" },
  PARTIAL: { label: "Partiel", variant: "warning" },
  FAILED: { label: "Échoué", variant: "destructive" },
  CANCELLED: { label: "Annulé", variant: "muted" },
};

export function TransferStatusBadge({ status }: { status: string }) {
  const entry = MAP[status] ?? { label: status, variant: "muted" as const };
  return <Badge variant={entry.variant}>{entry.label}</Badge>;
}
