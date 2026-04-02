/**
 * Dashboard surface for extracting from either a URL or an uploaded HTML file.
 */
import { ChangeEvent, FormEvent, useState } from "react";
import { useExtractor } from "../hooks/useExtractor";
import { JsonViewer } from "./JsonViewer";

const SAMPLE_URL =
  "https://books.toscrape.com/catalogue/a-light-in-the-attic_1000/index.html";

export function UrlTester() {
  const [url, setUrl] = useState(SAMPLE_URL);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [activeAction, setActiveAction] = useState<"url" | "file" | "sample" | null>(null);
  const { data, error, loading, extract, extractFile } = useExtractor();

  async function handleUrlSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    try {
      setActiveAction("url");
      await extract(url);
    } finally {
      setActiveAction(null);
    }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    setSelectedFile(file);
  }

  async function handleFileSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedFile) {
      return;
    }

    try {
      setActiveAction("file");
      await extractFile(selectedFile);
    } finally {
      setActiveAction(null);
    }
  }

  async function handleSampleFixture() {
    try {
      setActiveAction("sample");
      const response = await fetch("/sample.html");

      if (!response.ok) {
        throw new Error("Unable to load the sample HTML fixture.");
      }

      const html = await response.text();
      const file = new File([html], "sample.html", { type: "text/html" });
      setSelectedFile(file);
      await extractFile(file);
    } finally {
      setActiveAction(null);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-7xl flex-col gap-8 px-4 py-8 sm:px-6 lg:px-8">
      <section className="glass-panel rounded-[2.25rem] p-8 shadow-panel sm:p-10">
        <p className="text-sm font-bold uppercase tracking-[0.35em] text-coral">Ecommerce-AI-Scraper-Ollama</p>
        <h1 className="mt-4 max-w-4xl text-4xl font-bold leading-tight text-ink sm:text-5xl">
          Extract product JSON from a live URL or from an uploaded HTML file.
        </h1>
        <p className="mt-4 max-w-3xl text-lg text-slate-600">
          Both flows use the same cleaner, deterministic parser, Ollama extraction, merge logic, and schema
          validation before returning the final JSON.
        </p>
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={handleUrlSubmit} className="glass-panel rounded-[2rem] p-8 shadow-panel">
          <p className="text-sm font-bold uppercase tracking-[0.3em] text-sea">Extract From URL</p>
          <h2 className="mt-3 text-3xl font-bold text-ink">Paste a product page link</h2>

          <label htmlFor="product-url" className="mt-8 block text-base font-bold text-slate-700">
            Product URL
          </label>
          <div className="mt-3 flex flex-col gap-3">
            <input
              id="product-url"
              type="url"
              required
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              placeholder={SAMPLE_URL}
              className="min-h-16 rounded-[1.5rem] border-2 border-slate-300 bg-white px-6 text-lg font-semibold text-slate-900 outline-none transition focus:border-coral focus:ring-4 focus:ring-coral/20"
            />
            <button
              type="submit"
              disabled={loading}
              className="min-h-16 rounded-[1.5rem] bg-ink px-8 text-base font-bold uppercase tracking-[0.18em] text-white transition hover:bg-coral disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading && activeAction === "url" ? "Extracting..." : "Extract From URL"}
            </button>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setUrl(SAMPLE_URL)}
              className="rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700 transition hover:border-slate-900 hover:text-slate-900"
            >
              Use Sample URL
            </button>
          </div>
        </form>

        <form onSubmit={handleFileSubmit} className="glass-panel rounded-[2rem] p-8 shadow-panel">
          <p className="text-sm font-bold uppercase tracking-[0.3em] text-coral">Extract From HTML File</p>
          <h2 className="mt-3 text-3xl font-bold text-ink">Upload `.html` or `.txt` content</h2>

          <label htmlFor="html-file" className="mt-8 block text-base font-bold text-slate-700">
            HTML File
          </label>
          <div className="mt-3 flex flex-col gap-3">
            <input
              id="html-file"
              type="file"
              accept=".html,.txt"
              onChange={handleFileChange}
              className="block min-h-16 rounded-[1.5rem] border-2 border-dashed border-slate-300 bg-white px-5 py-4 text-base font-semibold text-slate-900 file:mr-4 file:rounded-full file:border-0 file:bg-ink file:px-4 file:py-2 file:text-sm file:font-bold file:text-white"
            />
            <button
              type="submit"
              disabled={loading || !selectedFile}
              className="min-h-16 rounded-[1.5rem] bg-ink px-8 text-base font-bold uppercase tracking-[0.18em] text-white transition hover:bg-coral disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading && activeAction === "file" ? "Extracting..." : "Extract From File"}
            </button>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void handleSampleFixture()}
              disabled={loading}
              className="rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700 transition hover:border-slate-900 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading && activeAction === "sample" ? "Loading Sample..." : "Use Sample HTML Fixture"}
            </button>
            <span className="text-sm font-bold text-slate-600">
              {selectedFile ? `Selected: ${selectedFile.name}` : "No file selected"}
            </span>
          </div>
        </form>
      </section>

      {error ? (
        <div className="rounded-[1.5rem] bg-rose-100 px-5 py-4 text-base font-bold text-rose-700 shadow-panel">
          {error}
        </div>
      ) : null}

      {data ? (
        <JsonViewer title="Extracted Product JSON" payload={data.product} />
      ) : (
        <JsonViewer
          title="Extracted Product JSON"
          payload={{ message: "Run a URL or file extraction to see product details JSON." }}
        />
      )}
    </main>
  );
}
