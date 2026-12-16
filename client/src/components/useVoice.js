import { useCallback, useEffect, useRef, useState } from 'react';
import { localDictation, microphoneError, supportsLocalVoice } from '../services/dictation';

export default function useVoice(onText, onError) {
  const session = useRef(null);
  const [phase, setPhase] = useState('idle');

  const cancelAudio = useCallback(() => {
    const active = session.current;
    session.current = null;
    active?.abort();
  }, []);

  function stop() {
    cancelAudio();
    setPhase('idle');
  }

  useEffect(() => {
    function handleVisibility() {
      if (document.hidden) {
        cancelAudio();
        setPhase('idle');
      }
    }
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      cancelAudio();
    };
  }, [cancelAudio]);

  function dictate() {
    if (phase === 'listening') {
      session.current?.stop();
      return;
    }
    stop();
    onError('');
    if (phase !== 'idle') return;

    function finish() {
      session.current = null;
      setPhase('idle');
    }

    function fail(code) {
      finish();
      const blocked = ['NotSupportedError', 'NotAllowedError', 'unsupported', 'not-allowed'].includes(code);
      const tip = blocked && navigator.userAgent.includes('Windows')
        ? ' You can also click the message box and press Windows + H for voice typing.'
        : '';
      onError(microphoneError(code) + tip);
    }

    if (window.isSecureContext === false) {
      onError('Voice input requires HTTPS or localhost. Open the secure site and try again.');
      return;
    }

    if (supportsLocalVoice()) {
      setPhase('opening');
      session.current = localDictation({
        onPhase: setPhase,
        onText: text => { finish(); onText(text); },
        onError: fail,
      });
      return;
    }

    // Older browsers may provide built-in recognition without an AudioWorklet.
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) return fail('unsupported');
    try {
      const mic = new Recognition();
      mic.lang = 'en-IN';
      session.current = mic;
      mic.onresult = event => {
        if (session.current !== mic) return;
        const transcript = event.results[0]?.[0]?.transcript?.trim();
        if (transcript) onText(transcript);
        else fail('no-speech');
      };
      mic.onerror = event => {
        if (session.current !== mic) return;
        if (event.error === 'aborted') finish();
        else fail(event.error);
      };
      mic.onend = () => {
        if (session.current === mic) finish();
      };
      setPhase('listening');
      mic.start();
    } catch (error) {
      fail(error.name);
    }
  }

  return { phase, dictate, stop };
}
