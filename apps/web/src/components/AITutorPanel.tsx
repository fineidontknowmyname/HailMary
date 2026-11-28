import { useState, useRef, useEffect, useCallback, type ReactNode } from 'react';
import type { Intel } from '@hailmary/types';
import { ApiError, api } from '../lib/api';
import { useAppTheme } from '../lib/ThemeProvider';
import { useModalFocusTrap } from '../hooks/useModalFocusTrap';

import { ApiErrorMessage } from './ui/ApiErrorMessage';

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

interface AITutorPanelProps {
  resource: Intel;
  user: { id: string } | null;
  onClose: () => void;
}

interface AiTutorResponse {
  ai_response: string;
}

function renderInlineMarkdown(text: string): ReactNode[] {
  const parts: ReactNode[] = [];
  const pattern = /\*\*(.+?)\*\*|`(.+?)`/g;
  let lastIndex = 0;
  let key = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    if (match[1] !== undefined) {
      parts.push(<strong key={key++}>{match[1]}</strong>);
    } else if (match[2] !== undefined) {
      parts.push(
        <code key={key++} className="bg-black/30 px-1 py-0.5 rounded font-mono text-xs">
          {match[2]}
        </code>
      );
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts;
}

export default function AITutorPanel({ resource, user, onClose }: AITutorPanelProps) {
  const { theme } = useAppTheme();
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      content: `I see you hit a wall with **${resource.title}**. What specific concept tripped you up?`
    }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const requestRef = useRef<AbortController | null>(null);
  useEffect(() => () => requestRef.current?.abort(), []);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const modalRef = useModalFocusTrap<HTMLDivElement>();

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleClose = useCallback(() => { requestRef.current?.abort(); onClose(); }, [onClose]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleClose]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || loading || !user) return;

    const userMessage = input.trim();
    const controller = new AbortController();
    requestRef.current = controller;
    setError(null); setLoading(true);

    try {
      const data = await api.post<AiTutorResponse>('/api/sessions/ai-tutor', {
        resource_id: resource.id,
        resource_title: resource.title,
        user_message: userMessage
      }, { signal: controller.signal });
      if (controller.signal.aborted) return;
      setInput('');
      setMessages(prev => [...prev, { role: 'user', content: userMessage }, { role: 'assistant', content: data.ai_response }]);
    } catch (error) {
      if (!(error instanceof ApiError && error.code === 'CANCELLED')) setError(error);
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  };

  return (
    <div
      ref={modalRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-tutor-panel-title"
      tabIndex={-1}
      className="reference-modal-drawer"
    >

      <div className="flex items-center justify-between border-b pb-4" style={{ borderColor: theme.cardBorder }}>
        <div>
          <h3 id="ai-tutor-panel-title" className="font-bold text-lg flex items-center gap-2" style={{ color: theme.heading }}>
            <span className="text-xl">🤖</span> AI Tutor
          </h3>
          <p className="text-xs truncate max-w-[250px]" style={{ color: theme.accentText }}>{resource.title}</p>
        </div>
        <button
          onClick={handleClose}
          aria-label="Close AI tutor panel"
          className="transition-colors"
          style={{ color: theme.muted }}
        >
          ✕
        </button>
      </div>

      <div className="flex-1 overflow-y-auto py-4 space-y-4" role="log" aria-live="polite" aria-label="Tutor conversation">
        {messages.map((msg, idx) => (
          <div
            key={idx}
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[85%] px-4 py-3 text-sm border ${msg.role === 'user' ? 'ml-auto' : ''}`}
              style={msg.role === 'user'
                ? { background: theme.accentText, color: theme.bgBase, borderColor: theme.accentText }
                : { background: theme.cardBg, color: theme.body, borderColor: theme.cardBorder }}
            >
              {msg.content.split('\n').map((line, i) => (
                <p key={i} className="mb-1 last:mb-0">{renderInlineMarkdown(line)}</p>
              ))}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex justify-start">
            <div
              className="rounded-2xl rounded-tl-none px-4 py-3 text-sm border flex items-center gap-2"
              style={{ background: theme.cardBg, borderColor: theme.cardBorder, color: theme.muted }}
            >
              <div className="w-2 h-2 rounded-full animate-bounce" style={{ background: theme.dim }}></div>
              <div className="w-2 h-2 rounded-full animate-bounce" style={{ background: theme.dim, animationDelay: '0.2s' }}></div>
              <div className="w-2 h-2 rounded-full animate-bounce" style={{ background: theme.dim, animationDelay: '0.4s' }}></div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {error != null && <ApiErrorMessage error={error} />}
      <form onSubmit={handleSendMessage} className="border-t pt-4" style={{ borderColor: theme.cardBorder }}>
        <div className="relative">
          <label htmlFor="ai-tutor-message" className="reference-label">[ MESSAGE ]</label>
          <input
            id="ai-tutor-message"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask your question..."
            maxLength={1000}
            disabled={loading}
            className="reference-input w-full pl-4 pr-12 py-3 text-sm disabled:opacity-50"
            style={{ background: theme.inputBg, border: `1px solid ${theme.inputBorder}`, color: theme.heading }}
          />
          <button
            type="submit"
            disabled={!input.trim() || loading}
            aria-label="Send message"
            className="icon-btn absolute right-2 top-1/2 -translate-y-1/2 disabled:opacity-50"
            style={{ background: theme.accentText, color: theme.bgBase }}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 transform rotate-90" viewBox="0 0 20 20" fill="currentColor">
              <path d="M10.894 2.553a1 1 0 00-1.788 0l-7 14a1 1 0 001.169 1.409l5-1.429A1 1 0 009 15.571V11a1 1 0 112 0v4.571a1 1 0 00.725.962l5 1.428a1 1 0 001.17-1.408l-7-14z" />
            </svg>
          </button>
        </div>
      </form>
    </div>
  );
}
