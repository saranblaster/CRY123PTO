import gsap from 'gsap';
import { Bot, Loader2, Send, ShieldAlert } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ChatMessage } from '../types/cryptoguard';

interface AiAssistantPanelProps {
  onThinkingChange: (thinking: boolean) => void;
}

export function AiAssistantPanel({ onThinkingChange }: AiAssistantPanelProps) {
  const { t, i18n } = useTranslation();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);

  const panelRef = useRef<HTMLDivElement | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (panelRef.current) {
      gsap.fromTo(
        panelRef.current,
        { opacity: 0, y: 14 },
        { opacity: 1, y: 0, duration: 0.35, ease: 'power3.out' }
      );
    }
  }, []);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const quickPrompts = t('assistant.quickPrompts', { returnObjects: true }) as string[];

  async function sendMessage(textToSend: string) {
    const trimmed = textToSend.trim();
    if (!trimmed || sending) return;

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setSending(true);
    onThinkingChange(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: nextHistory.map((m) => ({ role: m.role, content: m.content })),
          uiLanguage: i18n.language,
        }),
      });
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error('Unexpected non-JSON response from /api/chat.');
      }
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Assistant failed to respond');
      }

      const aiMsg: ChatMessage = {
        id: `a_${Date.now()}`,
        role: 'assistant',
        content: data.reply,
        detectedLanguage: data.detectedLanguage,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch (err) {
      const errMsg: ChatMessage = {
        id: `e_${Date.now()}`,
        role: 'assistant',
        content: err instanceof Error ? err.message : 'Unable to reach AI assistant.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        isError: true,
      };
      setMessages((prev) => [...prev, errMsg]);
    } finally {
      setSending(false);
      onThinkingChange(false);
    }
  }

  return (
    <section
      ref={panelRef}
      aria-label={t('assistant.title')}
      className="pointer-events-auto flex max-h-[calc(100vh-155px)] w-full flex-col overflow-hidden rounded-xl border border-slate-800/90 bg-[#090f1d]/92 shadow-2xl md:w-[460px]"
    >
      <div className="border-b border-slate-800/80 px-5 pt-4 pb-3">
        <h1 className="font-display flex items-center gap-2 text-lg font-bold text-slate-100">
          <Bot className="h-4.5 w-4.5 text-cyan-400" />
          <span>{t('assistant.title')}</span>
        </h1>
        <p className="mt-1 text-xs leading-relaxed text-slate-400">{t('assistant.subtitle')}</p>

        {/* Mandatory Limitation Banner */}
        <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-[11px] leading-relaxed text-amber-200">
          <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
          <span>{t('assistant.limitationNotice')}</span>
        </div>
      </div>

      {/* Chat Thread */}
      <div className="nexus-scroll flex-1 space-y-3 overflow-y-auto px-5 py-4">
        {messages.length === 0 && (
          <div className="space-y-3">
            <p className="rounded-lg border border-slate-800 bg-slate-950/65 p-3.5 text-xs leading-relaxed text-slate-300">
              {t('assistant.welcome')}
            </p>
            <div>
              <div className="mb-1.5 text-[11px] font-medium text-slate-400">
                {t('assistant.quickPromptsLabel')}
              </div>
              <div className="space-y-1.5">
                {Array.isArray(quickPrompts) &&
                  quickPrompts.map((qp, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => void sendMessage(qp)}
                      className="block w-full cursor-pointer rounded-lg border border-slate-800 bg-slate-900/80 px-3 py-2 text-left text-xs text-slate-300 transition-colors hover:border-cyan-500/50 hover:text-cyan-200"
                    >
                      {qp}
                    </button>
                  ))}
              </div>
            </div>
          </div>
        )}

        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[92%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                msg.role === 'user'
                  ? 'border border-cyan-500/35 bg-cyan-500/15 text-slate-100'
                  : msg.isError
                  ? 'border border-red-500/40 bg-red-500/10 text-red-200'
                  : 'border border-slate-800 bg-slate-950/85 text-slate-200'
              }`}
            >
              {msg.detectedLanguage && (
                <div className="mb-1 text-[10px] font-semibold text-cyan-300">
                  {t('assistant.detectedPrefix')} {msg.detectedLanguage} · {msg.timestamp}
                </div>
              )}
              {msg.content}
            </div>
          </div>
        ))}

        {sending && (
          <div className="flex items-center gap-2 text-xs text-cyan-300">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            <span>{t('assistant.thinking')}</span>
          </div>
        )}
        <div ref={scrollEndRef} />
      </div>

      {/* Message Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage(input);
        }}
        className="flex gap-2 border-t border-slate-800/80 bg-slate-950/70 px-4 py-3"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={t('assistant.inputPlaceholder')}
          className="min-h-[40px] flex-1 rounded-lg border border-slate-700/80 bg-slate-950 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          className="flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
        >
          <Send className="h-3.5 w-3.5" />
          <span>{t('assistant.sendButton')}</span>
        </button>
      </form>
    </section>
  );
}
