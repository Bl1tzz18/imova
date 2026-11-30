import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils/cn";

// "Partener fondator": one of IMOVA's first partner agencies (set by site admins). `compact`: the
// smaller pill for the directory cards and the admin list; the agency's own page uses the default.
export function FoundingPartnerBadge({ compact = false, className }: { compact?: boolean; className?: string }) {
  const t = useTranslations("Agencies");
  return (
    <span
      title={t("foundingPartnerTooltip")}
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full bg-accent-100 font-medium text-accent-700",
        compact ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs",
        className,
      )}
    >
      <svg viewBox="0 0 24 24" className={compact ? "h-3 w-3" : "h-3.5 w-3.5"} aria-hidden>
        <path fill="currentColor" d="m12 2.8 2.8 5.7 6.3.9-4.6 4.4 1.1 6.3L12 17.1l-5.6 3 1.1-6.3L2.9 9.4l6.3-.9Z" />
      </svg>
      {t("foundingPartner")}
    </span>
  );
}
