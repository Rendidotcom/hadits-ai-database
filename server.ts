import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { HADITH_ARCHIVE } from './src/data/hadithArchive.ts';
import type {
  HadithAnalysis,
  HadithRecord,
  HadithResearchResponse,
} from './src/types/hadith.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const HOST = '0.0.0.0';

// In-memory store seeded with curated authentic Hadith archive
const hadithStore: HadithRecord[] = [...HADITH_ARCHIVE];

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function formatGeminiError(err: unknown): { status: number; message: string; code: string } {
  const rawMessage = err instanceof Error ? err.message : String(err);
  const lower = rawMessage.toLowerCase();

  if (lower.includes('api_key_invalid') || lower.includes('api key not valid') || lower.includes('400')) {
    return {
      status: 400,
      code: 'API_KEY_INVALID',
      message:
        'The configured GEMINI_API_KEY appears invalid. Please verify it in Settings > Secrets.',
    };
  }
  if (lower.includes('permission_denied') || lower.includes('403')) {
    return {
      status: 403,
      code: 'PERMISSION_DENIED',
      message:
        'Gemini API access was denied. Please check your API key permissions in Settings > Secrets.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      code: 'RESOURCE_EXHAUSTED',
      message:
        'Gemini API rate limit or quota exceeded. Please try again shortly or verify your billing tier in Settings > Secrets.',
    };
  }
  return {
    status: 502,
    code: 'UPSTREAM_ERROR',
    message: `Unable to reach the AI research service: ${rawMessage}`,
  };
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, count: hadithStore.length });
  });

  app.get('/api/hadiths', (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const collection =
      typeof req.query.collection === 'string' ? req.query.collection.trim() : '';
    const topic = typeof req.query.topic === 'string' ? req.query.topic.trim() : '';
    const grade = typeof req.query.grade === 'string' ? req.query.grade.trim() : '';

    const filtered = hadithStore.filter((item) => {
      if (collection && collection !== 'All' && item.collection !== collection) {
        return false;
      }
      if (topic && topic !== 'All' && item.topic !== topic) {
        return false;
      }
      if (grade && grade !== 'All' && item.grade !== grade) {
        return false;
      }
      if (!q) {
        return true;
      }
      const haystack = [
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
      return haystack.includes(q);
    });

    res.json({ items: filtered, total: hadithStore.length });
  });

  app.post('/api/hadiths', (req, res) => {
    const body = req.body as Partial<HadithRecord> | undefined;
    if (
      !body ||
      !body.title?.trim() ||
      !body.arabic?.trim() ||
      !body.translationEn?.trim() ||
      !body.narrator?.trim() ||
      !body.collection?.trim() ||
      !body.number?.trim()
    ) {
      return res.status(400).json({
        error:
          'Title, Arabic text, English translation, narrator, collection, and reference number are required.',
      });
    }

    const newRecord: HadithRecord = {
      id: `custom-${Date.now()}`,
      collection: body.collection,
      book: body.book?.trim() || 'General Archive',
      number: body.number.trim(),
      narrator: body.narrator.trim(),
      grade: body.grade === 'Hasan' ? 'Hasan' : 'Sahih',
      topic: body.topic || 'Ethics & Character',
      title: body.title.trim(),
      arabic: body.arabic.trim(),
      transliteration: body.transliteration?.trim() || '',
      translationEn: body.translationEn.trim(),
      translationId: body.translationId?.trim() || body.translationEn.trim(),
      sanadChain:
        Array.isArray(body.sanadChain) && body.sanadChain.length > 0
          ? body.sanadChain.map((s) => String(s).trim()).filter(Boolean)
          : [body.narrator.trim()],
      isCustom: true,
    };

    hadithStore.unshift(newRecord);
    return res.status(201).json({ item: newRecord });
  });

  app.delete('/api/hadiths/:id', (req, res) => {
    const { id } = req.params;
    const index = hadithStore.findIndex((item) => item.id === id && item.isCustom);
    if (index === -1) {
      return res.status(404).json({ error: 'Custom Hadith record not found.' });
    }
    hadithStore.splice(index, 1);
    return res.json({ deleted: id });
  });

  app.post('/api/hadiths/analyze', async (req, res) => {
    const { hadithId, language } = (req.body ?? {}) as {
      hadithId?: string;
      language?: 'en' | 'id';
    };

    const hadith = hadithStore.find((item) => item.id === hadithId);
    if (!hadith) {
      return res.status(404).json({ error: 'Hadith record not found.' });
    }

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        code: 'MISSING_API_KEY',
        error:
          'GEMINI_API_KEY is not configured on the server. Add your Gemini API key in Settings > Secrets to enable AI scholarly analysis.',
      });
    }

    const targetLang = language === 'id' ? 'Indonesian' : 'English';

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        store: false,
        system_instruction: `You are a meticulous, respectful scholar of Hadith studies (Ulum al-Hadith) assisting students and educators. Provide balanced, accurate, non-sectarian scholarly commentary in ${targetLang}. Never fabricate chains of narration or invent unverified attributions; stick strictly to established classical understanding of the provided text.`,
        input: [
          `Analyze the following Hadith record for an educational archive:`,
          `Collection: ${hadith.collection} (#${hadith.number})`,
          `Book: ${hadith.book}`,
          `Primary Narrator: ${hadith.narrator}`,
          `Grade: ${hadith.grade}`,
          `Arabic: ${hadith.arabic}`,
          `English Translation: ${hadith.translationEn}`,
          `Indonesian Translation: ${hadith.translationId}`,
        ].join('\n'),
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              summary: {
                type: 'string',
                description: 'Concise 2-sentence scholarly overview of the Hadith.',
              },
              historicalContext: {
                type: 'string',
                description:
                  'Background context (Asbab al-Wurud or textual setting) in 2-3 sentences.',
              },
              keyLessons: {
                type: 'array',
                items: { type: 'string' },
                description: '3 to 4 clear moral, spiritual, or educational takeaways.',
              },
              practicalApplication: {
                type: 'string',
                description: 'How this teaching applies in contemporary daily life and study.',
              },
              narratorNote: {
                type: 'string',
                description:
                  'Brief note on the primary narrator and the significance of the collection.',
              },
              relatedTopics: {
                type: 'array',
                items: { type: 'string' },
                description: '3 to 5 concise thematic keywords.',
              },
            },
            required: [
              'summary',
              'historicalContext',
              'keyLessons',
              'practicalApplication',
              'narratorNote',
              'relatedTopics',
            ],
          },
        },
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        return res.status(502).json({
          code: 'EMPTY_RESPONSE',
          error: 'The AI model returned an empty response. Please try again.',
        });
      }

      const parsed = JSON.parse(raw) as HadithAnalysis;
      return res.json({ analysis: parsed });
    } catch (err) {
      const formatted = formatGeminiError(err);
      return res.status(formatted.status).json({
        code: formatted.code,
        error: formatted.message,
      });
    }
  });

  app.post('/api/hadiths/research', async (req, res) => {
    const { question, language } = (req.body ?? {}) as {
      question?: string;
      language?: 'en' | 'id';
    };

    if (!question?.trim()) {
      return res.status(400).json({ error: 'Please enter a research question or topic.' });
    }

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        code: 'MISSING_API_KEY',
        error:
          'GEMINI_API_KEY is not configured on the server. Add your Gemini API key in Settings > Secrets to enable AI Hadith research.',
      });
    }

    const catalogSummary = hadithStore
      .map(
        (h) =>
          `[${h.id}] ${h.collection} #${h.number} (${h.grade}) | Narrator: ${h.narrator} | Topic: ${h.topic} | Title: ${h.title} | Text: ${h.translationEn}`
      )
      .join('\n');

    const targetLang = language === 'id' ? 'Indonesian' : 'English';

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        store: false,
        system_instruction: `You are a scholarly Hadith research assistant. Respond in ${targetLang}. Ground your answer primarily in the curated Hadith archive provided below. Only include IDs in matchedIds that exist verbatim in the provided archive list. Be clear, concise, and faithful to classical Hadith scholarship.`,
        input: `User Research Query: "${question.trim()}"\n\nCurated Hadith Archive:\n${catalogSummary}`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              answer: {
                type: 'string',
                description:
                  'A clear, well-structured 1-2 paragraph scholarly answer referencing the relevant narrations.',
              },
              matchedIds: {
                type: 'array',
                items: { type: 'string' },
                description:
                  'Array of exact Hadith IDs from the provided archive that directly support the answer.',
              },
              keyTakeaways: {
                type: 'array',
                items: { type: 'string' },
                description: '2 to 4 concise study takeaways.',
              },
              scholarlyCaveat: {
                type: 'string',
                description:
                  'A brief reminder about consulting qualified scholars for formal legal rulings (fiqh).',
              },
            },
            required: ['answer', 'matchedIds', 'keyTakeaways', 'scholarlyCaveat'],
          },
        },
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        return res.status(502).json({
          code: 'EMPTY_RESPONSE',
          error: 'The AI research assistant returned an empty response.',
        });
      }

      const parsed = JSON.parse(raw) as HadithResearchResponse;
      const validIds = new Set(hadithStore.map((h) => h.id));
      parsed.matchedIds = (parsed.matchedIds ?? []).filter((id) => validIds.has(id));

      return res.json({ result: parsed });
    } catch (err) {
      const formatted = formatGeminiError(err);
      return res.status(formatted.status).json({
        code: formatted.code,
        error: formatted.message,
      });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, HOST, () => {
    console.log(`Hadits AI Database running on http://${HOST}:${PORT}`);
  });
}

createApp();
