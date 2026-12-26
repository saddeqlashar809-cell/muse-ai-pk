import { GoogleGenAI } from '@google/genai';

function getApiKey(): string {
  const raw = (process.env.GEMINI_API_KEY ?? '').trim();
  const key = raw.replace(/^(['"])([\s\S]*)\1$/, '$2').trim();
  if (!key || key === 'MY_GEMINI_API_KEY') {
    return '';
  }
  return key;
}

export function isGeminiConfigured(): boolean {
  return Boolean(getApiKey());
}

let cachedAi: GoogleGenAI | null = null;
let cachedAudioAi: GoogleGenAI | null = null;
let cachedMediaBetaAi: GoogleGenAI | null = null;
let cachedKey = '';

function resetIfKeyChanged() {
  const current = getApiKey();
  if (current !== cachedKey) {
    cachedKey = current;
    cachedAi = null;
    cachedAudioAi = null;
    cachedMediaBetaAi = null;
  }
}

export function getAiClient(): GoogleGenAI {
  resetIfKeyChanged();
  const key = getApiKey();
  if (!key) {
    throw new Error('PROVIDER_NOT_CONFIGURED: Server GEMINI_API_KEY is not configured in environment secrets.');
  }
  if (!cachedAi) {
    cachedAi = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        timeout: 60_000,
        headers: { 'User-Agent': 'aistudio-build' },
      },
    });
  }
  return cachedAi;
}

export function getAudioAiClient(): GoogleGenAI {
  resetIfKeyChanged();
  const key = getApiKey();
  if (!key) {
    throw new Error('PROVIDER_NOT_CONFIGURED: Server GEMINI_API_KEY is not configured in environment secrets.');
  }
  if (!cachedAudioAi) {
    cachedAudioAi = new GoogleGenAI({
      apiKey: key,
      apiVersion: 'v1beta',
      httpOptions: {
        timeout: 120_000,
        headers: { 'User-Agent': 'aistudio-build' },
      },
    });
  }
  return cachedAudioAi;
}

export function getMediaBetaAiClient(): GoogleGenAI {
  resetIfKeyChanged();
  const key = getApiKey();
  if (!key) {
    throw new Error('PROVIDER_NOT_CONFIGURED: Server GEMINI_API_KEY is not configured in environment secrets.');
  }
  if (!cachedMediaBetaAi) {
    cachedMediaBetaAi = new GoogleGenAI({
      apiKey: key,
      apiVersion: 'v1beta',
      httpOptions: {
        timeout: 300_000,
        headers: { 'User-Agent': 'aistudio-build' },
      },
    });
  }
  return cachedMediaBetaAi;
}

export function formatProviderError(err: unknown): { message: string; status: number; code: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();
  if (raw.includes('PROVIDER_NOT_CONFIGURED')) {
    return {
      status: 503,
      code: 'PROVIDER_NOT_CONFIGURED',
      message: 'This AI provider is not configured on the server yet. Your credits have been refunded.',
    };
  }
  if (lower.includes('timeout') || lower.includes('timed out') || lower.includes('etimedout') || lower.includes('aborterror')) {
    return {
      status: 504,
      code: 'PROVIDER_TIMEOUT',
      message: 'The AI request timed out before finishing. Your credits have been refunded — please try again.',
    };
  }
  if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED') || lower.includes('quota')) {
    return {
      status: 429,
      code: 'PROVIDER_QUOTA_OR_BILLING',
      message: 'This model requires a billing-enabled API key or higher quota. Your credits have been refunded.',
    };
  }
  if (raw.includes('403') || raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      code: 'PROVIDER_AUTH_ERROR',
      message: 'Provider rejected the configured server credentials or requires a paid-tier key. Your credits have been refunded.',
    };
  }
  if (raw.includes('404') || raw.includes('NOT_FOUND')) {
    return {
      status: 502,
      code: 'PROVIDER_MODEL_UNAVAILABLE',
      message: 'The selected AI model is unavailable on the current API tier. Your credits have been refunded.',
    };
  }
  return {
    status: 502,
    code: 'PROVIDER_ERROR',
    message: raw.length > 260 ? `${raw.slice(0, 260)}…` : raw,
  };
}

export type TextThinkingLevel = 'minimal' | 'low' | 'medium';

function buildTextGenerationConfig(model: string, thinkingLevel?: TextThinkingLevel) {
  if (model === 'gemini-helium' && thinkingLevel) {
    return { thinking_level: thinkingLevel };
  }
  return undefined;
}

