import "server-only";
import type { SarvamAI } from "sarvamai";
import { getLanguage, type LanguageCode } from "../../config/languages";
import { maskAadhaar } from "../aadhaar";
import { AppError } from "../errors";
import { toSarvamCode } from "../language-codes";
import { splitText } from "../split-text";
import { callSarvam, sarvam } from "./call";

const TTS_MAX_CHARS = 2500;
const TRANSLITERATE_MAX_CHARS = 1000;

/** Transcribes a clip of up to 30 seconds, keeping English words in mixed speech as English. */
export async function transcribe(audio: Blob, code: LanguageCode): Promise<string> {
  const contentType = audio.type.split(";")[0] || "audio/webm";
  const data = Buffer.from(await audio.arrayBuffer());
  const response = await callSarvam("stt", 30, (options) =>
    sarvam().speechToText.transcribe(
      {
        file: { data, filename: `speech.${extensionFor(contentType)}`, contentType },
        model: "saaras:v4",
        // Hinglish speakers type in English letters, so that is how their words come back.
        mode: code === "hinglish" ? "translit" : "codemix",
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
  const spoken = code === "hinglish" ? await inHindiLetters(text) : text;
  const parts = await Promise.all(
    splitText(spoken, TTS_MAX_CHARS).map((part) =>
      callSarvam("tts", 30, (options) =>
        sarvam().textToSpeech.convert(
          {
            text: part,
            model: "bulbul:v4-flash",
            language_code: toSarvamCode(code, "tts") as SarvamAI.TextToSpeechLanguage,
            // The SDK's list of voices is behind the API's (Odia and Malayalam are missing).
            speaker: voice as SarvamAI.TextToSpeechSpeaker,
            enable_preprocessing: true,
            // The normal pace leaves long gaps for breath, most of all in English.
            pace: code === "en-IN" ? 1.08 : 1.05,
            // Steadier than the default of 0.6, which can add sighs and pauses.
            temperature: 0.4,
            output_audio_codec: "mp3",
          },
          options,
        ),
      ),
    ),
  );
  return parts.flatMap((p) => p.audios);
}

/** The voices read Hindi words best in Hindi letters. If this fails, the English letters are still understood. */
async function inHindiLetters(text: string): Promise<string> {
  try {
    const parts = await Promise.all(
      splitText(text, TRANSLITERATE_MAX_CHARS).map((input) =>
        callSarvam("translate", 15, (options) => sarvam().text.transliterate({ input, source_language_code: "en-IN", target_language_code: "hi-IN" }, options)),
      ),
    );
    return parts.map((part) => part.transliterated_text).join(" ");
  } catch {
    return text;
  }
}

function extensionFor(contentType: string): string {
  if (contentType.includes("mp4") || contentType.includes("m4a")) return "m4a";
  if (contentType.includes("ogg")) return "ogg";
  if (contentType.includes("wav")) return "wav";
  if (contentType.includes("mpeg")) return "mp3";
  return "webm";
}
