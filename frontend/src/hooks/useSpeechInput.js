import { useCallback, useEffect, useRef, useState } from "react";

function getSpeechRecognitionCtor() {
  if (typeof window === "undefined") {
    return null;
  }
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

const SPEECH_ERROR_MESSAGES = {
  "not-allowed": "Mic permission denied",
  "service-not-allowed": "Mic permission denied",
  "no-speech": "Didn't hear anything",
};

/**
 * Browser Web Speech API dictation hook (lang en-IN).
 * Fills transcripts via callback and never auto-sends.
 */
export function useSpeechInput({ onTranscript, onError } = {}) {
  const ctorRef = useRef(getSpeechRecognitionCtor());
  const recognitionRef = useRef(null);
  const onTranscriptRef = useRef(onTranscript);
  const onErrorRef = useRef(onError);
  onTranscriptRef.current = onTranscript;
  onErrorRef.current = onError;

  const [listening, setListening] = useState(false);
  const [lastTranscript, setLastTranscript] = useState("");
  const [speechError, setSpeechError] = useState("");
  const supported = Boolean(ctorRef.current);

  const stopListening = useCallback(() => {
    const rec = recognitionRef.current;
    if (rec) {
      try {
        rec.stop();
      } catch {
        // Ignore errors when stopping an already closed session.
      }
      recognitionRef.current = null;
    }
    setListening(false);
  }, []);

  const toggleListening = useCallback(() => {
    const SpeechRecognition = ctorRef.current;
    if (!SpeechRecognition) {
      return false;
    }

    if (recognitionRef.current) {
      stopListening();
      return true;
    }

    setSpeechError("");
    const recognition = new SpeechRecognition();
    recognition.lang = "en-IN";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      const transcript = event?.results?.[0]?.[0]?.transcript?.trim() || "";
      if (transcript) {
        setLastTranscript(transcript);
        onTranscriptRef.current?.(transcript);
      }
    };

    recognition.onerror = (event) => {
      const code = event?.error || "";
      const message = SPEECH_ERROR_MESSAGES[code] || "Voice input failed";
      setSpeechError(message);
      onErrorRef.current?.(message);
      recognitionRef.current = null;
      setListening(false);
    };

    recognition.onend = () => {
      recognitionRef.current = null;
      setListening(false);
    };

    recognitionRef.current = recognition;
    setListening(true);
    try {
      recognition.start();
    } catch {
      recognitionRef.current = null;
      setListening(false);
    }
    return true;
  }, [stopListening]);

  useEffect(() => {
    return () => {
      const rec = recognitionRef.current;
      if (rec) {
        try {
          rec.abort();
        } catch {
          // Ignore cleanup abort errors.
        }
        recognitionRef.current = null;
      }
    };
  }, []);

  return {
    supported,
    listening,
    lastTranscript,
    speechError,
    toggleListening,
    stopListening,
  };
}
