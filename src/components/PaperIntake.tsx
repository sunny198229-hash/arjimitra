"use client";

import { useState, type ChangeEvent } from "react";
import { CameraCaptureModal } from "./CameraCaptureModal";
import { Emoji } from "./icons";
import { useLanguage } from "./LanguageProvider";
import { useSpeech } from "./SpeechProvider";

const PICK = "flex min-h-16 w-full items-center justify-center gap-2 rounded-xl px-3 py-2 text-lg font-bold";

/** The person's own paper, by camera or from the device. Always the first thing on its screen. */
export function PaperIntake({ emoji, title, note, busy, onFile }: { emoji: string; title: string; note?: string; busy?: boolean; onFile: (file: File) => void }) {
  const { t } = useLanguage();
  const speech = useSpeech();
  const [camera, setCamera] = useState(false);

  function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) onFile(file);
  }

  return (
    <section data-intake className="mt-4 rounded-2xl border-2 border-dashed border-leaf/50 bg-white p-4 shadow-sm sm:p-6">
      <h2 className="text-xl font-bold">
        <Emoji>{emoji}</Emoji> {title}
      </h2>
      {note && <p className="mt-1 text-lg text-muted">{note}</p>}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            speech.stop();
            setCamera(true);
          }}
          className={`bg-leaf text-white hover:bg-leaf-dark active:bg-leaf-dark disabled:bg-line disabled:text-muted ${PICK}`}
        >
          <Emoji>📸</Emoji>
          {t("takePhoto")}
        </button>
        <label
          className={`cursor-pointer border-2 border-leaf bg-white text-leaf focus-within:outline-3 focus-within:outline-offset-3 focus-within:outline-marigold hover:bg-counter active:bg-counter has-disabled:border-line has-disabled:text-muted ${PICK}`}
        >
          <Emoji>📂</Emoji>
          {t("chooseFile")}
          <input type="file" accept="image/*,application/pdf" disabled={busy} onChange={choose} className="sr-only" />
        </label>
      </div>
      {camera && (
        <CameraCaptureModal
          onPhoto={(photo) => {
            setCamera(false);
            onFile(photo);
          }}
          onClose={() => setCamera(false)}
        />
      )}
    </section>
  );
}
