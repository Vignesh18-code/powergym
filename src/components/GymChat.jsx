import {Fragment, useCallback, useEffect, useRef, useState} from 'react';
import {QUICK_QUESTIONS, WHATSAPP_DISPLAY, whatsappLink} from '../chat/gymFacts';
import {fallbackAnswer, isPriceQuestion} from '../chat/fallback';
import './GymChat.css';

// The AI runs behind /api/chat on the Power Gym server (the OpenAI key stays there).
// A static host (GitHub Pages) has no server, so the built-in answers are used unless
// VITE_CHAT_API_URL points at the deployed server.
const API_URL = import.meta.env.VITE_CHAT_API_URL
  || (typeof location !== 'undefined' && location.hostname.endsWith('github.io') ? '' : '/api/chat');
const STORAGE_KEY = 'powergym-chat-v1';
const LOGO = '/assets/powergym/favicon-64.png';
const WELCOME = {role: 'assistant', content: "Hi! 👋 I'm the **Power Gym assistant**. Ask me anything about our 24/7 gym in Al Karama: classes, personal training, location, trainers or our socials."};

const load = () => {
  try { const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY)); return Array.isArray(saved) && saved.length ? saved : [WELCOME]; }
  catch { return [WELCOME]; }
};

// Minimal, safe formatting: **bold**, "- " bullets, line breaks, [label](url) and bare links.
// Everything is rendered as React text/elements; no HTML from the reply is injected.
const TOKEN = /(\[[^\]\n]{1,80}\]\(https?:\/\/[^\s)]+\)|https?:\/\/[^\s)<>"]*[^\s)<>".,!?;:']|\+971[\d ]{9,12}\d)/g;
const linkLabel = url => url.includes('wa.me') ? 'Chat on WhatsApp' : url.includes('google.com/maps') ? 'Open in Google Maps'
  : url.includes('instagram.com') ? 'Instagram' : url.includes('facebook.com') ? 'Facebook' : url.includes('youtube.com') ? 'YouTube'
  : url.replace(/^https?:\/\/(www\.)?/, '').replace(/[/?#].*$/, '');
function inline(text, keyBase) {
  const out = [];
  text.split(/(\*\*[^*]+\*\*)/g).forEach((part, i) => {
    if (/^\*\*[^*]+\*\*$/.test(part)) { out.push(<strong key={`${keyBase}b${i}`}>{part.slice(2, -2)}</strong>); return; }
    part.split(TOKEN).forEach((piece, j) => {
      if (!piece) return;
      const key = `${keyBase}t${i}-${j}`;
      const markdown = piece.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
      const url = markdown ? markdown[2] : /^https?:\/\//.test(piece) ? piece : null;
      if (url) out.push(<a key={key} href={url} target="_blank" rel="noopener noreferrer">{markdown ? markdown[1] : linkLabel(url)}</a>);
      else if (/^\+971/.test(piece)) out.push(<a key={key} href={`tel:${piece.replace(/\s/g, '')}`}>{piece}</a>);
      else out.push(<Fragment key={key}>{piece}</Fragment>);
    });
  });
  return out;
}
function Formatted({text}) {
  const lines = String(text).split('\n');
  const blocks = [];
  let list = null;
  lines.forEach((line, index) => {
    const bullet = line.match(/^\s*[-•*]\s+(.*)$/);
    if (bullet) { (list ||= []).push(<li key={index}>{inline(bullet[1], `l${index}`)}</li>); return; }
    if (list) { blocks.push(<ul key={`u${index}`}>{list}</ul>); list = null; }
    if (line.trim()) blocks.push(<p key={index}>{inline(line, `p${index}`)}</p>);
  });
  if (list) blocks.push(<ul key="u-end">{list}</ul>);
  return blocks;
}

export default function GymChat() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState(load);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const listRef = useRef(null);
  const inputRef = useRef(null);
  const launcherRef = useRef(null);

  useEffect(() => { try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-30))); } catch { /* private mode */ } }, [messages]);
  useEffect(() => { const list = listRef.current; if (list) list.scrollTop = list.scrollHeight; }, [messages, busy, open]);
  useEffect(() => {
    if (!open) return undefined;
    const frame = requestAnimationFrame(() => inputRef.current?.focus({preventScroll: true}));
    const onKey = event => { if (event.key === 'Escape') { setOpen(false); launcherRef.current?.focus(); } };
    document.addEventListener('keydown', onKey);
    document.body.classList.add('gym-chat-open');
    return () => { cancelAnimationFrame(frame); document.removeEventListener('keydown', onKey); document.body.classList.remove('gym-chat-open'); };
  }, [open]);

  const ask = useCallback(async question => {
    const text = question.trim();
    if (!text || busy) return;
    const history = [...messages, {role: 'user', content: text}];
    setMessages(history);
    setInput('');
    setBusy(true);
    let reply = null;
    if (API_URL) {
      try {
        const response = await fetch(API_URL, {method: 'POST', headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({messages: history.filter(m => m !== WELCOME).slice(-12).map(({role, content}) => ({role, content}))})});
        const data = await response.json().catch(() => ({}));
        if (response.ok && data.reply) reply = {content: data.reply, whatsapp: isPriceQuestion(text)};
      } catch { /* fall back below */ }
    }
    if (!reply) { const local = fallbackAnswer(text); reply = {content: local.reply, whatsapp: local.whatsapp}; }
    setMessages(current => [...current, {role: 'assistant', content: reply.content, whatsapp: reply.whatsapp}]);
    setBusy(false);
  }, [busy, messages]);

  // Composer grows with the text up to ~4 lines, then scrolls.
  const grow = element => { element.style.height = 'auto'; element.style.height = `${Math.min(element.scrollHeight, 110)}px`; };
  useEffect(() => { if (!input && inputRef.current) inputRef.current.style.height = ''; }, [input]);
  const submit = event => { event.preventDefault(); ask(input); };
  const reset = () => { setMessages([WELCOME]); setInput(''); inputRef.current?.focus(); };
  const showChips = messages.length <= 1 && !busy;

  return (
    <div className={`gym-chat${open ? ' is-open' : ''}`}>
      <section id="gym-chat-panel" className="gym-chat__panel" role="dialog" aria-modal="false" aria-label="Power Gym assistant" hidden={!open}>
        <header className="gym-chat__header">
          <img className="gym-chat__avatar" src={LOGO} alt="" width="44" height="44" />
          <div className="gym-chat__title">
            <strong>Power Gym<em>AI</em></strong>
            <span><i className="gym-chat__dot" aria-hidden="true" />Online 24/7 · instant replies</span>
          </div>
          <a className="gym-chat__icon gym-chat__icon--wa" href={whatsappLink()} target="_blank" rel="noopener noreferrer" aria-label={`Chat on WhatsApp ${WHATSAPP_DISPLAY}`} title="WhatsApp">
            <i className="fab fa-whatsapp" aria-hidden="true" />
          </a>
          <button type="button" className="gym-chat__icon" onClick={reset} aria-label="Start a new chat" title="New chat"><i className="fas fa-redo-alt" aria-hidden="true" /></button>
          <button type="button" className="gym-chat__icon" onClick={() => { setOpen(false); launcherRef.current?.focus(); }} aria-label="Close chat" title="Close"><i className="fas fa-times" aria-hidden="true" /></button>
        </header>

        <div className="gym-chat__messages" ref={listRef} aria-live="polite">
          {messages.map((message, index) => (
            <div key={index} className={`gym-chat__row gym-chat__row--${message.role}`}>
              <div className="gym-chat__bubble" dir="auto"><Formatted text={message.content} /></div>
              {message.whatsapp && (
                <a className="gym-chat__wa-card" href={whatsappLink('Hi Power Gym! I would like to know about membership and prices.')} target="_blank" rel="noopener noreferrer">
                  <i className="fab fa-whatsapp" aria-hidden="true" />
                  <span><strong>Chat on WhatsApp</strong><small>{WHATSAPP_DISPLAY} · prices &amp; offers</small></span>
                  <i className="fas fa-arrow-right" aria-hidden="true" />
                </a>
              )}
            </div>
          ))}
          {busy && <div className="gym-chat__row gym-chat__row--assistant"><div className="gym-chat__bubble gym-chat__typing" aria-label="Assistant is typing"><span /><span /><span /></div></div>}
          {showChips && (
            <div className="gym-chat__chips" aria-label="Suggested questions">
              {QUICK_QUESTIONS.map(question => <button type="button" key={question} onClick={() => ask(question)}>{question}</button>)}
            </div>
          )}
        </div>

        <form className="gym-chat__composer" onSubmit={submit}>
          <textarea ref={inputRef} rows={1} dir="auto" value={input} maxLength={600} placeholder="Type your question…"
            aria-label="Your question" onChange={event => { setInput(event.target.value); grow(event.target); }}
            onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); ask(input); } }} />
          <button type="submit" className="gym-chat__send" disabled={!input.trim() || busy} aria-label="Send"><i className="fas fa-paper-plane" aria-hidden="true" /></button>
        </form>
        <p className="gym-chat__note">AI assistant for Power Gym. For prices, our team replies on <a href={whatsappLink()} target="_blank" rel="noopener noreferrer">WhatsApp</a>.</p>
      </section>

      <button type="button" ref={launcherRef} className="gym-chat__launcher" aria-expanded={open} aria-controls="gym-chat-panel"
        aria-label={open ? 'Close Power Gym assistant' : 'Chat with Power Gym'} onClick={() => setOpen(value => !value)}>
        <i className={open ? 'fas fa-times' : 'fas fa-comments'} aria-hidden="true" />
        {!open && <span className="gym-chat__launcher-label">Ask Power Gym</span>}
      </button>
    </div>
  );
}
