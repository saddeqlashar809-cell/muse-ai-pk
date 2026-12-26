// Auth token stays strictly in JS memory (never persisted in localStorage/sessionStorage).
let memoryToken: string | null = null;

export function getAuthToken(): string | null {
  return memoryToken;
}

export function setAuthToken(token: string | null): void {
  memoryToken = token;
}

export function mediaUrlWithAuth(url?: string): string {
  if (!url) return '';
  if (!url.startsWith('/api/media/')) return url;
  if (!memoryToken) return url;
  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}t=${encodeURIComponent(memoryToken)}`;
}

const inflightGets = new Map<string, Promise<unknown>>();

export async function apiFetch<T = unknown>(
  url: string,
  options: RequestInit = {},
): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const dedupKey = method === 'GET' && !options.signal ? `${memoryToken || ''}:${url}` : '';
  if (dedupKey) {
    const existing = inflightGets.get(dedupKey);
    if (existing) return existing as Promise<T>;
  }

  const exec = (async (): Promise<T> => {
    const headers: Record<string, string> = {
      ...(options.headers as Record<string, string> | undefined),
    };
    if (options.body && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }
    if (memoryToken) {
      headers.Authorization = `Bearer ${memoryToken}`;
    }
    const res = await fetch(url, { ...options, headers });
    const contentType = res.headers.get('content-type') || '';
    const data = contentType.includes('application/json') ? await res.json() : await res.text();
    if (!res.ok) {
      const message =
        typeof data === 'object' && data && 'error' in data
          ? String((data as { error: unknown }).error)
          : `Request failed (HTTP ${res.status})`;
      const err = new Error(message) as Error & { status?: number; payload?: unknown };
      err.status = res.status;
      err.payload = data;
      throw err;
    }
    return data as T;
  })();

  if (dedupKey) {
    inflightGets.set(dedupKey, exec);
    exec.finally(() => {
      if (inflightGets.get(dedupKey) === exec) {
        inflightGets.delete(dedupKey);
      }
    });
  }
  return exec;
}

export interface AiStreamResult {
  result: string;
  walletBalance?: number;
}

export async function streamAiPost(
  url: string,
  body: Record<string, unknown>,
  callbacks: {
    onMeta?: (meta: { walletBalance?: number; model?: string }) => void;
    onDelta: (accumulatedText: string, chunk: string) => void;
    signal?: AbortSignal;
  },
): Promise<AiStreamResult> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'text/event-stream',
  };
  if (memoryToken) {
    headers.Authorization = `Bearer ${memoryToken}`;
  }
  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({ ...body, stream: true }),
    signal: callbacks.signal,
  });

  if (!res.ok) {
    const errPayload = await res.json().catch(() => ({ error: `Request failed (HTTP ${res.status})` }));
    const err = new Error(errPayload.error || `Request failed (HTTP ${res.status})`) as Error & {
      status?: number;
      payload?: unknown;
    };
    err.status = res.status;
    err.payload = errPayload;
    throw err;
  }

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('text/event-stream') || !res.body) {
    const json = (await res.json()) as { result: string; walletBalance?: number };
    callbacks.onDelta(json.result || '', json.result || '');
    return { result: json.result || '', walletBalance: json.walletBalance };
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let accumulated = '';
  let walletBalance: number | undefined;
  let rafId = 0;
  let lastChunk = '';

  const flush = () => {
    rafId = 0;
    callbacks.onDelta(accumulated, lastChunk);
    lastChunk = '';
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const blocks = buffer.split('\n\n');
      buffer = blocks.pop() ?? '';
      for (const block of blocks) {
        const line = block.trim();
        if (!line.startsWith('data:')) continue;
        const payload = JSON.parse(line.slice(5).trim()) as {
          type: string;
          text?: string;
          result?: string;
          walletBalance?: number;
          model?: string;
          error?: string;
        };
        if (payload.type === 'meta') {
          if (typeof payload.walletBalance === 'number') walletBalance = payload.walletBalance;
          callbacks.onMeta?.({ walletBalance: payload.walletBalance, model: payload.model });
        } else if (payload.type === 'delta' && payload.text) {
          accumulated += payload.text;
          lastChunk += payload.text;
          if (!rafId) {
            rafId = window.requestAnimationFrame(flush);
          }
        } else if (payload.type === 'done') {
          if (typeof payload.walletBalance === 'number') walletBalance = payload.walletBalance;
          if (typeof payload.result === 'string' && payload.result.length > accumulated.length) {
            accumulated = payload.result;
          }
          if (rafId) {
            window.cancelAnimationFrame(rafId);
            rafId = 0;
          }
          callbacks.onDelta(accumulated, lastChunk);
          lastChunk = '';
        } else if (payload.type === 'error') {
          if (rafId) {
            window.cancelAnimationFrame(rafId);
            rafId = 0;
          }
          const err = new Error(payload.error || 'AI generation failed.') as Error & { payload?: unknown };
          err.payload = payload;
          throw err;
        }
      }
    }
  } finally {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
    }
  }

  return { result: accumulated, walletBalance };
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read selected file.'));
    reader.readAsDataURL(file);
  });
}

export function downloadTextFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function formatDateShort(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-PK', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

export function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('en-PK', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}
