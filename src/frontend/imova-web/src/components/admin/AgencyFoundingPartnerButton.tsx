"use client";

import { useState, useTransition } from "react";
import { useRouter } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { setAgencyFoundingPartner } from "@/lib/admin/agencyActions";

// "Partener fondator" (at once) or "Retrage „Partener fondator”" (asks first) on /admin/agencies.
export function AgencyFoundingPartnerButton({
  agencyId,
  agencyName,
  foundingPartner,
}: {
  agencyId: string;
  agencyName: string;
  foundingPartner: boolean;
}) {
  const t = useTranslations("AdminAgencies");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function apply(next: boolean) {
    setError(null);
    startTransition(async () => {
      const result = await setAgencyFoundingPartner(agencyId, next);
      if (result.error) {
        setError(result.error);
        return;
      }
      setConfirming(false);
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col items-start gap-1 sm:items-end">
      <Button
        type="button"
        size="sm"
        variant="secondary"
        disabled={pending}
        onClick={() => (foundingPartner ? setConfirming(true) : apply(true))}
      >
        {pending ? t("saving") : foundingPartner ? t("removeFoundingPartner") : t("markFoundingPartner")}
      </Button>
      {error && !confirming && (
        <p role="alert" className="text-xs text-accent-700">
          {error}
        </p>
      )}
      <ConfirmDialog
        open={confirming}
        title={t("removeFoundingPartnerTitle", { name: agencyName })}
        confirmLabel={t("removeFoundingPartner")}
        cancelLabel={t("cancel")}
        pendingLabel={t("saving")}
        pending={pending}
        error={confirming ? error : null}
        onConfirm={() => apply(false)}
        onCancel={() => {
          setConfirming(false);
          setError(null);
        }}
      >
        {t("removeFoundingPartnerBody")}
      </ConfirmDialog>
    </div>
  );
}
