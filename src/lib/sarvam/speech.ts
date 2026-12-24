import "server-only";
import type { SarvamAI } from "sarvamai";
import { getLanguage, type LanguageCode } from "../../config/languages";
import { maskAadhaar } from "../aadhaar";
import { AppError } from "../errors";
import { toSarvamCode } from "../language-codes";
import { splitText } from "../split-text";
import { callSarvam, sarvam } from "./call";

const TTS_MAX_CHARS = 2500;

/** Transcribes a clip of up to 30 seconds, keeping English words in mixed speech as English. */
export async function transcribe(audio: Blob, code: LanguageCode): Promise<string> {
  const contentType = audio.type.split(";")[0] || "audio/webm";
  const data = Buffer.from(await audio.arrayBuffer());
  const response = await callSarvam("stt", 30, (options) =>
    sarvam().speechToText.transcribe(
      {
        file: { data, filename: `speech.${extensionFor(contentType)}`, contentType },
        model: "saaras:v4",
        mode: "codemix",
        language_code: toSarvamCode(code, "stt") as SarvamAI.SpeechToTextLanguage,
      },
      options,
    ),
  );
  const transcript = response.transcript.trim();
  if (!transcript) throw new AppError("no_speech");
  return maskAadhaar(transcript);
}

/** Speaks text and returns base64 MP3 parts, in order. */
export async function speak(text: string, code: LanguageCode): Promise<string[]> {
  const { voice } = getLanguage(code);
  // Never switch languages silently: the caller must ask the user for another one.
  if (!voice) throw new AppError("speech_unavailable");
  const parts = await Promise.all(
    splitText(text, TTS_MAX_CHARS).map((part) =>
      callSarvam("tts", 30, (options) =>
        sarvam().textToSpeech.convert(
          {
            text: part,
            model: "bulbul:v4-flash",
            language_code: toSarvamCode(code, "tts") as SarvamAI.TextToSpeechLanguage,
            // The SDK's list of voices is behind the API's (Odia and Malayalam are missing).
            speaker: voice as SarvamAI.TextToSpeechSpeaker,
            enable_preprocessing: true,
            output_audio_codec: "mp3",
          },
          options,
        ),
      ),
    ),
  );
  return parts.flatMap((p) => p.audios);
}

function extensionFor(contentType: string): string {
  if (contentType.includes("mp4") || contentType.includes("m4a")) return "m4a";
  if (contentType.includes("ogg")) return "ogg";
  if (contentType.includes("wav")) return "wav";
  if (contentType.includes("mpeg")) return "mp3";
  return "webm";
}
