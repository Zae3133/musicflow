import { cn } from "@/lib/utils";

export function Logo({
  className,
  showWordmark = true,
}: {
  className?: string;
  showWordmark?: boolean;
}) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 via-violet-600 to-indigo-700 shadow-[0_8px_24px_-8px_rgba(124,58,237,0.9)]">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className="h-5 w-5 text-white"
          aria-hidden="true"
        >
          <path
            d="M4 14.5v-5M8 17V7M12 19V5M16 16.5v-9M20 13.5v-3"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
        <span className="absolute inset-0 rounded-xl ring-1 ring-inset ring-white/20" />
      </div>
      {showWordmark && (
        <span className="font-display text-lg font-semibold tracking-tight">
          Music<span className="text-violet-400">Flow</span>
        </span>
      )}
    </div>
  );
}
