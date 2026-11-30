import { useMemo } from "react";
import { useModels } from "../context/ModelsContext";
import Chip from "../components/Chip";
import Card from "../components/Card";

export default function Home() {
  const { models, vaultPreviews, query, setQuery, activeTags, toggleTag, clearTags, isLoading } = useModels();

  const allModels = useMemo(() => {
    return [...models, ...vaultPreviews];
  }, [models, vaultPreviews]);

  const allTags = useMemo(() => {
    const s = new Set();
    for (const m of allModels) {
      for (const t of m.tags || []) s.add(t);
    }
    return [...s].sort((a, b) => a.localeCompare(b));
  }, [allModels]);

  const filteredModels = useMemo(() => {
    const q = (query || "").toLowerCase().trim();
    const active = [...activeTags];

    return allModels.filter((m) => {
      const hay = [m.name, m.description, m.author, m.software, ...(m.tags || [])].map((v) => (v || "").toString().toLowerCase().trim()).join(" ");

      const passesQuery = !q || hay.includes(q);
      const modelTags = new Set((m.tags || []).map((t) => t.toLowerCase().trim()));
      const passesTags = active.length === 0 || active.every((t) => modelTags.has(t.toLowerCase().trim()));

      return passesQuery && passesTags;
    });
  }, [allModels, query, activeTags]);

  if (isLoading) {
    return <div className="text-muted">Loading models...</div>;
  }

  return (
    <>
      <section className="mb-4 flex flex-col gap-3 rounded-2xl border border-border bg-white/2 p-3">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex items-start gap-3">
            <div className="w-[70px] shrink-0 pt-1.5 text-xs text-muted">Tags</div>
            <div className="flex flex-wrap gap-2">
              <Chip label="All" isOn={activeTags.size === 0} onClick={clearTags} />
              {allTags.map((tag) => (
                <Chip key={tag} label={tag} isOn={activeTags.has(tag)} onClick={() => toggleTag(tag)} />
              ))}
            </div>
          </div>

          <div className="relative w-full shrink-0 md:w-[280px] lg:w-[320px]">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
            <input
              type="text"
              id="search"
              className="w-full rounded-xl border border-border bg-white/5 py-2 pl-9 pr-8 text-sm text-text outline-none transition-colors placeholder:text-muted/70 focus:border-border2 focus:bg-white/8"
              placeholder="Search models, tags, author…"
              autoComplete="off"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer border-0 bg-transparent p-0.5 text-xs text-muted hover:text-text"
              >
                ✕
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="w-[70px] shrink-0 text-xs text-muted">Results</div>
          <div className="text-sm text-muted">
            {filteredModels.length} / {allModels.length}
          </div>
        </div>
      </section>
      <section className="grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-3.5">
        {filteredModels.length > 0 ? filteredModels.map((m) => <Card key={m.supabase_id || m.id} model={m} />) : <div className="text-muted">No results.</div>}
      </section>
    </>
  );
}
