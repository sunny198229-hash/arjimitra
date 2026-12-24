"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AppError } from "@/lib/errors";

/** Sarvam accepts 30 seconds; stopping at 28 leaves room for the recorder to finish. */
export const MAX_SECONDS = 28;
const FORMATS = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"];

export function useRecorder(onClip: (clip: Blob) => void, onError: (error: AppError) => void, onAllowed: () => void) {
  const [recording, setRecording] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(MAX_SECONDS);
  const recorder = useRef<MediaRecorder | null>(null);
  const starting = useRef(false);
  const mounted = useRef(true);
  const handlers = useRef({ onClip, onError, onAllowed });
  useEffect(() => {
    handlers.current = { onClip, onError, onAllowed };
  });

  const stop = useCallback(() => {
    if (recorder.current?.state === "recording") recorder.current.stop();
  }, []);

  const start = useCallback(async () => {
    if (starting.current || recorder.current) return;
    starting.current = true;
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") throw new AppError("mic_missing");
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
      });
      if (!mounted.current) return stream.getTracks().forEach((track) => track.stop());

      handlers.current.onAllowed();
      const chunks: Blob[] = [];
      const mimeType = FORMATS.find((f) => MediaRecorder.isTypeSupported(f));
      // 24 kbps is clear for speech and uploads quickly on slow connections.
      const media = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 24_000 });
      const startedAt = Date.now();
      const timer = setInterval(() => {
        const left = MAX_SECONDS - Math.floor((Date.now() - startedAt) / 1000);
        setSecondsLeft(Math.max(0, left));
        if (left <= 0) stop();
      }, 250);
      media.ondataavailable = (event) => chunks.push(event.data);
      media.onstop = () => {
        clearInterval(timer);
        stream.getTracks().forEach((track) => track.stop());
        recorder.current = null;
        if (!mounted.current) return;
        setRecording(false);
        const tooShort = Date.now() - startedAt < 500;
        if (tooShort) handlers.current.onError(new AppError("no_speech"));
        else handlers.current.onClip(new Blob(chunks, { type: media.mimeType }));
      };
      recorder.current = media;
      media.start();
      setSecondsLeft(MAX_SECONDS);
      setRecording(true);
    } catch (error) {
      const name = error instanceof DOMException ? error.name : "";
      handlers.current.onError(
        error instanceof AppError ? error : new AppError(name === "NotAllowedError" ? "mic_denied" : "mic_missing"),
      );
    } finally {
      starting.current = false;
    }
  }, [stop]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      stop();
    };
  }, [stop]);

  return { recording, secondsLeft, start, stop };
}
