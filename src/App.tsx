import { Download, Plus, Search, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { AddHadithModal } from './components/AddHadithModal';
import { DetailInspector } from './components/DetailInspector';
import { HadithCard } from './components/HadithCard';
import { ResearchPanel } from './components/ResearchPanel';
import { HADITH_ARCHIVE } from './data/hadithArchive';
import type { HadithAnalysis, HadithRecord } from './types/hadith';

const STORAGE_KEY = 'hadits-ai-custom-entries-v1';

const COLLECTIONS = [
  'All',
  'Sahih al-Bukhari',
  'Sahih Muslim',
  'Jami at-Tirmidhi',
  'Sunan Abu Dawud',
  'Sunan an-Nasai',
  'Sunan Ibn Majah',
  'Arbain an-Nawawi',
];

const TOPICS = [
  'All',
  'Intention & Sincerity',
  'Ethics & Character',
  'Knowledge & Wisdom',
  'Worship & Devotion',
  'Social Responsibility',
  'Patience & Gratitude',
];

export default function App() {
  const [hadiths, setHadiths] = useState<HadithRecord[]>(HADITH_ARCHIVE);
  const [isLoadingArchive, setIsLoadingArchive] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCollection, setSelectedCollection] = useState('All');
  const [selectedTopic, setSelectedTopic] = useState('All');
  const [selectedGrade, setSelectedGrade] = useState<'All' | 'Sahih' | 'Hasan'>('All');
  const [language, setLanguage] = useState<'en' | 'id'>('en');
  const [showTransliteration, setShowTransliteration] = useState(false);

  const [selectedHadith, setSelectedHadith] = useState<HadithRecord | null>(HADITH_ARCHIVE[0]);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [analysisById, setAnalysisById] = useState<Record<string, HadithAnalysis>>({});
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadArchive() {
      try {
        const savedRaw = localStorage.getItem(STORAGE_KEY);
        let savedCustom: HadithRecord[] = [];
        if (savedRaw) {
          try {
            const parsed = JSON.parse(savedRaw);
            if (Array.isArray(parsed)) {
              savedCustom = parsed.filter(
                (item): item is HadithRecord =>
                  Boolean(item) &&
                  typeof item === 'object' &&
                  typeof item.id === 'string' &&
                  typeof item.title === 'string' &&
                  typeof item.arabic === 'string' &&
                  typeof item.translationEn === 'string'
              );
            }
          } catch {
            localStorage.removeItem(STORAGE_KEY);
          }
        }

        const res = await fetch('/api/hadiths');
        if (!res.ok) {
          throw new Error('Failed to load archive');
        }
        const data = (await res.json()) as { items?: HadithRecord[] };
        if (!active) return;

        const serverItems = data.items ?? HADITH_ARCHIVE;
        const serverIds = new Set(serverItems.map((item) => item.id));
        const merged = [
          ...savedCustom.filter((item) => !serverIds.has(item.id)),
          ...serverItems,
        ];

        setHadiths(merged);
        if (merged.length > 0) {
          setSelectedHadith((prev) => prev ?? merged[0]);
        }
      } catch {
        // Fallback to bundled archive if server is restarting
      } finally {
        if (active) {
          setIsLoadingArchive(false);
        }
      }
    }

    loadArchive();
    return () => {
      active = false;
    };
  }, []);

  const filteredHadiths = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return hadiths.filter((item) => {
      if (selectedCollection !== 'All' && item.collection !== selectedCollection) {
        return false;
      }
      if (selectedTopic !== 'All' && item.topic !== selectedTopic) {
        return false;
      }
      if (selectedGrade !== 'All' && item.grade !== selectedGrade) {
        return false;
      }
      if (!q) return true;

      const searchable = [
        item.title,
        item.arabic,
        item.transliteration,
        item.translationEn,
        item.translationId,
        item.narrator,
        item.collection,
        item.book,
        item.number,
        item.topic,
      ]
        .join(' ')
        .toLowerCase();

      return searchable.includes(q);
    });
  }, [hadiths, searchQuery, selectedCollection, selectedTopic, selectedGrade]);

  const collectionStats = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of hadiths) {
      counts.set(item.collection, (counts.get(item.collection) ?? 0) + 1);
    }
    return COLLECTIONS.filter((c) => c !== 'All').map((name) => ({
      name,
      count: counts.get(name) ?? 0,
    }));
  }, [hadiths]);

  function handleSelectHadith(hadith: HadithRecord) {
    setSelectedHadith(hadith);
    setAnalysisError(null);
  }

  function handleSelectFromResearch(hadith: HadithRecord) {
    setSelectedHadith(hadith);
    setAnalysisError(null);
    document.getElementById('archive')?.scrollIntoView({ behavior: 'smooth' });
  }

  async function handleCopyCitation(hadith: HadithRecord) {
    const translation = language === 'id' ? hadith.translationId : hadith.translationEn;
    const text = `${hadith.arabic}\n\n"${translation}"\n— ${hadith.collection}, No. ${hadith.number} (Narrated by ${hadith.narrator}, Grade: ${hadith.grade})`;

    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(hadith.id);
      setTimeout(() => {
        setCopiedId((current) => (current === hadith.id ? null : current));
      }, 2000);
    } catch {
      // Ignore clipboard rejection in restricted frames
    }
  }

  async function handleAnalyze(hadithId: string) {
    setIsAnalyzing(true);
    setAnalysisError(null);

    try {
      const res = await fetch('/api/hadiths/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hadithId, language }),
      });

      const data = (await res.json()) as {
        analysis?: HadithAnalysis;
        error?: string;
      };

      if (!res.ok || !data.analysis) {
        setAnalysisError(data.error || 'Unable to generate scholarly analysis.');
        return;
      }

      setAnalysisById((prev) => ({
        ...prev,
        [`${hadithId}:${language}`]: data.analysis as HadithAnalysis,
      }));
    } catch {
      setAnalysisError('Network error while contacting the scholarly analysis service.');
    } finally {
      setIsAnalyzing(false);
    }
  }

  function handleCreatedHadith(newRecord: HadithRecord) {
    setHadiths((prev) => {
      const updated = [newRecord, ...prev];
      const customOnly = updated.filter((item) => item.isCustom);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(customOnly));
      return updated;
    });
    setSelectedHadith(newRecord);
  }

  async function handleDeleteCustom(id: string) {
    try {
      await fetch(`/api/hadiths/${encodeURIComponent(id)}`, { method: 'DELETE' });
    } catch {
      // Proceed with local removal even if server restarted
    }

    setHadiths((prev) => {
      const updated = prev.filter((item) => item.id !== id);
      const customOnly = updated.filter((item) => item.isCustom);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(customOnly));
      if (selectedHadith?.id === id) {
        setSelectedHadith(updated[0] ?? null);
      }
      return updated;
    });
  }

  function handleExportJson() {
    const payload = JSON.stringify(filteredHadiths, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'hadits-ai-archive.json';
    anchor.click();
    URL.revokeObjectURL(url);
  }

  function resetFilters() {
    setSearchQuery('');
    setSelectedCollection('All');
    setSelectedTopic('All');
    setSelectedGrade('All');
  }

  const activeAnalysis = selectedHadith
    ? analysisById[`${selectedHadith.id}:${language}`] ?? null
    : null;

  return (
    <div className="min-h-screen flex flex-col bg-[#FBF9F5] text-[#1C1917]">
      <header className="sticky top-0 z-30 border-b border-[#E5DEC9] bg-[#FBF9F5]/95 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-2xl font-semibold tracking-tight text-[#1C1917] whitespace-nowrap shrink-0"
          >
            Hadits AI Database
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-[#57534E]"
          >
            <a
              href="#archive"
              className="hover:text-[#1C1917] transition-colors whitespace-nowrap shrink-0"
            >
              Archive
            </a>
            <a
              href="#collections"
              className="hover:text-[#1C1917] transition-colors whitespace-nowrap shrink-0"
            >
              Collections
            </a>
            <a
              href="#ai-research"
              className="hover:text-[#1C1917] transition-colors whitespace-nowrap shrink-0"
            >
              AI Research
            </a>
            <button
              type="button"
              onClick={() => setIsAddModalOpen(true)}
              className="hover:text-[#1C1917] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Catalog Entry
            </button>
          </nav>

          <div className="flex items-center shrink-0">
            <a
              href="#ai-research"
              className="px-4 py-2 text-xs font-medium text-white bg-[#14532D] rounded-md hover:bg-[#14532D]/90 transition-colors whitespace-nowrap shrink-0"
            >
              Ask AI Research
            </a>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1 max-w-7xl w-full mx-auto px-6 py-10 space-y-12">
        <section className="border-b border-[#E5DEC9] pb-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-3xl">
              <p className="text-xs font-medium uppercase tracking-widest text-[#78350F]">
                Curated Prophetic Traditions &amp; Transmission Index
              </p>
              <h1 className="mt-2 font-display text-4xl sm:text-5xl font-semibold tracking-tight leading-[1.1] text-[#1C1917] text-balance">
                Scholarly Hadith Archive &amp; AI Research Workspace
              </h1>
              <p className="mt-4 text-base leading-relaxed text-[#44403C] max-w-2xl">
                Browse authenticated Arabic texts with chains of narration, bilingual English and
                Indonesian translations, and AI-assisted thematic cross-referencing.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <div
                role="group"
                aria-label="Translation language"
                className="flex items-center gap-1 p-1 bg-[#EFE9DC] rounded-md"
              >
                <button
                  type="button"
                  onClick={() => setLanguage('en')}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                    language === 'en'
                      ? 'bg-white text-[#1C1917] shadow-xs'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={() => setLanguage('id')}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                    language === 'id'
                      ? 'bg-white text-[#1C1917] shadow-xs'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  Indonesia
                </button>
              </div>

              <button
                type="button"
                onClick={() => setIsAddModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium border border-[#D6CEBE] bg-white text-[#1C1917] rounded-md hover:bg-[#F4EFE6] transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Hadith
              </button>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#57534E] tabular-nums">
            <span>{hadiths.length} Indexed Narrations</span>
            <span aria-hidden="true">·</span>
            <span>7 Classical Collections</span>
            <span aria-hidden="true">·</span>
            <span>
              {hadiths.filter((h) => h.grade === 'Sahih').length} Sahih /{' '}
              {hadiths.filter((h) => h.grade === 'Hasan').length} Hasan
            </span>
            <span aria-hidden="true">·</span>
            <span>Bilingual EN / ID</span>
          </div>
        </section>

        <section id="collections" aria-label="Collections overview">
          <div className="flex items-baseline justify-between gap-4 mb-4">
            <h2 className="font-display text-2xl font-semibold text-[#1C1917]">
              Classical Collections
            </h2>
            {selectedCollection !== 'All' && (
              <button
                type="button"
                onClick={() => setSelectedCollection('All')}
                className="text-xs font-medium text-[#14532D] hover:underline whitespace-nowrap"
              >
                Show all collections
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
            {collectionStats.map((col) => {
              const active = selectedCollection === col.name;
              return (
                <button
                  key={col.name}
                  type="button"
                  onClick={() =>
                    setSelectedCollection((prev) => (prev === col.name ? 'All' : col.name))
                  }
                  className={`text-left rounded-md border p-3.5 transition-colors ${
                    active
                      ? 'border-[#14532D] bg-[#14532D] text-white'
                      : 'border-[#E5DEC9] bg-white hover:border-[#C7BDA6] text-[#1C1917]'
                  }`}
                >
                  <p className="text-xs font-medium leading-snug line-clamp-2">{col.name}</p>
                  <p
                    className={`mt-2 font-mono tabular-nums text-xs ${
                      active ? 'text-white/80' : 'text-[#78716C]'
                    }`}
                  >
                    {col.count} {col.count === 1 ? 'record' : 'records'}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        <section id="archive" aria-label="Hadith Archive Workspace" className="space-y-6">
          <div className="rounded-lg border border-[#E5DEC9] bg-white p-4 sm:p-5 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-5 relative">
                <Search className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search Arabic, translation, narrator, or number..."
                  aria-label="Search Hadith archive"
                  className="w-full rounded-md border border-[#D6CEBE] bg-[#FBF9F5] pl-10 pr-4 py-2 text-sm text-[#1C1917] placeholder:text-[#78716C] focus:border-[#14532D] focus:outline-none"
                />
              </div>

              <div className="md:col-span-3">
                <select
                  aria-label="Filter by topic"
                  value={selectedTopic}
                  onChange={(e) => setSelectedTopic(e.target.value)}
                  className="w-full rounded-md border border-[#D6CEBE] bg-[#FBF9F5] px-3 py-2 text-sm text-[#1C1917] focus:border-[#14532D] focus:outline-none"
                >
                  {TOPICS.map((topic) => (
                    <option key={topic} value={topic}>
                      {topic === 'All' ? 'All Topics' : topic}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2">
                <select
                  aria-label="Filter by authenticity grade"
                  value={selectedGrade}
                  onChange={(e) =>
                    setSelectedGrade(e.target.value as 'All' | 'Sahih' | 'Hasan')
                  }
                  className="w-full rounded-md border border-[#D6CEBE] bg-[#FBF9F5] px-3 py-2 text-sm text-[#1C1917] focus:border-[#14532D] focus:outline-none"
                >
                  <option value="All">All Grades</option>
                  <option value="Sahih">Sahih Only</option>
                  <option value="Hasan">Hasan Only</option>
                </select>
              </div>

              <div className="md:col-span-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium border border-[#D6CEBE] bg-[#FBF9F5] text-[#1C1917] rounded-md hover:bg-[#EFE9DC] transition-colors whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export JSON
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs text-[#57534E]">
              <div className="flex items-center gap-4">
                <span className="tabular-nums">
                  Showing {filteredHadiths.length} of {hadiths.length} records
                </span>
                {(searchQuery ||
                  selectedCollection !== 'All' ||
                  selectedTopic !== 'All' ||
                  selectedGrade !== 'All') && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="inline-flex items-center gap-1 text-[#9A3412] hover:underline whitespace-nowrap"
                  >
                    <X className="w-3 h-3" />
                    Reset filters
                  </button>
                )}
              </div>

              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showTransliteration}
                  onChange={(e) => setShowTransliteration(e.target.checked)}
                  className="rounded border-[#D6CEBE] accent-[#14532D]"
                />
                <span>Show Latin transliteration</span>
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 space-y-4">
              {isLoadingArchive ? (
                <div className="rounded-lg border border-[#E5DEC9] bg-white p-8 text-center text-sm text-[#57534E]">
                  Loading archival records...
                </div>
              ) : filteredHadiths.length === 0 ? (
                <div className="rounded-lg border border-[#E5DEC9] bg-white p-8 text-center">
                  <p className="font-display text-2xl font-semibold text-[#1C1917]">
                    No Matching Narrations
                  </p>
                  <p className="mt-2 text-sm text-[#57534E]">
                    Adjust your search terms or clear active collection and topic filters.
                  </p>
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="mt-4 px-4 py-2 text-xs font-medium rounded-md bg-[#14532D] text-white hover:bg-[#14532D]/90 transition-colors"
                  >
                    Clear All Filters
                  </button>
                </div>
              ) : (
                filteredHadiths.map((hadith) => (
                  <HadithCard
                    key={hadith.id}
                    hadith={hadith}
                    language={language}
                    showTransliteration={showTransliteration}
                    isSelected={selectedHadith?.id === hadith.id}
                    isCopied={copiedId === hadith.id}
                    onSelect={handleSelectHadith}
                    onCopyCitation={handleCopyCitation}
                    onDeleteCustom={handleDeleteCustom}
                  />
                ))
              )}
            </div>

            <div className="lg:col-span-5 lg:sticky lg:top-24">
              <DetailInspector
                hadith={selectedHadith}
                language={language}
                analysis={activeAnalysis}
                isAnalyzing={isAnalyzing}
                analysisError={analysisError}
                onAnalyze={handleAnalyze}
              />
            </div>
          </div>
        </section>

        <ResearchPanel
          language={language}
          allHadiths={hadiths}
          onSelectHadith={handleSelectFromResearch}
        />
      </main>

      <footer className="border-t border-[#E5DEC9] mt-16">
        <div className="max-w-7xl mx-auto px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#78716C]">
          <span>Hadits AI Database — Curated Prophetic Narrations &amp; Study Index</span>
          <span>Verify legal rulings with qualified classical scholarship.</span>
        </div>
      </footer>

      <AddHadithModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onCreated={handleCreatedHadith}
      />
    </div>
  );
}
