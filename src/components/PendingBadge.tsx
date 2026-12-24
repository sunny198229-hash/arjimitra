"use client";

import type { FormProgress } from "@/lib/form-values";
import { useLanguage } from "./LanguageProvider";

/** Says honestly how many needed details are still empty. With `onFill`, one tap leads to the first of them. */
export function PendingBadge({ progress, onFill }: { progress: FormProgress; onFill?: () => void }) {
  const { t } = useLanguage();
  return (
    <p data-badge="pending" className="inline-flex flex-wrap items-center justify-center gap-x-2 rounded-xl border-2 border-amber-500 bg-amber-50 px-3 text-base font-bold text-amber-700">
      <span className="py-1">
        <bdi className="tabular-nums">
          {progress.filled} / {progress.total}
        </bdi>{" "}
        — <span className="tabular-nums">{progress.pending.length}</span> {t("pending")}
      </span>
      {onFill && (
        <button type="button" onClick={onFill} className="min-h-11 min-w-11 px-1 text-leaf underline">
          {t("fillNextPending")}
        </button>
      )}
    </p>
  );
}
