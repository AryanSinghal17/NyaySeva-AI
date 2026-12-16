export function supportsLocalVoice() {
  return !!(navigator.mediaDevices?.getUserMedia && window.AudioContext &&
    window.AudioWorkletNode && window.Worker && window.WebAssembly);
}

export function microphoneError(code) {
  switch (code) {
    case 'NotAllowedError':
    case 'SecurityError':
    case 'not-allowed':
      return 'Microphone access was denied. Allow microphone access for this site. If this browser blocks it, open the same page in Chrome or Edge.';
    case 'NotFoundError':
    case 'audio-capture':
      return 'No microphone detected. Check your input device and try again.';
    case 'NotReadableError':
    case 'AbortError':
      return 'The microphone is busy or disconnected. Close other recording apps and try again.';
    case 'permission-timeout':
      return 'Microphone access timed out. Check for a permission prompt and try again.';
    case 'no-speech':
      return 'No speech detected. Check your microphone level and speak after Listening appears.';
    case 'network':
    case 'service-not-allowed':
    case 'language-not-supported':
      return 'The browser speech service is unavailable. Try opening this page in Chrome or Edge.';
    case 'model':
      return 'The voice model could not load. Refresh the page and try again.';
    case 'transcribe':
      return 'Could not transcribe that recording. Try a shorter question in English.';
    case 'NotSupportedError':
    case 'unsupported':
      return 'Voice input is unavailable in this browser. Open this page directly in Chrome or Edge and allow microphone access.';
    default:
      return 'Could not start the microphone. Check your browser and device audio settings.';
  }
}

// All audio stays in this tab. A stopped or cancelled session cannot update the next chat.
export function localDictation({ onPhase, onText, onError }) {
  let stream, context, capture, worker, timer;
  let closed = false;

  function releaseMic() {
    capture?.disconnect();
    capture = null;
    stream?.getTracks().forEach(track => track.stop());
    stream = null;
    context?.close();
    context = null;
  }

  function abort() {
    closed = true;
    clearTimeout(timer);
    releaseMic();
    worker?.terminate();
  }

  function fail(code) {
    if (closed) return;
    abort();
    onError(code);
  }

  function transcribe({ data }) {
    if (closed || !capture) return;
    releaseMic();
    if (!data.length) return fail('no-speech');
    clearTimeout(timer);
    timer = setTimeout(() => fail('transcribe'), 60000);
    onPhase('transcribing');
    worker.postMessage(data, [data.buffer]);
  }

  async function start() {
    try {
      context = new AudioContext({ sampleRate: 16000 });
      timer = setTimeout(() => fail('permission-timeout'), 30000);
      await context.resume();
      if (closed) return;
      await context.audioWorklet.addModule('/voice/capture.js');
      if (closed) return;

      const input = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
      });
      // Permission may arrive after Cancel or navigation.
      if (closed) {
        input.getTracks().forEach(track => track.stop());
        return;
      }
      stream = input;
      stream.getAudioTracks()[0].onended = () => fail('NotReadableError');
      capture = new AudioWorkletNode(context, 'voice-capture', {
        channelCount: 1, channelCountMode: 'explicit',
      });
      capture.port.onmessage = transcribe;
      capture.onprocessorerror = () => fail('audio-capture');
      context.createMediaStreamSource(stream).connect(capture).connect(context.destination);
      clearTimeout(timer);
      timer = setTimeout(() => fail('audio-capture'), 32000);
      onPhase('listening');

      worker = new Worker('/voice/transcribe.js', { type: 'module' });
      worker.onerror = () => fail('model');
      worker.onmessage = ({ data }) => {
        if (closed) return;
        if (data.error) return fail(data.error);
        if (!data.text) return fail('no-speech');
        abort();
        onText(data.text);
      };
    } catch (error) {
      fail(error.name);
    }
  }

  start();
  return { abort, stop: () => capture?.port.postMessage('finish') };
}
