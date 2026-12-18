import { AlertCircle, ArrowRight, Loader2, Search } from 'lucide-react';
import { useState } from 'react';
import type { HadithRecord, HadithResearchResponse } from '../types/hadith';

interface ResearchPanelProps {
  language: 'en' | 'id';
  allHadiths: HadithRecord[];
  onSelectHadith: (hadith: HadithRecord) => void;
}

const SAMPLE_PROMPTS_EN = [
  'What do authentic narrations teach about sincerity of intention?',
  'How should a believer treat neighbors and guests?',
  'What is the reward for seeking and teaching beneficial knowledge?',
  'How does a believer respond to hardship and gratitude?',
];

const SAMPLE_PROMPTS_ID = [
  'Bagaimana ajaran hadits tentang keikhlasan dan niat dalam beramal?',
  'Apa adab terhadap tetangga dan tamu menurut hadits shahih?',
  'Apa keutamaan menuntut dan mengajarkan ilmu yang bermanfaat?',
  'Bagaimana sikap seorang mukmin menghadapi kelapangan dan kesulitan?',
];

export function ResearchPanel({
  language,
  allHadiths,
  onSelectHadith,
}: ResearchPanelProps) {
  const [question, setQuestion] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<HadithResearchResponse | null>(null);

  const samplePrompts = language === 'id' ? SAMPLE_PROMPTS_ID : SAMPLE_PROMPTS_EN;

  async function submitResearch(queryText: string) {
    const trimmed = queryText.trim();
    if (!trimmed) return;

    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/hadiths/research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: trimmed, language }),
      });

      const data = (await res.json()) as {
        result?: HadithResearchResponse;
        error?: string;
      };

      if (!res.ok || !data.result) {
        setError(data.error || 'Unable to complete AI research query.');
        return;
      }

      setResult(data.result);
    } catch {
      setError('Network error while connecting to the research endpoint.');
    } finally {
      setIsLoading(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    submitResearch(question);
  }

  const matchedHadiths = (result?.matchedIds ?? [])
    .map((id) => allHadiths.find((h) => h.id === id))
    .filter((item): item is HadithRecord => Boolean(item));

  return (
    <section
      id="ai-research"
      aria-label="AI Hadith Research Desk"
      className="rounded-lg border border-[#E5DEC9] bg-white p-6 md:p-8"
    >
      <div className="max-w-3xl">
        <p className="text-xs font-medium uppercase tracking-widest text-[#78350F]">
          AI Research Desk
        </p>
        <h2 className="mt-1 font-display text-3xl font-semibold text-[#1C1917]">
          Thematic Inquiry &amp; Cross-Reference Study
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[#57534E]">
          Ask a question in English or Indonesian to synthesize relevant narrations directly from
          the verified archive.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="mt-6 flex flex-col sm:flex-row gap-3">
        <label htmlFor="research-input" className="sr-only">
          Research question
        </label>
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            id="research-input"
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={
              language === 'id'
                ? 'Tanyakan tema hadits, misalnya: adab berbicara, sabar, menuntut ilmu...'
                : 'Ask a thematic question, e.g. consistency in worship, anger management, charity...'
            }
            className="w-full rounded-md border border-[#D6CEBE] bg-[#FBF9F5] pl-10 pr-4 py-2.5 text-sm text-[#1C1917] placeholder:text-[#78716C] focus:border-[#14532D] focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={isLoading || !question.trim()}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-[#14532D] text-sm font-medium text-white hover:bg-[#14532D]/90 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14532D]"
        >
          {isLoading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Researching...
            </>
          ) : (
            <>
              Run Inquiry
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </form>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="text-xs text-[#78716C]">Suggested inquiries:</span>
        {samplePrompts.map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => {
              setQuestion(prompt);
              submitResearch(prompt);
            }}
            className="text-xs text-[#44403C] hover:text-[#14532D] underline decoration-[#D6CEBE] underline-offset-4 transition-colors text-left"
          >
            {prompt}
          </button>
        ))}
      </div>

      {error && (
        <div
          role="alert"
          className="mt-6 rounded-md border border-[#9A3412]/30 bg-[#9A3412]/5 p-4 flex items-start gap-3 text-sm text-[#9A3412]"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <p className="leading-relaxed">{error}</p>
        </div>
      )}

      {result && (
        <div className="mt-6 pt-6 border-t border-[#ECE6D8] grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 space-y-4">
            <h3 className="font-display text-2xl font-semibold text-[#1C1917]">
              Synthesized Findings
            </h3>
            <p className="text-[15px] leading-relaxed text-[#292524] whitespace-pre-line">
              {result.answer}
            </p>

            {result.keyTakeaways.length > 0 && (
              <div className="pt-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#57534E]">
                  Study Takeaways
                </h4>
                <ul className="mt-2 space-y-1.5 list-disc pl-4 text-sm text-[#44403C]">
                  {result.keyTakeaways.map((point, idx) => (
                    <li key={idx} className="leading-relaxed">
                      {point}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <p className="text-xs text-[#78716C] italic pt-2 border-t border-[#ECE6D8]">
              {result.scholarlyCaveat}
            </p>
          </div>

          <div className="lg:col-span-5">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#57534E]">
              Cited Archive Records ({matchedHadiths.length})
            </h4>
            {matchedHadiths.length === 0 ? (
              <p className="mt-3 text-sm text-[#78716C]">
                No specific records from the current catalog were matched.
              </p>
            ) : (
              <div className="mt-3 space-y-3">
                {matchedHadiths.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectHadith(item)}
                    className="w-full text-left rounded-md border border-[#E5DEC9] bg-[#FBF9F5] p-3.5 hover:border-[#14532D] transition-colors"
                  >
                    <div className="flex items-center gap-2 text-xs text-[#57534E]">
                      <span className="font-medium text-[#1C1917]">{item.collection}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">No. {item.number}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#14532D]">{item.grade}</span>
                    </div>
                    <p className="mt-1 font-display text-lg font-semibold text-[#1C1917]">
                      {item.title}
                    </p>
                    <p className="mt-1 text-xs text-[#57534E] line-clamp-2">
                      {language === 'id' ? item.translationId : item.translationEn}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
