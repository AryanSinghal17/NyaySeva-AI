import { useEffect, useRef, useState } from 'react';
import {
  ArrowUp, Check, Copy, ImagePlus, Landmark, Mic, Plus, Scale, Shield,
  ShoppingBag, Sparkles, Square, X,
} from 'lucide-react';
import { useAccount } from '../context/useAccount';
import PhotoPreview from '../components/PhotoPreview';
import useVoice from '../components/useVoice';
import { supportsLocalVoice } from '../services/dictation';
import { live, loadChat, request, saveChat } from '../services/session';
import { getMyCases } from '../services/cases';
import useApi from '../services/useApi';
import { photoError, sampleReply, sendQuestion } from '../services/assistant';

const prompts = [
  [Landmark, 'Court notice', 'What should I check on my hearing notice?'],
  [ShoppingBag, 'Consumer issue', 'How do I explain a refund dispute?'],
  [Shield, 'Police complaint', 'Help me prepare a lost phone complaint.'],
];

function AiAssistant({ cases }) {
  const { endSession } = useAccount();
  const [saved] = useState(loadChat);
  const [turns, setTurns] = useState(live ? [] : saved?.turns || []);
  const [caseId, setCaseId] = useState(saved?.caseId || '');
  const [question, setQuestion] = useState('');
  const [photo, setPhoto] = useState(null);
  const [pending, setPending] = useState(null);
  const [loading, setLoading] = useState(live && !!saved);
  const [restoreFailed, setRestoreFailed] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(null);
  const [dragging, setDragging] = useState(false);
  const chatId = useRef(live ? saved : null);
  const sending = useRef(null);
  const fileInput = useRef(null);
  const input = useRef(null);
  const body = useRef(null);
  const caseList = useApi(getMyCases);
  const choices = live ? caseList.data || [] : cases;
  const selectedCase = choices.find(item => String(item.id) === caseId);
  const voice = useVoice(transcript => {
    setQuestion(value => [value, transcript].filter(Boolean).join(' ').slice(0, 2000));
    input.current?.focus();
  }, setError);
  const recording = voice.phase === 'listening';
  const voiceBusy = voice.phase !== 'idle';
  const voiceStatus = {
    opening: 'Allow microphone access to start dictation…',
    listening: 'Listening… Pause or press stop to finish.',
    transcribing: 'Transcribing… Review the text before sending.',
  }[voice.phase];
  const micLabel = recording ? 'Stop listening' : voiceBusy ? 'Cancel dictation' : 'Voice input';

  useEffect(() => {
    if (live && saved) {
      const controller = new AbortController();
      sending.current = controller;
      request('/ai/chat', { chatId: saved, signal: controller.signal })
        .then(result => {
          if (controller.signal.aborted) return;
          setTurns(result.turns);
          setCaseId(result.caseId || '');
          if (!result.turns.length) {
            chatId.current = null;
            saveChat(null);
          }
        })
        .catch(err => {
          if (controller.signal.aborted) return;
          if (err.status === 401) endSession('Please log in again.');
          else setRestoreFailed(true);
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }
    return () => sending.current?.abort();
  }, [saved, endSession]);

  useEffect(() => {
    if (body.current) body.current.scrollTop = body.current.scrollHeight;
  }, [pending, turns, loading]);

  function attach(files) {
    if (!files?.length || pending) return;
    const message = files.length > 1 ? 'Select just one photo.' : photoError(files[0]);
    setError(message);
    if (message) return;
    setPhoto(files[0]);
    input.current?.focus();
  }

  async function reset(nextCase = '') {
    sending.current?.abort();
    voice.stop();
    setRestoreFailed(false);
    setError('');
    setPending(null);
    setCopied(null);
    setPhoto(null);
    setQuestion('');
    setTurns([]);
    setCaseId(nextCase);
    const previous = chatId.current;
    chatId.current = null;
    saveChat(null);
    if (previous) {
      const controller = new AbortController();
      sending.current = controller;
      setLoading(true);
      try {
        await request('/ai/chat', { method: 'DELETE', chatId: previous, signal: controller.signal });
      } catch (err) {
        if (err.status === 401) endSession('Please log in again.');
        else if (!controller.signal.aborted) setError('The tab was cleared. Server cleanup could not be confirmed.');
      } finally {
        setLoading(false);
      }
    }
    input.current?.focus();
  }

  async function send(text = question) {
    const message = text.trim();
    if (loading || restoreFailed || pending || voiceBusy || (!message && !photo)) return;
    if (caseId && !selectedCase) {
      setError('This case is unavailable. Start a new chat or select another case.');
      return;
    }
    const controller = new AbortController();
    sending.current = controller;
    const turn = { question: message || 'Explain the attached photo.', photo };
    voice.stop();
    setError('');
    setPending(turn);
    setPhoto(null);
    setQuestion('');
    try {
      let completed;
      if (live) {
        const result = await sendQuestion(message, photo, chatId.current, controller.signal, caseId);
        if (controller.signal.aborted) return;
        completed = { ...turn, reply: result.reply };
        chatId.current = result.chatId;
        saveChat(result.chatId);
      } else {
        await new Promise(resolve => setTimeout(resolve, 400));
        if (controller.signal.aborted) return;
        const answer = sampleReply(message, photo, turns, selectedCase);
        completed = { ...turn, offTopic: !answer, reply: answer || 'Please ask a question related to law.' };
      }
      const conversation = [...turns, completed].slice(-8);
      setTurns(conversation);
      if (!live) {
        saveChat({ caseId, turns: conversation.map(({ question, reply, offTopic }) => ({ question, reply, offTopic })) });
      }
    } catch (err) {
      if (controller.signal.aborted) return;
      if (err.status === 401) {
        endSession('Your session expired. Please log in again.');
        return;
      }
      setQuestion(text);
      setPhoto(photo);
      setError(err.message || 'Unable to send. Please try again.');
    } finally {
      if (!controller.signal.aborted) {
        setPending(null);
        input.current?.focus();
      }
    }
  }

  async function copy(text, index) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(index);
      setTimeout(() => setCopied(null), 1800);
    } catch {
      setError('Select the reply and copy it manually.');
    }
  }

  const thread = pending ? [...turns, pending] : turns;

  return (
    <section className="chat-board" aria-label="AI Assistant">
      <div className="chat-toolbar">
        <h1><Sparkles /> NyaySeva AI</h1>
        {caseList.error ? (
          <button className="text-link" onClick={caseList.reload}>Retry case list</button>
        ) : (
          <select aria-label="Case context" title="Changing cases starts a new chat" value={caseId}
            disabled={loading || restoreFailed || caseList.loading || !!pending}
            onChange={event => reset(event.target.value)}>
            <option value="">{caseList.loading ? 'Loading cases…' : 'General question'}</option>
            {caseId && !selectedCase && <option value={caseId}>Case unavailable</option>}
            {choices.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
          </select>
        )}
        <button className="btn secondary" disabled={loading} onClick={() => reset()}><Plus /> New Chat</button>
      </div>
      <div className="chat-scroll" ref={body}>
        {loading ? <p role="status" className="loading">Loading conversation…</p> : !thread.length ? (
          <div className="chat-empty">
            <div className="chat-symbol"><Scale /><Sparkles /></div>
            <h2>How can I help you today?</h2>
            <p>Ask a legal question, speak or share a photo of your notice.</p>
            <div className="prompt-grid">
              {prompts.map(([Icon, label, text]) => (
                <button key={label} onClick={() => { setQuestion(text); input.current?.focus(); }}>
                  <Icon /><b>{label}</b><span>{text}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="thread" aria-live="polite">
            {thread.map((turn, index) => (
              <div className="turn" key={index}>
                <div className="bubble">{turn.photo && <PhotoPreview file={turn.photo} />}{turn.question}</div>
                <section className="answer">
                  <span className="icon-tile"><Sparkles /></span>
                  <div>
                    <h3>NyaySeva AI</h3>
                    {turn.reply ? <>
                      <p>{turn.reply}</p>
                      <div className="answer-buttons">
                        <button onClick={() => copy(turn.reply, index)}>
                          {copied === index ? <Check /> : <Copy />}{copied === index ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                    </> : <p className="thinking" role="status">Preparing your reply…</p>}
                  </div>
                </section>
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="composer-area">
        {restoreFailed && (
          <p className="error" role="alert">Could not restore the conversation. Refresh to retry or start a new chat.</p>
        )}
        {error && <p className="error" role="alert">{error}</p>}
        {voiceStatus && (
          <div className="voice-status" role="status">
            <Mic size={16} /> {voiceStatus}
            <button className="text-link" type="button" onClick={voice.stop}>Cancel</button>
          </div>
        )}
        <form className={dragging ? 'composer dragging' : 'composer'} onSubmit={event => { event.preventDefault(); send(); }}
          onDragOver={event => { event.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={event => { event.preventDefault(); setDragging(false); attach(event.dataTransfer.files); }}>
          {photo && <div className="attached">
            <PhotoPreview file={photo} onError={() => { setPhoto(null); setError('Could not open this image. Choose another photo.'); }} />
            <span>{photo.name}</span>
            <button className="icon-btn" type="button" aria-label="Remove photo" onClick={() => setPhoto(null)}><X /></button>
          </div>}
          <textarea rows={2} aria-label="Message NyaySeva AI" readOnly={!!pending} maxLength={2000} ref={input}
            placeholder={recording ? 'Listening…' : 'Ask NyaySeva AI…'} value={question}
            onChange={event => setQuestion(event.target.value)}
            onPaste={event => {
              if (event.clipboardData.files.length) {
                event.preventDefault();
                attach(event.clipboardData.files);
              }
            }}
            onKeyDown={event => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                send();
              }
            }} />
          <div className="compose-actions">
            <input ref={fileInput} type="file" hidden accept="image/jpeg,image/png,image/webp"
              onChange={event => { attach(event.target.files); event.target.value = ''; }} />
            <button className="btn secondary" type="button" disabled={!!pending} onClick={() => fileInput.current.click()}>
              <ImagePlus /> {photo ? 'Replace photo' : 'Add photo'}
            </button>
            <button className="icon-btn" type="button" disabled={!!pending || loading || restoreFailed}
              onClick={voice.dictate} aria-pressed={voiceBusy} aria-label={micLabel}
              title={voiceBusy ? micLabel : supportsLocalVoice() ? 'Dictate in English on this device' : 'Use browser dictation'}>
              {recording ? <Square /> : voiceBusy ? <X /> : <Mic />}
            </button>
            <button className="send" type="submit" aria-label="Send message" disabled={loading || restoreFailed || voiceBusy || !!pending || (!question.trim() && !photo)}>
              <ArrowUp />
            </button>
          </div>
        </form>
        <p className="caption">
          {live
            ? 'We don’t show your chats to other users.'
            : 'Demo replies only. Photos stay in this tab and aren’t analysed.'}
          {' '}AI can make mistakes. Check with a lawyer before you act.
        </p>
      </div>
    </section>
  );
}

export default AiAssistant;
