import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Copy, Paperclip, Plus, Send, Trash2, X } from 'lucide-react';
import { ToolHeader } from '../components/ToolHeader';
import { useApp } from '../context/AppContext';
import { apiFetch, getAuthToken, readFileAsDataUrl } from '../lib/api';
import type { ChatMessage, ChatThread } from '../types';

export function ChatToolPage() {
  const { updateWalletBalance, toast } = useApp();
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [model, setModel] = useState<string>('gemini-helium');
  const [prompt, setPrompt] = useState('');
  const [attachment, setAttachment] = useState<{ name: string; dataUrl: string } | null>(null);
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const streamAbortRef = useRef<AbortController | null>(null);

  const loadThreads = async () => {
    try {
      const res = await apiFetch<{ threads: ChatThread[] }>('/api/chat/threads');
      setThreads(res.threads);
      if (res.threads.length > 0 && !activeId) {
        setActiveId(res.threads[0].id);
        setMessages(res.threads[0].messages);
      }
    } catch {
      // Ignore initial empty state
    }
  };

  useEffect(() => {
    void loadThreads();
    return () => {
      streamAbortRef.current?.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: streaming ? 'auto' : 'smooth' });
  }, [messages, streaming]);

  const selectThread = (t: ChatThread) => {
    streamAbortRef.current?.abort();
    setActiveId(t.id);
    setMessages(t.messages);
    setModel(t.model || 'gemini-helium');
    setError('');
  };

  const handleNewChat = async () => {
    streamAbortRef.current?.abort();
    setError('');
    try {
      const res = await apiFetch<{ thread: ChatThread }>('/api/chat/threads', {
        method: 'POST',
        body: JSON.stringify({ title: 'New Conversation', model }),
      });
      setThreads((prev) => [res.thread, ...prev]);
      setActiveId(res.thread.id);
      setMessages([]);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not create chat.', 'error');
    }
  };

  const handleDeleteThread = async (id: string) => {
    try {
      await apiFetch(`/api/chat/threads/${id}`, { method: 'DELETE' });
      const next = threads.filter((t) => t.id !== id);
      setThreads(next);
      if (activeId === id) {
        setActiveId(next[0]?.id ?? null);
        setMessages(next[0]?.messages ?? []);
      }
      toast('Conversation deleted.', 'info');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Delete failed.', 'error');
    }
  };

  const handleFileChange = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 6 * 1024 * 1024) {
      toast('File must be smaller than 6 MB.', 'error');
      return;
    }
    try {
      const dataUrl = await readFileAsDataUrl(file);
      setAttachment({ name: file.name, dataUrl });
    } catch {
      toast('Could not read file.', 'error');
    }
  };

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    const text = prompt.trim();
    if (!text || streaming) return;
    setError('');
    setStreaming(true);

    const controller = new AbortController();
    streamAbortRef.current = controller;

    const userMsg: ChatMessage = {
      id: `local_u_${Date.now()}`,
      role: 'user',
      text,
      attachmentName: attachment?.name,
      createdAt: new Date().toISOString(),
    };
    const assistantId = `local_a_${Date.now()}`;
    const assistantMsg: ChatMessage = {
      id: assistantId,
      role: 'assistant',
      text: '',
      model,
      createdAt: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMsg, assistantMsg]);
    const sentAttachment = attachment;
    setPrompt('');
    setAttachment(null);

    let rafId = 0;
    let pendingText = '';
    const flushPending = () => {
      rafId = 0;
      if (!pendingText) return;
      const chunk = pendingText;
      pendingText = '';
      setMessages((prev) =>
        prev.map((m) => (m.id === assistantId ? { ...m, text: m.text + chunk } : m)),
      );
    };

    try {
      const token = getAuthToken();
      const res = await fetch('/api/ai/chat/stream', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        signal: controller.signal,
        body: JSON.stringify({
          threadId: activeId || '',
          message: text,
          model,
          attachmentName: sentAttachment?.name || '',
          attachmentDataUrl: sentAttachment?.dataUrl || '',
        }),
      });

      if (!res.ok) {
        const errPayload = await res.json().catch(() => ({ error: 'Chat request failed.' }));
        throw new Error(errPayload.error || 'Chat request failed.');
      }
      if (!res.body) {
        throw new Error('Streaming response body unavailable.');
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n\n');
        buffer = lines.pop() ?? '';
        for (const chunk of lines) {
          const line = chunk.trim();
          if (!line.startsWith('data:')) continue;
          const payload = JSON.parse(line.slice(5).trim()) as {
            type: string;
            text?: string;
            threadId?: string;
            thread?: {
              id: string;
              title: string;
              model: string;
              updatedAt: string;
              messages?: ChatMessage[];
            };
            walletBalance?: number;
            error?: string;
          };
          if (payload.type === 'meta' && payload.threadId) {
            setActiveId(payload.threadId);
            if (typeof payload.walletBalance === 'number') updateWalletBalance(payload.walletBalance);
          } else if (payload.type === 'delta' && payload.text) {
            pendingText += payload.text;
            if (!rafId) {
              rafId = window.requestAnimationFrame(flushPending);
            }
          } else if (payload.type === 'done') {
            if (rafId) {
              window.cancelAnimationFrame(rafId);
              rafId = 0;
            }
            flushPending();
            if (typeof payload.walletBalance === 'number') updateWalletBalance(payload.walletBalance);
            if (payload.thread) {
              const updated = payload.thread;
              setActiveId(updated.id);
              setThreads((prev) => {
                const existing = prev.find((t) => t.id === updated.id);
                const nextThread: ChatThread = existing
                  ? {
                      ...existing,
                      title: updated.title,
                      model: updated.model,
                      updatedAt: updated.updatedAt,
                      messages: [...existing.messages, ...(updated.messages ?? [])],
                    }
                  : {
                      id: updated.id,
                      userId: '',
                      title: updated.title,
                      model: updated.model,
                      messages: updated.messages ?? [],
                      createdAt: updated.updatedAt,
                      updatedAt: updated.updatedAt,
                    };
                return [nextThread, ...prev.filter((t) => t.id !== updated.id)];
              });
            }
          } else if (payload.type === 'error') {
            if (typeof payload.walletBalance === 'number') updateWalletBalance(payload.walletBalance);
            throw new Error(payload.error || 'Streaming failed.');
          }
        }
      }
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return;
      const msg = err instanceof Error ? err.message : 'Unable to complete response.';
      setError(msg);
      setMessages((prev) => prev.filter((m) => m.id !== assistantId || m.text.length > 0));
    } finally {
      if (rafId) window.cancelAnimationFrame(rafId);
      if (streamAbortRef.current === controller) streamAbortRef.current = null;
      setStreaming(false);
    }
  };

  const copyText = (text: string) => {
    void navigator.clipboard.writeText(text);
    toast('Copied to clipboard.', 'success');
  };

  return (
    <div>
      <ToolHeader
        slug="chat"
        fallbackTitle="AI Chat Assistant"
        fallbackDescription="Real-time streaming conversation with history, file uploads, and Urdu/English fluency."
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 min-h-[600px]">
        {/* Threads sidebar */}
        <aside className="lg:col-span-3 rounded-xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 p-3 flex flex-col gap-3 max-h-[640px]">
          <button
            type="button"
            onClick={handleNewChat}
            className="w-full flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            New Chat
          </button>

          <div className="flex-1 overflow-y-auto space-y-1">
            {threads.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-8">No saved chats yet.</p>
            ) : (
              threads.map((t) => (
                <div
                  key={t.id}
                  className={`group flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs cursor-pointer ${
                    activeId === t.id
                      ? 'bg-indigo-600/10 text-indigo-700 dark:text-cyan-300'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => selectThread(t)}
                    className="flex-1 text-left truncate cursor-pointer"
                  >
                    {t.title}
                  </button>
                  <button
                    type="button"
                    aria-label="Delete conversation"
                    onClick={() => void handleDeleteThread(t.id)}
                    className="opacity-60 hover:opacity-100 hover:text-red-500 cursor-pointer shrink-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
            <label className="block space-y-1">
              <span className="text-[11px] text-slate-500">Model</span>
              <select
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg text-xs bg-slate-50 dark:bg-[#060913] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
              >
                <option value="gemini-helium">gemini-helium (Standard)</option>
                <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite (Fast)</option>
              </select>
            </label>
          </div>
        </aside>

        {/* Chat stream */}
        <section className="lg:col-span-9 rounded-xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 flex flex-col max-h-[640px] min-h-[520px]">
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center space-y-2 py-16">
                <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  Start a conversation
                </h2>
                <p className="text-xs text-slate-500 max-w-sm">
                  Ask questions in English or Urdu, paste code, or attach an image/PDF to analyze together.
                </p>
              </div>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                      m.role === 'user'
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 dark:bg-[#11182D] text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    {m.attachmentName ? (
                      <p className="text-[11px] opacity-80 mb-1.5 font-mono">
                        Attached: {m.attachmentName}
                      </p>
                    ) : null}
                    {m.text || (streaming && m.role === 'assistant' ? 'Thinking…' : '')}
                  </div>
                  {m.role === 'assistant' && m.text ? (
                    <button
                      type="button"
                      onClick={() => copyText(m.text)}
                      className="mt-1 inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-indigo-500 cursor-pointer"
                    >
                      <Copy className="h-3 w-3" />
                      Copy response
                    </button>
                  ) : null}
                </div>
              ))
            )}
            <div ref={endRef} />
          </div>

          {error ? (
            <div className="mx-4 mb-2 p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          ) : null}

          <form onSubmit={handleSend} className="p-3 sm:p-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
            {attachment ? (
              <div className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-[#0D1326] text-xs">
                <span className="truncate font-mono text-slate-700 dark:text-slate-300">{attachment.name}</span>
                <button
                  type="button"
                  onClick={() => setAttachment(null)}
                  className="text-slate-500 hover:text-red-500 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : null}

            <div className="flex items-end gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,application/pdf"
                className="hidden"
                onChange={(e) => void handleFileChange(e.target.files?.[0])}
              />
              <button
                type="button"
                aria-label="Attach image or PDF"
                onClick={() => fileInputRef.current?.click()}
                className="p-2.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
              >
                <Paperclip className="h-4 w-4" />
              </button>
              <textarea
                rows={1}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSend(e);
                  }
                }}
                placeholder="Ask anything in English or Urdu…"
                className="flex-1 resize-none px-3.5 py-2.5 rounded-lg text-sm bg-slate-50 dark:bg-[#060913] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500 max-h-36"
              />
              <button
                type="submit"
                disabled={streaming || !prompt.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white cursor-pointer shrink-0"
              >
                <Send className="h-4 w-4" />
                <span className="hidden sm:inline">{streaming ? 'Streaming' : 'Send'}</span>
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