export const ALLOWED_TEXT_MODELS = new Set([
  'gemini-helium',
  'gemini-3.5-flash-lite',
  'gemini-4-neon',
  'gemini-4-hydrogen',
]);

export async function generateTextWithGemini(params: {
  model: string;
  prompt: string;
  systemInstruction?: string;
  attachment?: { mimeType: string; dataBase64: string };
  thinkingLevel?: TextThinkingLevel;
  signal?: AbortSignal;
}): Promise<string> {
  const ai = getAiClient();
  const model = ALLOWED_TEXT_MODELS.has(params.model) ? params.model : 'gemini-helium';

  const input = params.attachment
    ? [
        params.attachment.mimeType === 'application/pdf'
          ? { type: 'document' as const, mime_type: params.attachment.mimeType, data: params.attachment.dataBase64 }
          : { type: 'image' as const, mime_type: params.attachment.mimeType, data: params.attachment.dataBase64 },
        { type: 'text' as const, text: params.prompt },
      ]
    : params.prompt;

  const generationConfig = buildTextGenerationConfig(model, params.thinkingLevel ?? 'low');

  const interaction = await ai.interactions.create(
    {
      model,
      input,
      system_instruction: params.systemInstruction,
      ...(generationConfig ? { generation_config: generationConfig } : {}),
      store: false,
    },
    params.signal ? { signal: params.signal } : undefined,
  );

  const text = interaction.output_text ?? '';
  if (!text.trim()) {
    throw new Error('The AI provider returned an empty response.');
  }
  return text;
}

export async function streamTextWithGemini(params: {
  model: string;
  prompt: string;
  systemInstruction?: string;
  attachment?: { mimeType: string; dataBase64: string };
  thinkingLevel?: TextThinkingLevel;
  signal?: AbortSignal;
  onDelta: (chunk: string) => void;
}): Promise<string> {
  const ai = getAiClient();
  const model = ALLOWED_TEXT_MODELS.has(params.model) ? params.model : 'gemini-helium';

  const input = params.attachment
    ? [
        params.attachment.mimeType === 'application/pdf'
          ? { type: 'document' as const, mime_type: params.attachment.mimeType, data: params.attachment.dataBase64 }
          : { type: 'image' as const, mime_type: params.attachment.mimeType, data: params.attachment.dataBase64 },
        { type: 'text' as const, text: params.prompt },
      ]
    : params.prompt;

  const generationConfig = buildTextGenerationConfig(model, params.thinkingLevel ?? 'minimal');

  const stream = await ai.interactions.create(
    {
      model,
      input,
      system_instruction: params.systemInstruction,
      ...(generationConfig ? { generation_config: generationConfig } : {}),
      stream: true,
      store: false,
    },
    params.signal ? { signal: params.signal } : undefined,
  );

  let fullText = '';
  for await (const event of stream) {
    if (params.signal?.aborted) break;
    if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
      fullText += event.delta.text;
      params.onDelta(event.delta.text);
    }
  }
  if (!fullText.trim()) {
    throw new Error('The AI provider returned an empty response.');
  }
  return fullText;
}

export async function generateVoiceWithGemini(params: {
  text: string;
  voice: string;
  language: string;
  style?: string;
  model?: string;
}): Promise<{ base64: string; mimeType: string }> {
  const audioAi = getAudioAiClient();
  const allowedVoices = new Set(['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr']);
  const voice = allowedVoices.has(params.voice) ? params.voice : 'Kore';
  const model = params.model === 'gemini-3.8-flash-tts' ? 'gemini-3.8-flash-tts' : 'gemini-3.8-flash-lite-tts';

  const interaction = await audioAi.interactions.create({
    model,
    input: [
      {
        type: 'text',
        text: params.text,
        annotations: [
          {
            type: 'speech_metadata',
            style: params.style?.trim() || 'Clear, natural studio narrator',
          },
        ],
      },
    ],
    response_format: { type: 'audio' },
    generation_config: {
      speech_config: [
        {
          language: params.language || 'en-US',
          voice,
        },
      ],
    },
    store: false,
  });

  const audio = interaction.output_audio;
  if (!audio?.data) {
    throw new Error(`No audio output returned (status: ${interaction.status ?? 'unknown'})`);
  }
  return {
    base64: audio.data,
    mimeType: audio.mime_type || 'audio/wav',
  };
}

