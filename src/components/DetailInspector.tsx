import { AlertCircle, BookMarked, Loader2, Sparkles } from 'lucide-react';
import type { HadithAnalysis, HadithRecord } from '../types/hadith';

interface DetailInspectorProps {
  hadith: HadithRecord | null;
  language: 'en' | 'id';
  analysis: HadithAnalysis | null;
  isAnalyzing: boolean;
  analysisError: string | null;
  onAnalyze: (hadithId: string) => void;
}

export function DetailInspector({
  hadith,
  language,
  analysis,
  isAnalyzing,
  analysisError,
  onAnalyze,
}: DetailInspectorProps) {
  if (!hadith) {
    return (
      <div className="rounded-lg border border-[#E5DEC9] bg-white p-6 text-center">
        <BookMarked className="w-6 h-6 text-[#78716C] mx-auto mb-3" />
        <h3 className="font-display text-xl font-semibold text-[#1C1917]">
          Accession Detail &amp; Sanad Viewer
        </h3>
        <p className="mt-2 text-sm text-[#57534E] leading-relaxed">
          Select any narration from the archive to inspect its chain of transmission and request
          structured scholarly commentary.
        </p>
      </div>
    );
  }

  return (
    <aside
      aria-label="Hadith Accession Inspector"
      className="rounded-lg border border-[#E5DEC9] bg-white p-6 space-y-6"
    >
      <div>
        <div className="flex items-center justify-between gap-3 text-xs text-[#57534E]">
          <span className="font-mono tabular-nums">ACC. {hadith.id.toUpperCase()}</span>
          <span className="font-medium text-[#14532D]">Grade: {hadith.grade}</span>
        </div>
        <h2 className="mt-2 font-display text-2xl font-semibold leading-tight text-[#1C1917]">
          {hadith.title}
        </h2>
      </div>

      <dl className="border-t border-b border-[#ECE6D8] divide-y divide-[#ECE6D8] text-sm">
        <div className="py-2.5 flex justify-between gap-4">
          <dt className="text-[#78716C] shrink-0">Collection</dt>
          <dd className="text-right font-medium text-[#1C1917]">{hadith.collection}</dd>
        </div>
        <div className="py-2.5 flex justify-between gap-4">
          <dt className="text-[#78716C] shrink-0">Reference</dt>
          <dd className="text-right font-mono tabular-nums text-[#1C1917]">
            No. {hadith.number}
          </dd>
        </div>
        <div className="py-2.5 flex justify-between gap-4">
          <dt className="text-[#78716C] shrink-0">Book / Chapter</dt>
          <dd className="text-right text-[#292524]">{hadith.book}</dd>
        </div>
        <div className="py-2.5 flex justify-between gap-4">
          <dt className="text-[#78716C] shrink-0">Primary Narrator</dt>
          <dd className="text-right font-medium text-[#1C1917]">{hadith.narrator}</dd>
        </div>
        <div className="py-2.5 flex justify-between gap-4">
          <dt className="text-[#78716C] shrink-0">Classification</dt>
          <dd className="text-right text-[#292524]">{hadith.topic}</dd>
        </div>
      </dl>

      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#57534E]">
          Chain of Narration (Sanad)
        </h3>
        <ol className="mt-3 space-y-2">
          {hadith.sanadChain.map((narrator, idx) => (
            <li key={`${hadith.id}-sanad-${idx}`} className="flex items-start gap-3 text-sm">
              <span className="font-mono tabular-nums text-xs text-[#78716C] pt-0.5 w-5 shrink-0">
                {String(idx + 1).padStart(2, '0')}.
              </span>
              <span className="text-[#292524] leading-snug">{narrator}</span>
            </li>
          ))}
        </ol>
      </div>

      <div className="pt-4 border-t border-[#ECE6D8]">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#57534E]">
            Scholarly Commentary ({language === 'id' ? 'ID' : 'EN'})
          </h3>
          <button
            type="button"
            disabled={isAnalyzing}
            onClick={() => onAnalyze(hadith.id)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-[#14532D] text-white hover:bg-[#14532D]/90 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14532D]"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Analyzing...
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                {analysis ? 'Refresh Analysis' : 'Analyze with AI'}
              </>
            )}
          </button>
        </div>

        {analysisError && (
          <div
            role="alert"
            className="mt-4 rounded-md border border-[#9A3412]/30 bg-[#9A3412]/5 p-3.5 flex items-start gap-2.5 text-xs text-[#9A3412]"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <p className="leading-relaxed">{analysisError}</p>
          </div>
        )}

        {!analysis && !isAnalyzing && !analysisError && (
          <p className="mt-3 text-xs leading-relaxed text-[#78716C]">
            Generate a structured breakdown of textual context, educational lessons, and practical
            application for this narration.
          </p>
        )}

        {analysis && (
          <div className="mt-4 space-y-4 text-sm text-[#292524]">
            <div>
              <h4 className="text-xs font-semibold text-[#1C1917]">Overview</h4>
              <p className="mt-1 leading-relaxed">{analysis.summary}</p>
            </div>

            <div>
              <h4 className="text-xs font-semibold text-[#1C1917]">Contextual Background</h4>
              <p className="mt-1 leading-relaxed text-[#44403C]">{analysis.historicalContext}</p>
            </div>

            <div>
              <h4 className="text-xs font-semibold text-[#1C1917]">Key Takeaways</h4>
              <ul className="mt-1.5 space-y-1.5 list-disc pl-4 text-[#44403C]">
                {analysis.keyLessons.map((lesson, idx) => (
                  <li key={idx} className="leading-relaxed">
                    {lesson}
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h4 className="text-xs font-semibold text-[#1C1917]">Practical Application</h4>
              <p className="mt-1 leading-relaxed text-[#44403C]">
                {analysis.practicalApplication}
              </p>
            </div>

            <div className="pt-2 border-t border-[#ECE6D8] text-xs text-[#57534E]">
              <p className="leading-relaxed">{analysis.narratorNote}</p>
              <p className="mt-2 text-[#78716C]">
                Related themes: {analysis.relatedTopics.join(' · ')}
              </p>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
