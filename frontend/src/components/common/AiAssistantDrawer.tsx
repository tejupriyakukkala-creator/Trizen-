import React, { useState } from 'react';
import { Bot, Loader2, Send, ShieldAlert, Sparkles, X } from 'lucide-react';
import { aiService } from '@/services/aiService';
import { extractApiError } from '@/services/api';
import { useAuth } from '@/context/AuthContext';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  mode?: 'llm' | 'rule-based';
}

const PROVIDER_QUICK_PROMPTS = [
  'Check my submission readiness',
  'Which documents are required?',
  'Explain my rejection remarks',
  'How can I improve my profile?',
];

const ADMIN_QUICK_PROMPTS = [
  'Summarize current queue workload',
  'What checks are required before approval?',
  'How does document security work?',
];

export function AiAssistantDrawer({
  open,
  onClose,
  contextPage = 'dashboard',
}: {
  open: boolean;
  onClose: () => void;
  contextPage?: string;
}) {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const defaultPrompts = isAdmin ? ADMIN_QUICK_PROMPTS : PROVIDER_QUICK_PROMPTS;

  const [language, setLanguage] = useState('English');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>(defaultPrompts);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: isAdmin
        ? 'Hello Administrator! Ask me about current queue metrics, compliance requirements before approval, or document vault security.'
        : 'Hi! I am your ServiceHub Onboarding Assistant. Ask me about your profile completion, required verification documents, rejection remarks, or tips to strengthen your profile.',
    },
  ]);

  if (!open) return null;

  const sendPrompt = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await aiService.assist({
        message: trimmed,
        language,
        contextPage,
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: res.reply,
          mode: res.mode,
        },
      ]);
      if (res.suggestions?.length) {
        setSuggestions(res.suggestions);
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e_${Date.now()}`,
          role: 'assistant',
          text: extractApiError(err, 'Unable to reach onboarding assistant right now.'),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendPrompt(input);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-sm">
      <div className="flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-elevated dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                ServiceHub AI Assistant
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Context-aware onboarding & compliance guide
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <select
              aria-label="Assistant language"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <option value="English">English</option>
              <option value="Spanish">Español</option>
              <option value="French">Français</option>
              <option value="Hindi">हिन्दी</option>
            </select>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Guardrail Notice */}
        <div className="flex items-center gap-2 border-b border-amber-200/70 bg-amber-50 px-4 py-2 text-[11px] text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/50 dark:text-amber-200">
          <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-600" />
          <span>
            Guidance only — AI never approves/rejects applications or certifies document authenticity.
          </span>
        </div>

        {/* Messages */}
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-xs leading-relaxed whitespace-pre-wrap ${
                  msg.role === 'user'
                    ? 'bg-indigo-600 text-white'
                    : 'border border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'
                }`}
              >
                {msg.role === 'assistant' && (
                  <div className="mb-1 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-300">
                    <Bot className="h-3 w-3" />
                    Assistant {msg.mode ? `(${msg.mode})` : ''}
                  </div>
                )}
                {msg.text}
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
              Analyzing your ServiceHub context...
            </div>
          )}
        </div>

        {/* Quick Suggestions */}
        <div className="border-t border-slate-100 px-4 pt-2.5 pb-1 dark:border-slate-800">
          <div className="flex flex-wrap gap-1.5">
            {suggestions.map((s) => (
              <button
                key={s}
                type="button"
                disabled={loading}
                onClick={() => sendPrompt(s)}
                className="rounded-full border border-indigo-200 bg-indigo-50/70 px-2.5 py-1 text-[11px] font-medium text-indigo-700 transition hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300"
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        {/* Input */}
        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-2 border-t border-slate-200 p-4 dark:border-slate-800"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask a question about onboarding..."
            className="input-field py-2 text-xs"
          />
          <button type="submit" disabled={loading || !input.trim()} className="btn-primary px-3 py-2">
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
