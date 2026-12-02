import * as Speech from 'expo-speech';
import { useCallback, useEffect, useRef, useState } from 'react';

import { isTamil } from '@/services/rts';

/**
 * RTS voice — mobile counterpart of the website's useRtsVoice.js.
 *  - Speech recognition: expo-speech-recognition (device recognizer, free,
 *    native → needs a development / EAS build). Tap-to-talk; the website's
 *    always-on "Hey RTS" wake word is not used on mobile (battery + privacy).
 *    Missing native module (Expo Go) → `supported: false`, typing still works.
 *  - Text-to-speech: expo-speech (works in Expo Go too).
 *  - Languages: same as the website — English / Tanglish (en-IN) and Tamil (ta-IN).
 */

export const VOICE_LANGS = [
  { code: 'en-IN', label: 'EN', name: 'English / Tanglish' },
  { code: 'ta-IN', label: 'த', name: 'தமிழ் (Tamil)' },
] as const;
export type VoiceLang = (typeof VOICE_LANGS)[number]['code'];

type RecognitionModule = typeof import('expo-speech-recognition').ExpoSpeechRecognitionModule;
let Recognition: RecognitionModule | null = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  Recognition = require('expo-speech-recognition').ExpoSpeechRecognitionModule as RecognitionModule;
} catch {
  Recognition = null; // Expo Go / web without the native module
}

// Same cleanup as the website before speaking (no markdown symbols read aloud)
const plain = (t: string) => t.replace(/[*_`#>|]/g, '').replace(/\s+/g, ' ').trim();

const FRIENDLY_ERRORS: Record<string, string> = {
  'not-allowed': 'Microphone permission is off. Allow it in Settings to talk to RTS.',
  'service-not-allowed': 'Speech recognition is not available on this device.',
  'language-not-supported': 'This voice language is not installed on the device.',
  network: 'Speech recognition needs an internet connection.',
  'audio-capture': 'The microphone is busy or unavailable.',
};

export default function useRtsVoice(onCommand: (text: string) => void) {
  const [lang, setLang] = useState<VoiceLang>('en-IN');
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState('');
  const [error, setError] = useState('');
  const [speaking, setSpeaking] = useState(false);
  const [muted, setMuted] = useState(false);
  const supported = (() => {
    try {
      return !!Recognition?.isRecognitionAvailable();
    } catch {
      return false;
    }
  })();

  const onCommandRef = useRef(onCommand);
  const doneRef = useRef(false);
  const mutedRef = useRef(muted);
  useEffect(() => {
    onCommandRef.current = onCommand;
    mutedRef.current = muted;
  }, [onCommand, muted]);

  useEffect(() => {
    if (!Recognition) return undefined;
    const subs = [
      Recognition.addListener('result', (e) => {
        const text = e.results?.[0]?.transcript?.trim() ?? '';
        setHeard(text);
        if (e.isFinal && text && !doneRef.current) {
          doneRef.current = true;
          onCommandRef.current(text);
        }
      }),
      Recognition.addListener('error', (e) => {
        setListening(false);
        if (e.error === 'aborted' || e.error === 'no-speech' || e.error === 'speech-timeout') {
          if (e.error !== 'aborted') setError("Didn't catch that — tap the mic and try again.");
          return;
        }
        setError(FRIENDLY_ERRORS[e.error] || e.message || 'Voice error. Please try again.');
      }),
      Recognition.addListener('end', () => setListening(false)),
    ];
    return () => {
      subs.forEach((s) => s.remove());
      try {
        Recognition?.abort();
      } catch {
        /* not running */
      }
    };
  }, []);

  const stopSpeaking = useCallback(() => {
    Speech.stop();
    setSpeaking(false);
  }, []);

  const speak = useCallback((text: string) => {
    if (mutedRef.current || !text) return;
    Speech.stop();
    Speech.speak(plain(text), {
      // Tamil text → Tamil voice; otherwise English (India), as on the website
      language: isTamil(text) ? 'ta-IN' : 'en-IN',
      onStart: () => setSpeaking(true),
      onDone: () => setSpeaking(false),
      onStopped: () => setSpeaking(false),
      onError: () => setSpeaking(false),
    });
  }, []);

  const startListening = useCallback(async () => {
    if (!Recognition) {
      setError('Voice needs the RTS development build — typing works everywhere.');
      return;
    }
    stopSpeaking();
    setError('');
    setHeard('');
    try {
      const perm = await Recognition.requestPermissionsAsync();
      if (!perm.granted) {
        setError(FRIENDLY_ERRORS['not-allowed']);
        return;
      }
      doneRef.current = false;
      Recognition.start({ lang, interimResults: true, continuous: false, maxAlternatives: 1 });
      setListening(true);
    } catch (err) {
      setListening(false);
      setError((err as Error)?.message || 'Could not start the microphone.');
    }
  }, [lang, stopSpeaking]);

  const stopListening = useCallback(() => {
    try {
      Recognition?.stop();
    } catch {
      /* not running */
    }
    setListening(false);
  }, []);

  const cancel = useCallback(() => {
    try {
      Recognition?.abort();
    } catch {
      /* not running */
    }
    setListening(false);
    stopSpeaking();
  }, [stopSpeaking]);

  const toggleMute = useCallback(() => {
    setMuted((m) => {
      if (!m) Speech.stop();
      return !m;
    });
  }, []);

  return {
    supported,
    lang,
    setLang,
    listening,
    heard,
    error,
    speaking,
    muted,
    toggleMute,
    speak,
    stopSpeaking,
    startListening,
    stopListening,
    cancel,
  };
}

export type RtsVoice = ReturnType<typeof useRtsVoice>;
