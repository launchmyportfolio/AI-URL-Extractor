/**
 * Pretty JSON renderer for extracted product payloads and debug output.
 */
interface JsonViewerProps {
  title: string;
  payload: unknown;
}

export function JsonViewer({ title, payload }: JsonViewerProps) {
  return (
    <section className="glass-panel rounded-[2rem] p-6 shadow-panel">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-2xl font-bold text-ink">{title}</h2>
        <span className="rounded-full bg-slate-900 px-4 py-1.5 text-xs font-bold uppercase tracking-[0.24em] text-white">
          JSON
        </span>
      </div>
      <pre className="json-scrollbar max-h-[38rem] overflow-auto rounded-[1.75rem] bg-slate-950 p-6 text-base font-bold leading-8 text-slate-50 sm:text-lg">
        {JSON.stringify(payload, null, 2)}
      </pre>
    </section>
  );
}
