import { useState, type FormEvent } from 'react';
import { Copy, Download, FileUp } from 'lucide-react';
import { ToolHeader } from '../components/ToolHeader';
import { useApp } from '../context/AppContext';
import { downloadTextFile, readFileAsDataUrl, streamAiPost } from '../lib/api';

function ResultPanel({ result, filename }: { result: string; filename: string }) {
  const { toast } = useApp();
  if (!result) {
    return (
      <div className="h-full min-h-[280px] rounded-xl border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center p-8 text-center">
        <p className="text-xs text-slate-500">
          Generated output will appear here ready to copy or download.
        </p>
      </div>
    );
  }
  return (
    <div className="rounded-xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 flex flex-col h-full">
      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-900 dark:text-white">Output</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard.writeText(result);
              toast('Copied output to clipboard.', 'success');
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Copy className="h-3.5 w-3.5" />
            Copy
          </button>
          <button
            type="button"
            onClick={() => downloadTextFile(filename, result)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs text-indigo-600 dark:text-cyan-400 hover:bg-indigo-500/10 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Download
          </button>
        </div>
      </div>
      <pre className="flex-1 p-4 text-xs sm:text-sm leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap overflow-y-auto font-sans">
        {result}
      </pre>
    </div>
  );
}

export function WritingToolPage() {
  const { updateWalletBalance, toast } = useApp();
  const [mode, setMode] = useState('article');
  const [tone, setTone] = useState('Professional');
  const [language, setLanguage] = useState('English');
  const [length, setLength] = useState('Medium');
  const [topic, setTopic] = useState('');
  const [result, setResult] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const modes = [
    ['article', 'Article Writer'],
    ['blog', 'Blog Writer'],
    ['youtube', 'YouTube Script'],
    ['social', 'Social Captions'],
    ['email', 'Email Writer'],
    ['product', 'Product Description'],
    ['grammar', 'Grammar Correction'],
    ['rewrite', 'Rewrite & Summarize'],
  ];

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setResult('');
    setLoading(true);
    try {
      const res = await streamAiPost(
        '/api/ai/writing',
        { mode, tone, language, length, topic },
        {
          onMeta: (m) => {
            if (typeof m.walletBalance === 'number') updateWalletBalance(m.walletBalance);
          },
          onDelta: (text) => setResult(text),
        },
      );
      if (typeof res.walletBalance === 'number') updateWalletBalance(res.walletBalance);
      toast('Content generated successfully.', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Generation failed.';
      setError(msg);
      const payload = (err as { payload?: { walletBalance?: number } }).payload;
      if (typeof payload?.walletBalance === 'number') updateWalletBalance(payload.walletBalance);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <ToolHeader
        slug="writing"
        fallbackTitle="AI Writing Assistant"
        fallbackDescription="Articles, blogs, YouTube scripts, captions, emails, product descriptions, grammar fixes, and summaries."
      />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form
          onSubmit={handleSubmit}
          className="rounded-xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 p-5 space-y-4"
        >
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1.5 col-span-2">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Writing tool</span>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value)}
                className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#060913] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
              >
                {modes.map(([val, label]) => (
                  <option key={val} value={val}>{label}</option>
                ))}
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Tone</span>
              <select
                value={tone}
                onChange={(e) => setTone(e.target.value)}
                className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#060913] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
              >
                <option>Professional</option>
                <option>Conversational</option>
                <option>Persuasive</option>
                <option>Academic</option>
                <option>Friendly</option>
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Language</span>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#060913] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
              >
                <option>English</option>
                <option>Urdu</option>
                <option>Roman Urdu</option>
                <option>Arabic</option>
                <option>Russian</option>
              </select>
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Length</span>
            <div className="grid grid-cols-3 gap-2">
              {['Short', 'Medium', 'Long'].map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setLength(l)}
                  className={`py-2 rounded-lg text-xs font-medium border cursor-pointer ${
                    length === l
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {l}
                </button>
              ))}
            </div>
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Topic or source text</span>
            <textarea
              required
              rows={7}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Describe what you want written or paste text to rewrite/proofread…"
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
            {loading ? 'Generating…' : 'Generate Content'}
          </button>
        </form>

        <ResultPanel result={result} filename={`muse-ai-${mode}.txt`} />
      </div>
    </div>
  );
}

export function CodingToolPage() {
  const { updateWalletBalance, toast } = useApp();
  const [task, setTask] = useState('generate');
  const [language, setLanguage] = useState('TypeScript');
  const [input, setInput] = useState('');
  const [result, setResult] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setResult('');
    setLoading(true);
    try {
      const res = await streamAiPost(
        '/api/ai/coding',
        { task, language, input },
        {
          onMeta: (m) => {
            if (typeof m.walletBalance === 'number') updateWalletBalance(m.walletBalance);
          },
          onDelta: (text) => setResult(text),
        },
      );
      if (typeof res.walletBalance === 'number') updateWalletBalance(res.walletBalance);
      toast('Code response generated.', 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed.');
      const payload = (err as { payload?: { walletBalance?: number } }).payload;
      if (typeof payload?.walletBalance === 'number') updateWalletBalance(payload.walletBalance);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <ToolHeader
        slug="coding"
        fallbackTitle="AI Coding Assistant"
        fallbackDescription="Generate, explain, debug, and review code across major languages."
      />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form
          onSubmit={handleSubmit}
          className="rounded-xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 p-5 space-y-4"
        >
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Task</span>
              <select
                value={task}
                onChange={(e) => setTask(e.target.value)}
                className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#060913] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
              >
                <option value="generate">Generate Code</option>
                <option value="explain">Explain Code</option>
                <option value="fix">Fix Bugs</option>
                <option value="review">Code Review</option>
              </select>
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Language</span>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#060913] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
              >
                <option>TypeScript</option>
                <option>JavaScript</option>
                <option>Python</option>
                <option>PHP</option>
                <option>Java</option>
                <option>C++</option>
                <option>SQL</option>
                <option>Dart / Flutter</option>
              </select>
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Requirement or code snippet</span>
            <textarea
              required
              rows={10}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Describe the function to build or paste your code here…"
              className="w-full px-3.5 py-2.5 rounded-lg text-xs font-mono bg-slate-50 dark:bg-[#060913] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white resize-y"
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
            {loading ? 'Processing…' : 'Run Coding Assistant'}
          </button>
        </form>

        <ResultPanel result={result} filename={`muse-ai-code-${language.toLowerCase().replace(/[^a-z]/g, '')}.txt`} />
      </div>
    </div>
  );
}

export function PdfToolPage() {
  const { updateWalletBalance, toast } = useApp();
  const [mode, setMode] = useState('summarize');
  const [question, setQuestion] = useState('');
  const [fileInfo, setFileInfo] = useState<{ name: string; dataUrl: string } | null>(null);
  const [result, setResult] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.type !== 'application/pdf') {
      setError('Please select a PDF document.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('PDF must be smaller than 10 MB.');
      return;
    }
    setError('');
    const dataUrl = await readFileAsDataUrl(file);
    setFileInfo({ name: file.name, dataUrl });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!fileInfo) {
      setError('Please upload a PDF file first.');
      return;
    }
    setError('');
    setResult('');
    setLoading(true);
    try {
      const res = await streamAiPost(
        '/api/ai/pdf',
        {
          mode,
          question,
          filename: fileInfo.name,
          pdfDataUrl: fileInfo.dataUrl,
        },
        {
          onMeta: (m) => {
            if (typeof m.walletBalance === 'number') updateWalletBalance(m.walletBalance);
          },
          onDelta: (text) => setResult(text),
        },
      );
      if (typeof res.walletBalance === 'number') updateWalletBalance(res.walletBalance);
      toast('PDF analysis complete.', 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'PDF processing failed.');
      const payload = (err as { payload?: { walletBalance?: number } }).payload;
      if (typeof payload?.walletBalance === 'number') updateWalletBalance(payload.walletBalance);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <ToolHeader
        slug="pdf"
        fallbackTitle="PDF Assistant"
        fallbackDescription="Upload a PDF to ask questions, generate summaries, extract text, or analyze clauses."
      />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form
          onSubmit={handleSubmit}
          className="rounded-xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 p-5 space-y-4"
        >
          <label className="block border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-6 text-center cursor-pointer hover:border-indigo-500 transition-colors">
            <input
              type="file"
              accept="application/pdf"
              className="hidden"
              onChange={(e) => void handleFile(e.target.files?.[0])}
            />
            <FileUp className="h-6 w-6 mx-auto text-indigo-600 dark:text-cyan-400 mb-2" />
            <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
              {fileInfo ? fileInfo.name : 'Tap to upload PDF (max 10 MB)'}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">Processed securely on the server without exposing credentials.</p>
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Action</span>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value)}
              className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#060913] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
            >
              <option value="summarize">Summarize PDF</option>
              <option value="qa">Ask Question About PDF</option>
              <option value="extract">Extract Readable Text</option>
              <option value="analyze">Full Document Analysis</option>
            </select>
          </label>

          {mode === 'qa' ? (
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Your question</span>
              <textarea
                rows={4}
                required
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="What are the payment terms or key dates mentioned in this PDF?"
                className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-slate-50 dark:bg-[#060913] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
              />
            </label>
          ) : null}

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
            {loading ? 'Analyzing PDF…' : 'Process PDF'}
          </button>
        </form>

        <ResultPanel result={result} filename="muse-ai-pdf-output.txt" />
      </div>
    </div>
  );
}

export function TranslationToolPage() {
  const { updateWalletBalance, toast } = useApp();
  const [sourceLang, setSourceLang] = useState('Auto-detect');
  const [targetLang, setTargetLang] = useState('Urdu');
  const [alsoSummarize, setAlsoSummarize] = useState(false);
  const [text, setText] = useState('');
  const [result, setResult] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const langs = ['Auto-detect', 'English', 'Urdu', 'Russian', 'Arabic', 'Punjabi', 'Sindhi', 'Pashto', 'French', 'Spanish', 'Chinese'];

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setResult('');
    setLoading(true);
    try {
      const res = await streamAiPost(
        '/api/ai/translate',
        { sourceLang, targetLang, alsoSummarize, text },
        {
          onMeta: (m) => {
            if (typeof m.walletBalance === 'number') updateWalletBalance(m.walletBalance);
          },
          onDelta: (t) => setResult(t),
        },
      );
      if (typeof res.walletBalance === 'number') updateWalletBalance(res.walletBalance);
      toast('Translation complete.', 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Translation failed.');
      const payload = (err as { payload?: { walletBalance?: number } }).payload;
      if (typeof payload?.walletBalance === 'number') updateWalletBalance(payload.walletBalance);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <ToolHeader
        slug="translation"
        fallbackTitle="Translation Tools"
        fallbackDescription="Translate smoothly between Urdu, English, Russian, Arabic, and regional languages."
      />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form
          onSubmit={handleSubmit}
          className="rounded-xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 p-5 space-y-4"
        >
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">From</span>
              <select
                value={sourceLang}
                onChange={(e) => setSourceLang(e.target.value)}
                className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#060913] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
              >
                {langs.map((l) => <option key={l}>{l}</option>)}
              </select>
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">To</span>
              <select
                value={targetLang}
                onChange={(e) => setTargetLang(e.target.value)}
                className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#060913] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
              >
                {langs.filter((l) => l !== 'Auto-detect').map((l) => <option key={l}>{l}</option>)}
              </select>
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Text to translate</span>
            <textarea
              required
              rows={8}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Paste text in Urdu, English, Russian, or any language…"
              className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-slate-50 dark:bg-[#060913] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white resize-y"
            />
          </label>

          <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={alsoSummarize}
              onChange={(e) => setAlsoSummarize(e.target.checked)}
              className="rounded border-slate-400"
            />
            Also include a short summary after the translation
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
            {loading ? 'Translating…' : 'Translate Text'}
          </button>
        </form>

        <ResultPanel result={result} filename={`muse-ai-translation-${targetLang.toLowerCase()}.txt`} />
      </div>
    </div>
  );
}
