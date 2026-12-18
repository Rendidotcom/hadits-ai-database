import { X } from 'lucide-react';
import { useState } from 'react';
import type {
  HadithCollection,
  HadithGrade,
  HadithRecord,
  HadithTopic,
} from '../types/hadith';

interface AddHadithModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (hadith: HadithRecord) => void;
}

const COLLECTIONS: HadithCollection[] = [
  'Sahih al-Bukhari',
  'Sahih Muslim',
  'Jami at-Tirmidhi',
  'Sunan Abu Dawud',
  'Sunan an-Nasai',
  'Sunan Ibn Majah',
  'Arbain an-Nawawi',
];

const TOPICS: HadithTopic[] = [
  'Intention & Sincerity',
  'Ethics & Character',
  'Knowledge & Wisdom',
  'Worship & Devotion',
  'Social Responsibility',
  'Patience & Gratitude',
];

export function AddHadithModal({ isOpen, onClose, onCreated }: AddHadithModalProps) {
  const [title, setTitle] = useState('');
  const [collection, setCollection] = useState<HadithCollection>('Sahih al-Bukhari');
  const [book, setBook] = useState('');
  const [number, setNumber] = useState('');
  const [narrator, setNarrator] = useState('');
  const [grade, setGrade] = useState<HadithGrade>('Sahih');
  const [topic, setTopic] = useState<HadithTopic>('Ethics & Character');
  const [arabic, setArabic] = useState('');
  const [transliteration, setTransliteration] = useState('');
  const [translationEn, setTranslationEn] = useState('');
  const [translationId, setTranslationId] = useState('');
  const [sanadText, setSanadText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const sanadChain = sanadText
        .split('>')
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await fetch('/api/hadiths', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          collection,
          book,
          number,
          narrator,
          grade,
          topic,
          arabic,
          transliteration,
          translationEn,
          translationId,
          sanadChain,
        }),
      });

      const data = (await res.json()) as { item?: HadithRecord; error?: string };
      if (!res.ok || !data.item) {
        setError(data.error || 'Could not catalog Hadith entry.');
        return;
      }

      onCreated(data.item);
      setTitle('');
      setBook('');
      setNumber('');
      setNarrator('');
      setArabic('');
      setTransliteration('');
      setTranslationEn('');
      setTranslationId('');
      setSanadText('');
      onClose();
    } catch {
      setError('Network error while saving Hadith entry.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-hadith-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 overflow-y-auto"
    >
      <div className="w-full max-w-2xl rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] p-6 md:p-8 my-8">
        <div className="flex items-start justify-between gap-4 border-b border-[#E5DEC9] pb-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-widest text-[#78350F]">
              Catalog Submission
            </p>
            <h2
              id="add-hadith-title"
              className="mt-1 font-display text-2xl font-semibold text-[#1C1917]"
            >
              Add Hadith Record to Archive
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close catalog modal"
            className="p-2 rounded-md text-[#57534E] hover:text-[#1C1917] hover:bg-[#EFE9DC] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4 text-sm">
          {error && (
            <p className="rounded-md border border-[#9A3412]/30 bg-[#9A3412]/5 p-3 text-xs text-[#9A3412]">
              {error}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">
                Entry Title *
              </label>
              <input
                required
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Removing Harm from the Road"
                className="w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm text-[#1C1917] focus:border-[#14532D] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">
                Primary Narrator *
              </label>
              <input
                required
                type="text"
                value={narrator}
                onChange={(e) => setNarrator(e.target.value)}
                placeholder="e.g. Abu Hurairah"
                className="w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm text-[#1C1917] focus:border-[#14532D] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#44403C] mb-1">
                Collection *
              </label>
              <select
                value={collection}
                onChange={(e) => setCollection(e.target.value as HadithCollection)}
                className="w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm text-[#1C1917] focus:border-[#14532D] focus:outline-none"
              >
                {COLLECTIONS.map((col) => (
                  <option key={col} value={col}>
                    {col}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">
                Hadith No. *
              </label>
              <input
                required
                type="text"
                value={number}
                onChange={(e) => setNumber(e.target.value)}
                placeholder="e.g. 2472"
                className="w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm text-[#1C1917] focus:border-[#14532D] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">
                Grade *
              </label>
              <select
                value={grade}
                onChange={(e) => setGrade(e.target.value as HadithGrade)}
                className="w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm text-[#1C1917] focus:border-[#14532D] focus:outline-none"
              >
                <option value="Sahih">Sahih</option>
                <option value="Hasan">Hasan</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">
                Book / Chapter
              </label>
              <input
                type="text"
                value={book}
                onChange={(e) => setBook(e.target.value)}
                placeholder="e.g. Book of Good Manners"
                className="w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm text-[#1C1917] focus:border-[#14532D] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">
                Thematic Topic
              </label>
              <select
                value={topic}
                onChange={(e) => setTopic(e.target.value as HadithTopic)}
                className="w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm text-[#1C1917] focus:border-[#14532D] focus:outline-none"
              >
                {TOPICS.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#44403C] mb-1">
              Arabic Text (Matn) *
            </label>
            <textarea
              required
              dir="rtl"
              rows={2}
              value={arabic}
              onChange={(e) => setArabic(e.target.value)}
              placeholder="النص العربي للحديث..."
              className="w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 font-arabic text-lg text-[#1C1917] focus:border-[#14532D] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#44403C] mb-1">
              English Translation *
            </label>
            <textarea
              required
              rows={2}
              value={translationEn}
              onChange={(e) => setTranslationEn(e.target.value)}
              placeholder="English rendering of the narration..."
              className="w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm text-[#1C1917] focus:border-[#14532D] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">
                Indonesian Translation
              </label>
              <textarea
                rows={2}
                value={translationId}
                onChange={(e) => setTranslationId(e.target.value)}
                placeholder="Terjemahan Bahasa Indonesia (opsional)..."
                className="w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm text-[#1C1917] focus:border-[#14532D] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">
                Sanad Chain (separate with &gt;)
              </label>
              <textarea
                rows={2}
                value={sanadText}
                onChange={(e) => setSanadText(e.target.value)}
                placeholder="Al-Bukhari > Qutaybah > Malik > Abu Hurairah"
                className="w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm text-[#1C1917] focus:border-[#14532D] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#44403C] mb-1">
              Transliteration
            </label>
            <input
              type="text"
              value={transliteration}
              onChange={(e) => setTransliteration(e.target.value)}
              placeholder="Latin transliteration (optional)"
              className="w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm text-[#1C1917] focus:border-[#14532D] focus:outline-none"
            />
          </div>

          <div className="pt-4 border-t border-[#E5DEC9] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-[#57534E] hover:text-[#1C1917] rounded-md transition-colors whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 text-xs font-medium rounded-md bg-[#14532D] text-white hover:bg-[#14532D]/90 disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              {isSubmitting ? 'Saving...' : 'Save to Archive'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
