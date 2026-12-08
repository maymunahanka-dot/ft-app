/**
 * Voice note → text for the AI chat. Uses the phone's own speech recognition
 * (Google on Android, Apple on iPhone), so it costs no AI tokens.
 *
 * Needs a native build that includes expo-speech-recognition. On an older build
 * (or Expo Go / OTA update to an old build) the module is missing and the mic
 * button is simply hidden — nothing crashes.
 */
import { requireOptionalNativeModule } from "expo";
import { useCallback, useEffect, useRef, useState } from "react";

type SpeechModule = typeof import("expo-speech-recognition").ExpoSpeechRecognitionModule;

const Speech: SpeechModule | null = requireOptionalNativeModule("ExpoSpeechRecognition")
  ? require("expo-speech-recognition").ExpoSpeechRecognitionModule
  : null;

const available = () => {
  try {
    return !!Speech && Speech.isRecognitionAvailable();
  } catch {
    return false;
  }
};

const ERRORS: Record<string, string> = {
  "not-allowed": "Allow microphone access in your phone settings to use voice notes.",
  "service-not-allowed": "Speech recognition is turned off on this phone.",
  "language-not-supported": "Voice notes are not available in this language on your phone.",
  network: "Voice notes need an internet connection.",
  "audio-capture": "Could not use the microphone.",
};

/**
 * onText gets the full text to show: what was in the box before + what was said so far.
 */
export function useVoiceInput({ lang, onText, onError }: { lang: string; onText: (t: string) => void; onError: (msg: string) => void }) {
  const [supported] = useState(available);
  const [listening, setListening] = useState(false);
  const base = useRef(""); // text that was in the box when recording started
  const heard = useRef(""); // finished sentences so far
  const cb = useRef({ onText, onError });
  cb.current = { onText, onError };

  useEffect(() => {
    if (!Speech) return;
    const join = (...parts: string[]) => parts.map((p) => p.trim()).filter(Boolean).join(" ");
    const subs = [
      Speech.addListener("result", (e) => {
        const said = e.results?.[0]?.transcript || "";
        if (e.isFinal) {
          heard.current = join(heard.current, said);
          cb.current.onText(join(base.current, heard.current));
        } else {
          cb.current.onText(join(base.current, heard.current, said));
        }
      }),
      Speech.addListener("end", () => setListening(false)),
      Speech.addListener("error", (e) => {
        setListening(false);
        if (e.error === "aborted" || e.error === "no-speech" || e.error === "speech-timeout") return;
        cb.current.onError(ERRORS[e.error] || e.message || "Voice note failed. Please try again.");
      }),
    ];
    return () => {
      subs.forEach((s) => s.remove());
      try {
        Speech.abort();
      } catch {}
    };
  }, []);

  const start = useCallback(
    async (current: string) => {
      if (!Speech || listening) return;
      const perm = await Speech.requestPermissionsAsync();
      if (!perm.granted) {
        cb.current.onError(ERRORS["not-allowed"]);
        return;
      }
      base.current = current;
      heard.current = "";
      setListening(true);
      try {
        Speech.start({ lang, interimResults: true, continuous: true, addsPunctuation: true });
      } catch (e: any) {
        setListening(false);
        cb.current.onError(e?.message || "Voice note failed. Please try again.");
      }
    },
    [lang, listening],
  );

  const stop = useCallback(() => {
    try {
      Speech?.stop();
    } catch {}
  }, []);

  return { supported, listening, start, stop };
}
