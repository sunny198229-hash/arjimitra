"use client";

import { useState, type ChangeEvent } from "react";
import { DEMO_UPLOADS } from "@/lib/demo-uploads";
import { CameraCaptureModal } from "./CameraCaptureModal";
import { Emoji } from "./icons";
import { useLanguage } from "./LanguageProvider";
import { useSpeech } from "./SpeechProvider";

const PICK = "flex min-h-16 w-full items-center justify-center gap-2 rounded-xl px-3 py-2 text-lg font-bold";

/** The person's own paper, by camera or from the device. Always the first thing on its screen. */
export function PaperIntake({ emoji, title, note, samples, busy, onFile }: { emoji: string; title: string; note?: string; samples: keyof typeof DEMO_UPLOADS; busy?: boolean; onFile: (file: File) => void }) {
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
      <details data-sample-files className="mt-3 text-base text-muted">
        <summary className="flex min-h-11 cursor-pointer items-center gap-2 underline decoration-line underline-offset-4">
          <Emoji>💻</Emoji>
          {t("sampleFiles")}
        </summary>
        <ul translate="no" dir="ltr">
          {DEMO_UPLOADS[samples].map((name) => (
            <li key={name}>
              <a href={`/demo-uploads/${name}`} download className="flex min-h-11 items-center break-all text-leaf underline">
                {name}
              </a>
            </li>
          ))}
        </ul>
      </details>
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
