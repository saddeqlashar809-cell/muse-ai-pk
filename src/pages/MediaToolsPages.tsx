import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Download, RotateCw, Upload } from 'lucide-react';
import { ToolHeader } from '../components/ToolHeader';
import { useApp } from '../context/AppContext';
import { apiFetch, mediaUrlWithAuth, readFileAsDataUrl } from '../lib/api';

export function VoiceToolPage() {
  const { updateWalletBalance, toast } = useApp();
  const [text, setText] = useState('');
  const [voice, setVoice] = useState('Kore');
  const [language, setLanguage] = useState('en-US');
  const [style, setStyle] = useState('Warm, clear studio narrator');
  const [speed, setSpeed] = useState(1);
  const [audioUrl, setAudioUrl] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = speed;
    }
  }, [speed, audioUrl]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch<{ audioUrl: string; walletBalance: number }>('/api/ai/voice', {
        method: 'POST',
        body: JSON.stringify({ text, voice, language, style }),
      });
      setAudioUrl(mediaUrlWithAuth(res.audioUrl));
      updateWalletBalance(res.walletBalance);
      toast('Speech audio generated.', 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Voice generation failed.');
      const payload = (err as { payload?: { walletBalance?: number } }).payload;
      if (typeof payload?.walletBalance === 'number') updateWalletBalance(payload.walletBalance);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <ToolHeader
        slug="voice"
        fallbackTitle="AI Voice Generator"
        fallbackDescription="Convert scripts into downloadable WAV studio audio with selectable voices, languages, and delivery style."
      />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form
          onSubmit={handleSubmit}
          className="rounded-xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 p-5 space-y-4"
        >
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Voice</span>
              <select
                value={voice}
                onChange={(e) => setVoice(e.target.value)}
                className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#060913] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
              >
                <option value="Kore">Kore (Clear, balanced)</option>
                <option value="Puck">Puck (Bright, energetic)</option>
                <option value="Charon">Charon (Deep, composed)</option>
                <option value="Fenrir">Fenrir (Strong, authoritative)</option>
                <option value="Zephyr">Zephyr (Soft, conversational)</option>
              </select>
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Language</span>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#060913] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
              >
                <option value="en-US">English (US)</option>
                <option value="en-GB">English (UK)</option>
                <option value="ur-PK">Urdu (Pakistan)</option>
                <option value="hi-IN">Hindi</option>
                <option value="ar-SA">Arabic</option>
                <option value="ru-RU">Russian</option>
              </select>
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Delivery style</span>
            <input
              type="text"
              value={style}
              onChange={(e) => setStyle(e.target.value)}
              placeholder="e.g., Calm news anchor or upbeat tutorial host"
              className="w-full px-3.5 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#060913] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Script text</span>
            <textarea
              required
              rows={6}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Write the narration or dialogue to synthesize into WAV audio…"
              className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-slate-50 dark:bg-[#060913] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white resize-y"
            />
          </label>

          {error ? (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-lg text-sm font-semibold bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white cursor-pointer"
          >
            {loading ? 'Synthesizing audio…' : 'Generate Voice Audio'}
          </button>
        </form>

        <div className="rounded-xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 p-6 flex flex-col justify-center gap-5">
          {audioUrl ? (
            <>
              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-900 dark:text-white">Preview generated WAV</p>
                <audio ref={audioRef} controls src={audioUrl} className="w-full" />
              </div>

              <label className="block space-y-1.5">
                <div className="flex justify-between text-xs text-slate-500 tabular-nums">
                  <span>Playback speed</span>
                  <span>{speed.toFixed(2)}×</span>
                </div>
                <input
                  type="range"
                  min={0.75}
                  max={1.5}
                  step={0.05}
                  value={speed}
                  onChange={(e) => setSpeed(Number(e.target.value))}
                  className="w-full accent-indigo-600"
                />
              </label>

              <a
                href={audioUrl}
                download={`muse-ai-voice-${voice.toLowerCase()}.wav`}
                className="inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white"
              >
                <Download className="h-4 w-4" />
                Download WAV Audio
              </a>
            </>
          ) : (
            <p className="text-xs text-slate-500 text-center py-12">
              Your synthesized WAV audio player and download button will appear here.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export function ImageToolPage() {
  const { updateWalletBalance, toast } = useApp();
  const [prompt, setPrompt] = useState('');
  const [aspectRatio, setAspectRatio] = useState('1:1');
  const [style, setStyle] = useState('Photorealistic editorial');
  const [imageUrl, setImageUrl] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch<{ imageUrl: string; walletBalance: number }>('/api/ai/image', {
        method: 'POST',
        body: JSON.stringify({ prompt, aspectRatio, style }),
      });
      setImageUrl(mediaUrlWithAuth(res.imageUrl));
      updateWalletBalance(res.walletBalance);
      toast('Image generated.', 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image generation failed.');
      const payload = (err as { payload?: { walletBalance?: number } }).payload;
      if (typeof payload?.walletBalance === 'number') updateWalletBalance(payload.walletBalance);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <ToolHeader
        slug="image"
        fallbackTitle="AI Image Generator"
        fallbackDescription="Text-to-image generation with aspect ratio and style settings via server adapter."
      />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form
          onSubmit={handleSubmit}
          className="rounded-xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 p-5 space-y-4"
        >
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Aspect ratio</span>
              <select
                value={aspectRatio}
                onChange={(e) => setAspectRatio(e.target.value)}
                className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#060913] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
              >
                <option value="1:1">1:1 Square</option>
                <option value="16:9">16:9 Landscape</option>
                <option value="9:16">9:16 Vertical / Reel</option>
                <option value="4:3">4:3 Classic</option>
                <option value="3:4">3:4 Portrait</option>
              </select>
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Style</span>
              <select
                value={style}
                onChange={(e) => setStyle(e.target.value)}
                className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#060913] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
              >
                <option>Photorealistic editorial</option>
                <option>Architectural minimalism</option>
                <option>Product studio photography</option>
                <option>Digital concept illustration</option>
                <option>Cinematic film still</option>
              </select>
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Image prompt</span>
            <textarea
              required
              rows={6}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Describe the subject, lighting, mood, lens, and setting…"
              className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-slate-50 dark:bg-[#060913] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
            />
          </label>

          {error ? (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-lg text-sm font-semibold bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white cursor-pointer"
          >
            {loading ? 'Generating image…' : 'Generate Image'}
          </button>
        </form>

        <div className="rounded-xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 p-5 flex flex-col items-center justify-center gap-4 min-h-[340px]">
          {imageUrl ? (
            <>
              <img
                src={imageUrl}
                alt="Generated output"
                referrerPolicy="no-referrer"
                className="w-full rounded-lg object-contain max-h-[420px]"
              />
              <a
                href={imageUrl}
                download="muse-ai-image.png"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white"
              >
                <Download className="h-4 w-4" />
                Download Image
              </a>
            </>
          ) : (
            <p className="text-xs text-slate-500 text-center max-w-xs">
              Generated artwork appears here. If your API tier does not support paid image models, credits are automatically refunded.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export function VideoToolPage() {
  const { updateWalletBalance, toast } = useApp();
  const [prompt, setPrompt] = useState('');
  const [aspectRatio, setAspectRatio] = useState('16:9');
  const [durationSeconds, setDurationSeconds] = useState(5);
  const [sourceImg, setSourceImg] = useState<{ name: string; dataUrl: string } | null>(null);
  const [videoUrl, setVideoUrl] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) return;
    const dataUrl = await readFileAsDataUrl(file);
    setSourceImg({ name: file.name, dataUrl });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch<{ videoUrl: string; walletBalance: number }>('/api/ai/video', {
        method: 'POST',
        body: JSON.stringify({
          prompt,
          aspectRatio,
          durationSeconds,
          sourceImageDataUrl: sourceImg?.dataUrl,
        }),
      });
      setVideoUrl(mediaUrlWithAuth(res.videoUrl));
      updateWalletBalance(res.walletBalance);
      toast('Video generated.', 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Video generation failed.');
      const payload = (err as { payload?: { walletBalance?: number } }).payload;
      if (typeof payload?.walletBalance === 'number') updateWalletBalance(payload.walletBalance);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <ToolHeader
        slug="video"
        fallbackTitle="AI Video Generator"
        fallbackDescription="Text-to-video and image-to-video generation powered by the Gemini Omni Flash v1beta adapter."
      />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form
          onSubmit={handleSubmit}
          className="rounded-xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 p-5 space-y-4"
        >
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Aspect ratio</span>
              <select
                value={aspectRatio}
                onChange={(e) => setAspectRatio(e.target.value)}
                className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#060913] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
              >
                <option value="16:9">16:9 Widescreen</option>
                <option value="9:16">9:16 Vertical / Shorts</option>
              </select>
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Duration ({durationSeconds}s)</span>
              <input
                type="range"
                min={3}
                max={12}
                value={durationSeconds}
                onChange={(e) => setDurationSeconds(Number(e.target.value))}
                className="w-full mt-2 accent-indigo-600"
              />
            </label>
          </div>

          <label className="block border border-dashed border-slate-300 dark:border-slate-700 rounded-lg p-3 text-center cursor-pointer text-xs text-slate-600 dark:text-slate-400">
            <input type="file" accept="image/*" className="hidden" onChange={(e) => void handleFile(e.target.files?.[0])} />
            {sourceImg ? `Reference frame: ${sourceImg.name}` : 'Optional: Attach start image for image-to-video'}
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Scene prompt</span>
            <textarea
              required
              rows={5}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Slow drone shot over Hunza Valley at golden twilight with drifting clouds…"
              className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-slate-50 dark:bg-[#060913] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
            />
          </label>

          {error ? (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-lg text-sm font-semibold bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white cursor-pointer"
          >
            {loading ? 'Rendering video (may take minutes)…' : 'Generate Video'}
          </button>
        </form>

        <div className="rounded-xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 p-5 flex flex-col items-center justify-center gap-4 min-h-[340px]">
          {videoUrl ? (
            <>
              <video controls src={videoUrl} className="w-full rounded-lg max-h-[380px]" />
              <a
                href={videoUrl}
                download="muse-ai-video.mp4"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white"
              >
                <Download className="h-4 w-4" />
                Download MP4
              </a>
            </>
          ) : (
            <p className="text-xs text-slate-500 text-center max-w-xs">
              Video previews appear here. Calls to Omni Flash require a billing-enabled server key; failed runs refund automatically.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export function MusicToolPage() {
  const { updateWalletBalance, toast } = useApp();
  const [prompt, setPrompt] = useState('');
  const [genre, setGenre] = useState('Ambient Cinematic');
  const [mood, setMood] = useState('Calm & Inspiring');
  const [instrumental, setInstrumental] = useState(true);
  const [audioUrl, setAudioUrl] = useState('');
  const [lyrics, setLyrics] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch<{ audioUrl: string; lyrics?: string; walletBalance: number }>('/api/ai/music', {
        method: 'POST',
        body: JSON.stringify({ prompt, genre, mood, instrumental }),
      });
      setAudioUrl(mediaUrlWithAuth(res.audioUrl));
      setLyrics(res.lyrics || '');
      updateWalletBalance(res.walletBalance);
      toast('Music track generated.', 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Music generation failed.');
      const payload = (err as { payload?: { walletBalance?: number } }).payload;
      if (typeof payload?.walletBalance === 'number') updateWalletBalance(payload.walletBalance);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <ToolHeader
        slug="music"
        fallbackTitle="AI Music Generator"
        fallbackDescription="Text-to-music composition with genre, mood, and instrumental controls via Lyria 4."
      />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form
          onSubmit={handleSubmit}
          className="rounded-xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 p-5 space-y-4"
        >
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Genre</span>
              <select
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
                className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#060913] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
              >
                <option>Ambient Cinematic</option>
                <option>Lo-Fi Hip Hop</option>
                <option>Acoustic Sufi Fusion</option>
                <option>Electronic Synth</option>
                <option>Corporate Background</option>
              </select>
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Mood</span>
              <select
                value={mood}
                onChange={(e) => setMood(e.target.value)}
                className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#060913] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
              >
                <option>Calm & Inspiring</option>
                <option>Energetic & Upbeat</option>
                <option>Dramatic</option>
                <option>Reflective</option>
              </select>
            </label>
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={instrumental}
              onChange={(e) => setInstrumental(e.target.checked)}
            />
            Instrumental only (no vocals)
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Music prompt</span>
            <textarea
              required
              rows={5}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="A 60-second serene instrumental piece combining soft piano, tabla pulse, and ambient pads…"
              className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-slate-50 dark:bg-[#060913] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
            />
          </label>

          {error ? (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-lg text-sm font-semibold bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white cursor-pointer"
          >
            {loading ? 'Composing track…' : 'Generate Music'}
          </button>
        </form>

        <div className="rounded-xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 p-6 flex flex-col justify-center gap-4 min-h-[320px]">
          {audioUrl ? (
            <>
              <audio controls src={audioUrl} className="w-full" />
              {lyrics ? (
                <pre className="p-3 rounded-lg bg-slate-100 dark:bg-[#060913] text-xs whitespace-pre-wrap max-h-48 overflow-y-auto font-sans text-slate-700 dark:text-slate-300">
                  {lyrics}
                </pre>
              ) : null}
              <a
                href={audioUrl}
                download="muse-ai-music.mp3"
                className="inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white"
              >
                <Download className="h-4 w-4" />
                Download Audio Track
              </a>
            </>
          ) : (
            <p className="text-xs text-slate-500 text-center max-w-xs mx-auto">
              Composed tracks appear here. Lyria 4 requires a billing-enabled server key; failed runs refund automatically.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export function PhotoEditorPage() {
  const { updateWalletBalance, toast } = useApp();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [sourceImg, setSourceImg] = useState<HTMLImageElement | null>(null);
  const [sourceDataUrl, setSourceDataUrl] = useState('');
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturation, setSaturation] = useState(100);
  const [blur, setBlur] = useState(0);
  const [rotation, setRotation] = useState(0);
  const [scalePct, setScalePct] = useState(100);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiError, setAiError] = useState('');
  const [aiLoading, setAiLoading] = useState(false);

  const loadImageFile = async (file: File | undefined) => {
    if (!file || !file.type.startsWith('image/')) return;
    const dataUrl = await readFileAsDataUrl(file);
    const img = new Image();
    img.onload = () => {
      setSourceImg(img);
      setSourceDataUrl(dataUrl);
      setBrightness(100);
      setContrast(100);
      setSaturation(100);
      setBlur(0);
      setRotation(0);
      setScalePct(100);
    };
    img.src = dataUrl;
  };

  useEffect(() => {
    if (!sourceImg || !canvasRef.current) return;
    const rafId = window.requestAnimationFrame(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const factor = scalePct / 100;
      const w = Math.max(100, Math.round(sourceImg.naturalWidth * factor));
      const h = Math.max(100, Math.round(sourceImg.naturalHeight * factor));
      const swap = rotation % 180 !== 0;
      canvas.width = swap ? h : w;
      canvas.height = swap ? w : h;

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.save();
      ctx.filter = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%) blur(${blur}px)`;
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate((rotation * Math.PI) / 180);
      ctx.drawImage(sourceImg, -w / 2, -h / 2, w, h);
      ctx.restore();
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [sourceImg, brightness, contrast, saturation, blur, rotation, scalePct]);

  const handleDownloadCanvas = () => {
    if (!canvasRef.current) return;
    const url = canvasRef.current.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = 'muse-ai-edited-photo.png';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    toast('Edited image downloaded.', 'success');
  };

  const handleAiTransform = async (e: FormEvent) => {
    e.preventDefault();
    if (!sourceDataUrl || !aiPrompt.trim()) return;
    setAiError('');
    setAiLoading(true);
    try {
      const res = await apiFetch<{ imageUrl: string; walletBalance: number }>('/api/ai/photo-edit', {
        method: 'POST',
        body: JSON.stringify({ prompt: aiPrompt, imageDataUrl: sourceDataUrl }),
      });
      updateWalletBalance(res.walletBalance);
      const nextImg = new Image();
      nextImg.crossOrigin = 'anonymous';
      nextImg.onload = () => setSourceImg(nextImg);
      nextImg.src = mediaUrlWithAuth(res.imageUrl);
      toast('AI edit applied.', 'success');
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'AI edit failed.');
      const payload = (err as { payload?: { walletBalance?: number } }).payload;
      if (typeof payload?.walletBalance === 'number') updateWalletBalance(payload.walletBalance);
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div>
      <ToolHeader
        slug="photo-editor"
        fallbackTitle="AI Photo Editor"
        fallbackDescription="Instant browser-local resize, rotate, brightness, contrast & filters (free), plus AI prompt transform adapter."
      />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 rounded-xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 p-5 space-y-5">
          <label className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer hover:border-indigo-500">
            <input type="file" accept="image/*" className="hidden" onChange={(e) => void loadImageFile(e.target.files?.[0])} />
            <Upload className="h-4 w-4 text-indigo-600 dark:text-cyan-400" />
            Upload Photo
          </label>

          <div className="space-y-3 text-xs">
            <label className="block space-y-1">
              <div className="flex justify-between text-slate-500 tabular-nums"><span>Brightness</span><span>{brightness}%</span></div>
              <input type="range" min={30} max={200} value={brightness} onChange={(e) => setBrightness(Number(e.target.value))} className="w-full accent-indigo-600" />
            </label>
            <label className="block space-y-1">
              <div className="flex justify-between text-slate-500 tabular-nums"><span>Contrast</span><span>{contrast}%</span></div>
              <input type="range" min={30} max={200} value={contrast} onChange={(e) => setContrast(Number(e.target.value))} className="w-full accent-indigo-600" />
            </label>
            <label className="block space-y-1">
              <div className="flex justify-between text-slate-500 tabular-nums"><span>Saturation</span><span>{saturation}%</span></div>
              <input type="range" min={0} max={200} value={saturation} onChange={(e) => setSaturation(Number(e.target.value))} className="w-full accent-indigo-600" />
            </label>
            <label className="block space-y-1">
              <div className="flex justify-between text-slate-500 tabular-nums"><span>Blur</span><span>{blur}px</span></div>
              <input type="range" min={0} max={12} value={blur} onChange={(e) => setBlur(Number(e.target.value))} className="w-full accent-indigo-600" />
            </label>
            <label className="block space-y-1">
              <div className="flex justify-between text-slate-500 tabular-nums"><span>Resize scale</span><span>{scalePct}%</span></div>
              <input type="range" min={25} max={150} value={scalePct} onChange={(e) => setScalePct(Number(e.target.value))} className="w-full accent-indigo-600" />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setRotation((r) => (r + 90) % 360)}
              className="inline-flex items-center justify-center gap-1.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer"
            >
              <RotateCw className="h-3.5 w-3.5" />
              Rotate 90°
            </button>
            <button
              type="button"
              disabled={!sourceImg}
              onClick={handleDownloadCanvas}
              className="inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-xs font-semibold text-white cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Export PNG
            </button>
          </div>

          <form onSubmit={handleAiTransform} className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
            <p className="text-xs font-semibold text-slate-900 dark:text-white">AI Prompt Edit (Optional)</p>
            <input
              type="text"
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder="e.g., Remove background and place on studio white"
              className="w-full px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#060913] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
            />
            {aiError ? <p className="text-[11px] text-red-500">{aiError}</p> : null}
            <button
              type="submit"
              disabled={!sourceImg || aiLoading}
              className="w-full py-2 rounded-lg border border-indigo-500/50 text-indigo-600 dark:text-cyan-400 hover:bg-indigo-500/10 text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              {aiLoading ? 'Transforming…' : 'Apply AI Edit'}
            </button>
          </form>
        </div>

        <div className="lg:col-span-8 rounded-xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 p-6 flex items-center justify-center min-h-[420px] overflow-auto">
          {sourceImg ? (
            <canvas ref={canvasRef} className="max-w-full max-h-[480px] rounded-lg border border-slate-200 dark:border-slate-800" />
          ) : (
            <p className="text-xs text-slate-500 text-center max-w-xs">
              Upload any PNG, JPG, or WEBP photo to start editing instantaneously right in your browser.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
