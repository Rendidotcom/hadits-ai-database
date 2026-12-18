import { BookOpen, Check, Copy, Trash2 } from 'lucide-react';
import type { HadithRecord } from '../types/hadith';

interface HadithCardProps {
  hadith: HadithRecord;
  language: 'en' | 'id';
  showTransliteration: boolean;
  isSelected: boolean;
  isCopied: boolean;
  onSelect: (hadith: HadithRecord) => void;
  onCopyCitation: (hadith: HadithRecord) => void;
  onDeleteCustom?: (id: string) => void;
}

export function HadithCard({
  hadith,
  language,
  showTransliteration,
  isSelected,
  isCopied,
  onSelect,
  onCopyCitation,
  onDeleteCustom,
}: HadithCardProps) {
  const translation = language === 'id' ? hadith.translationId : hadith.translationEn;

  return (
    <article
      className={`rounded-lg border transition-colors duration-150 ${
        isSelected
          ? 'border-[#14532D] bg-[#F4EFE6]/70'
          : 'border-[#E5DEC9] bg-white hover:border-[#C7BDA6]'
      }`}
    >
      <div className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#57534E]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-[#1C1917]">{hadith.collection}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">No. {hadith.number}</span>
            <span aria-hidden="true">·</span>
            <span className="font-medium text-[#14532D]">Grade: {hadith.grade}</span>
            <span aria-hidden="true">·</span>
            <span>{hadith.narrator}</span>
          </div>
          <span className="text-xs text-[#78716C]">{hadith.topic}</span>
        </div>

        <h3 className="mt-3 font-display text-2xl font-semibold leading-snug text-[#1C1917]">
          {hadith.title}
        </h3>

        <p
          dir="rtl"
          lang="ar"
          className="mt-4 font-arabic text-2xl leading-[2.1] text-[#1C1917] text-right"
        >
          {hadith.arabic}
        </p>

        {showTransliteration && hadith.transliteration && (
          <p className="mt-3 text-sm italic leading-relaxed text-[#57534E]">
            {hadith.transliteration}
          </p>
        )}

        <p className="mt-4 text-[15px] leading-relaxed text-[#292524] max-w-prose">
          {translation}
        </p>

        <div className="mt-5 pt-4 border-t border-[#ECE6D8] flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-[#78716C] truncate max-w-xs">{hadith.book}</span>

          <div className="flex items-center gap-2 shrink-0">
            {hadith.isCustom && onDeleteCustom && (
              <button
                type="button"
                onClick={() => onDeleteCustom(hadith.id)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#9A3412] hover:bg-[#9A3412]/10 rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A3412]"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Remove
              </button>
            )}

            <button
              type="button"
              onClick={() => onCopyCitation(hadith)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#44403C] hover:text-[#1C1917] hover:bg-[#F4EFE6] rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14532D]"
            >
              {isCopied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#14532D]" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copy Citation
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => onSelect(hadith)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14532D] ${
                isSelected
                  ? 'bg-[#14532D] text-white'
                  : 'bg-[#F4EFE6] text-[#1C1917] hover:bg-[#E7E0D0]'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              {isSelected ? 'Inspecting' : 'Inspect & Study'}
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
