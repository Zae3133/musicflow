import { getPlatform } from "@/lib/platforms";
import { cn } from "@/lib/utils";

const sizes = {
  sm: "h-8 w-8 text-[11px] rounded-lg",
  md: "h-11 w-11 text-sm rounded-xl",
  lg: "h-14 w-14 text-lg rounded-2xl",
};

export function PlatformIcon({
  platform,
  size = "md",
  className,
}: {
  platform: string;
  size?: keyof typeof sizes;
  className?: string;
}) {
  const meta = getPlatform(platform);
  const color = meta?.color ?? "#8b5cf6";
  const secondary = meta?.colorSecondary ?? "#5b21b6";

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center font-display font-bold tracking-tight text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25)]",
        sizes[size],
        className,
      )}
      style={{
        background: `linear-gradient(140deg, ${color}, ${secondary})`,
      }}
      aria-hidden="true"
    >
      {meta?.initials ?? "?"}
    </span>
  );
}