export async function generateImageWithGemini(params: {
  prompt: string;
  aspectRatio?: string;
  style?: string;
  sourceImage?: { mimeType: string; dataBase64: string };
  model?: string;
}): Promise<{ base64: string; mimeType: string }> {
  const ai = getAiClient();
  const allowedRatios = new Set(['1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3']);
  const aspectRatio = params.aspectRatio && allowedRatios.has(params.aspectRatio) ? params.aspectRatio : '1:1';
  const model = params.model === 'gemini-nano-banana-3' ? 'gemini-nano-banana-3' : 'gemini-3.1-flash-lite-image';
  const fullPrompt = params.style ? `${params.prompt}. Visual style: ${params.style}.` : params.prompt;

  const input = params.sourceImage
    ? [
        { type: 'image' as const, data: params.sourceImage.dataBase64, mime_type: params.sourceImage.mimeType },
        { type: 'text' as const, text: fullPrompt },
      ]
    : fullPrompt;

  const interaction = await ai.interactions.create({
    model,
    input,
    response_format: {
      type: 'image',
      aspect_ratio: aspectRatio as '1:1',
    },
    store: false,
  });

  const img = interaction.output_image;
  if (!img?.data) {
    throw new Error(`No image output returned (status: ${interaction.status ?? 'unknown'})`);
  }
  return {
    base64: img.data,
    mimeType: img.mime_type || 'image/png',
  };
}

export async function generateVideoWithGemini(params: {
  prompt: string;
  aspectRatio?: string;
  durationSeconds?: number;
  sourceImage?: { mimeType: string; dataBase64: string };
}): Promise<{ buffer: Buffer; mimeType: string }> {
  const mediaBetaAi = getMediaBetaAiClient();
  const aspectRatio = params.aspectRatio === '9:16' ? '9:16' : '16:9';
  const clamped = Math.min(15, Math.max(3, Math.round(params.durationSeconds ?? 5)));
  const duration = `${clamped}s`;

  const input = params.sourceImage
    ? [
        { type: 'image' as const, mime_type: params.sourceImage.mimeType, data: params.sourceImage.dataBase64 },
        { type: 'text' as const, text: params.prompt },
      ]
    : params.prompt;

  const interaction = await mediaBetaAi.interactions.create(
    {
      model: 'gemini-omni-1.2-flash',
      input,
      background: false,
      store: false,
      stream: false,
      response_format: {
        type: 'video',
        aspect_ratio: aspectRatio,
        duration,
        resolution: '720p',
      },
    },
    { timeout: 300_000 },
  );

  const videoPart = interaction.output_video;
  if (videoPart?.data) {
    return {
      buffer: Buffer.from(videoPart.data, 'base64'),
      mimeType: videoPart.mime_type || 'video/mp4',
    };
  }
  if (videoPart?.uri) {
    const parsedUri = new URL(videoPart.uri);
    if (
      parsedUri.protocol !== 'https:' ||
      parsedUri.hostname !== 'generativelanguage.googleapis.com'
    ) {
      throw new Error(`Unexpected video output host: ${parsedUri.origin}`);
    }
    const upstream = await fetch(parsedUri, {
      headers: { 'x-goog-api-key': getApiKey() },
    });
    if (!upstream.ok) {
      throw new Error(`Video download failed: HTTP ${upstream.status}`);
    }
    return {
      buffer: Buffer.from(await upstream.arrayBuffer()),
      mimeType: videoPart.mime_type || 'video/mp4',
    };
  }
  throw new Error(`No video output returned (status: ${interaction.status ?? 'unknown'})`);
}

export async function generateMusicWithGemini(params: {
  prompt: string;
  genre?: string;
  mood?: string;
  instrumental?: boolean;
}): Promise<{ buffer: Buffer; mimeType: string; lyrics: string }> {
  const mediaBetaAi = getMediaBetaAiClient();
  const fullPrompt = [
    params.prompt,
    params.genre ? `Genre: ${params.genre}.` : '',
    params.mood ? `Mood: ${params.mood}.` : '',
    params.instrumental ? 'Purely instrumental track with no vocals.' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const interaction = await mediaBetaAi.interactions.create({
    model: 'lyria-4',
    input: fullPrompt,
  });

  const audio = interaction.output_audio;
  if (!audio?.data) {
    throw new Error(`No music output returned (status: ${interaction.status ?? 'unknown'})`);
  }
  return {
    buffer: Buffer.from(audio.data, 'base64'),
    mimeType: audio.mime_type || 'audio/mpeg',
    lyrics: interaction.output_text ?? '',
  };
}
