export type HadithGrade = 'Sahih' | 'Hasan';

export type HadithCollection =
  | 'Sahih al-Bukhari'
  | 'Sahih Muslim'
  | 'Jami at-Tirmidhi'
  | 'Sunan Abu Dawud'
  | 'Sunan Ibn Majah'
  | 'Sunan an-Nasai'
  | 'Arbain an-Nawawi';

export type HadithTopic =
  | 'Intention & Sincerity'
  | 'Ethics & Character'
  | 'Knowledge & Wisdom'
  | 'Worship & Devotion'
  | 'Social Responsibility'
  | 'Patience & Gratitude';

export interface HadithRecord {
  id: string;
  collection: HadithCollection;
  book: string;
  number: string;
  narrator: string;
  grade: HadithGrade;
  topic: HadithTopic;
  title: string;
  arabic: string;
  transliteration: string;
  translationEn: string;
  translationId: string;
  sanadChain: string[];
  isCustom?: boolean;
}

export interface HadithAnalysis {
  summary: string;
  historicalContext: string;
  keyLessons: string[];
  practicalApplication: string;
  narratorNote: string;
  relatedTopics: string[];
}

export interface HadithResearchResponse {
  answer: string;
  matchedIds: string[];
  scholarlyCaveat: string;
  keyTakeaways: string[];
}
