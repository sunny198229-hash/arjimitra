"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { preparePaper, type PreparedPaper } from "@/lib/prepare-paper";
import { CameraIcon } from "./icons";
import { useLanguage } from "./LanguageProvider";

type Props = {
  onPhoto: (photo: File) => void;
  onClose: () => void;
};

const MAIN = "min-h-14 rounded-xl bg-leaf px-4 text-lg font-bold text-white active:bg-leaf-dark disabled:bg-line disabled:text-muted";
const PLAIN = "min-h-12 rounded-xl border-2 border-leaf bg-white px-3 font-bold text-leaf active:bg-counter";

/** Takes a photo with the laptop's or phone's camera. Every way out turns the camera off. */
export function CameraCaptureModal({ onPhoto, onClose }: Props) {
  const { t } = useLanguage();
  const dialog = useRef<HTMLDialogElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const [facing, setFacing] = useState<"environment" | "user">("environment");
  const [cameras, setCameras] = useState(1);
  const [state, setState] = useState<"starting" | "live" | "blocked">("starting");
  const [shot, setShot] = useState<{ file: File; checked: PreparedPaper } | null>(null);
  // Counts up to start the camera again after a photo.
  const [round, setRound] = useState(0);

  const turnOff = useCallback(() => {
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
  }, []);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  useEffect(() => {
    let left = false;
    setState("starting");
    async function start() {
      try {
        const opened = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: facing }, width: { ideal: 1600 } }, audio: false });
        // The person closed the window while the browser was still asking.
        if (left) return opened.getTracks().forEach((track) => track.stop());
        stream.current = opened;
        if (video.current) video.current.srcObject = opened;
        const devices = await navigator.mediaDevices.enumerateDevices();
        if (!left) setCameras(devices.filter((device) => device.kind === "videoinput").length);
      } catch {
        if (!left) setState("blocked");
      }
    }
    void start();
    return () => {
      left = true;
      turnOff();
    };
  }, [facing, round, turnOff]);

  useEffect(() => () => void (shot?.checked.preview && URL.revokeObjectURL(shot.checked.preview)), [shot]);

  async function capture() {
    const from = video.current;
    if (!from?.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = from.videoWidth;
    canvas.height = from.videoHeight;
    canvas.getContext("2d")!.drawImage(from, 0, 0);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
    if (!blob) return setState("blocked");
    const file = new File([blob], "photo.jpg", { type: "image/jpeg" });
    const checked = await preparePaper(file);
    turnOff();
    setShot({ file, checked });
  }

  function retake() {
    setShot(null);
    setRound(round + 1);
  }

  return (
    <dialog ref={dialog} data-camera onClose={onClose} aria-label={t("takePhoto")} className="m-auto w-[calc(100%-1rem)] max-w-2xl rounded-2xl bg-white p-3 text-ink backdrop:bg-ink/80 sm:p-5">
      {state === "blocked" ? (
        <div role="alert" className="p-2">
          <p className="text-lg font-semibold">{t("cameraBlocked")}</p>
          <label className={`mt-5 flex cursor-pointer items-center justify-center text-center focus-within:outline-3 focus-within:outline-marigold ${MAIN}`}>
            {t("chooseFromDevice")}
            <input
              type="file"
              accept="image/*"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) onPhoto(file);
              }}
              className="sr-only"
            />
          </label>
        </div>
      ) : shot ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element -- a photo held in memory */}
          <img src={shot.checked.preview!} alt={t("yourPaper")} className="max-h-[55dvh] w-full rounded-xl bg-ink object-contain" />
          {shot.checked.problem && (
            <p role="alert" className="mt-3 rounded-lg border-2 border-marigold p-3 font-semibold">
              {t(`photo_${shot.checked.problem}`)}
            </p>
          )}
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button type="button" onClick={retake} className={PLAIN}>
              {t("retakePhoto")}
            </button>
            <button type="button" onClick={() => onPhoto(shot.file)} className={MAIN}>
              {t("usePhoto")}
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="relative overflow-hidden rounded-xl bg-ink">
            {/* Only now is there a picture to take: a tap before this would do nothing. */}
            <video ref={video} autoPlay playsInline muted onLoadedData={() => setState("live")} className="mx-auto block h-[55dvh] w-full object-contain" />
            <div aria-hidden="true" className="pointer-events-none absolute inset-4 rounded-lg border-2 border-dashed border-white/80" />
            <p className="pointer-events-none absolute inset-x-0 bottom-6 px-6 text-center text-sm font-semibold text-white [text-shadow:0_1px_3px_#000]">{t("cameraGuide")}</p>
          </div>
          <button type="button" disabled={state !== "live"} onClick={() => void capture()} className={`mt-3 flex w-full items-center justify-center gap-2 ${MAIN}`}>
            <CameraIcon />
            {t("capturePhoto")}
          </button>
          {cameras > 1 && (
            <button type="button" onClick={() => setFacing(facing === "user" ? "environment" : "user")} className={`mt-2 w-full ${PLAIN}`}>
              {t("switchCamera")}
            </button>
          )}
        </>
      )}
      <button type="button" onClick={onClose} className="mt-2 min-h-12 w-full rounded-xl font-bold text-leaf">
        {t("cancel")}
      </button>
    </dialog>
  );
}
