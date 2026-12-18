import 'dotenv/config';
import crypto from 'crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { HADITH_ARCHIVE } from './src/data/hadithArchive.ts';
import type {
  HadithAnalysis,
  HadithCollection,
  HadithGrade,
  HadithRecord,
  HadithResearchResponse,
  HadithTopic,
} from './src/types/hadith.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const HOST = '0.0.0.0';
const MAX_CUSTOM_RECORDS = 100;

const ALLOWED_COLLECTIONS = new Set<HadithCollection>([
  'Sahih al-Bukhari',
  'Sahih Muslim',
  'Jami at-Tirmidhi',
  'Sunan Abu Dawud',
  'Sunan an-Nasai',
  'Sunan Ibn Majah',
  'Arbain an-Nawawi',
]);

const ALLOWED_TOPICS = new Set<HadithTopic>([
  'Intention & Sincerity',
  'Ethics & Character',
  'Knowledge & Wisdom',
  'Worship & Devotion',
  'Social Responsibility',
  'Patience & Gratitude',
]);

const ALLOWED_GRADES = new Set<HadithGrade>(['Sahih', 'Hasan']);

// In-memory store seeded with curated authentic Hadith archive
const hadithStore: HadithRecord[] = [...HADITH_ARCHIVE];

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

function createRateLimiter(options: {
  windowMs: number;
  maxRequests: number;
  message: string;
}) {
  const buckets = new Map<string, RateLimitBucket>();

  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    // Prune expired entries occasionally to bound memory usage
    if (buckets.size > 1000) {
      for (const [key, entry] of buckets.entries()) {
        if (entry.resetAt <= now) {
          buckets.delete(key);
        }
      }
    }

    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const current = buckets.get(clientIp);

    if (!current || current.resetAt <= now) {
      buckets.set(clientIp, { count: 1, resetAt: now + options.windowMs });
      return next();
    }

    if (current.count >= options.maxRequests) {
      const retryAfterSeconds = Math.max(1, Math.ceil((current.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSeconds));
      return res.status(429).json({
        code: 'RATE_LIMITED',
        error: options.message,
      });
    }

    current.count += 1;
    return next();
  };
}

function verifySameOrigin(req: Request, res: Response, next: NextFunction) {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    return next();
  }

  const origin = req.get('origin');
  const expectedHost = (req.get('x-forwarded-host') || req.get('host') || '')
    .split(',')[0]
    .trim()
    .toLowerCase();

  if (origin) {
    try {
      const parsedOrigin = new URL(origin);
      if (expectedHost && parsedOrigin.host.toLowerCase() !== expectedHost) {
        return res.status(403).json({
          code: 'ORIGIN_MISMATCH',
          error: 'Cross-origin mutation requests are not permitted.',
        });
      }
    } catch {
      return res.status(403).json({
        code: 'INVALID_ORIGIN',
        error: 'Invalid request origin header.',
      });
    }
  }

  return next();
}

function readBoundedString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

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
    message: 'Unable to reach the AI research service right now. Please try again later.',
  };
}

async function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    if (process.env.NODE_ENV === 'production') {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });

  app.use(express.json({ limit: '64kb' }));

  const generalApiLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    maxRequests: 120,
    message: 'Too many API requests. Please wait a moment and try again.',
  });

  const mutationLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    maxRequests: 20,
    message: 'Too many catalog changes submitted. Please wait a minute before trying again.',
  });

  const aiLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    maxRequests: 12,
    message: 'AI research rate limit reached. Please wait a minute before sending another inquiry.',
  });

  app.use('/api', generalApiLimiter);
  app.use('/api', verifySameOrigin);

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, count: hadithStore.length });
  });

  app.get('/api/hadiths', (req, res) => {
    const q = readBoundedString(req.query.q, 200).toLowerCase();
    const collection = readBoundedString(req.query.collection, 64);
    const topic = readBoundedString(req.query.topic, 64);
    const grade = readBoundedString(req.query.grade, 16);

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

  app.post('/api/hadiths', mutationLimiter, (req, res) => {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      return res.status(400).json({ error: 'Invalid request payload.' });
    }

    const customCount = hadithStore.filter((item) => item.isCustom).length;
    if (customCount >= MAX_CUSTOM_RECORDS) {
      return res.status(429).json({
        error: 'Archive custom entry capacity reached. Remove older custom entries first.',
      });
    }

    const body = req.body as Record<string, unknown>;
    const title = readBoundedString(body.title, 200);
    const arabic = readBoundedString(body.arabic, 2000);
    const translationEn = readBoundedString(body.translationEn, 2000);
    const narrator = readBoundedString(body.narrator, 120);
    const number = readBoundedString(body.number, 32);
    const collectionRaw = readBoundedString(body.collection, 64) as HadithCollection;

    if (!title || !arabic || !translationEn || !narrator || !number || !collectionRaw) {
      return res.status(400).json({
        error:
          'Title, Arabic text, English translation, narrator, collection, and reference number are required.',
      });
    }

    if (!ALLOWED_COLLECTIONS.has(collectionRaw)) {
      return res.status(400).json({ error: 'Unsupported Hadith collection selected.' });
    }

    const gradeRaw = readBoundedString(body.grade, 16) as HadithGrade;
    const grade: HadithGrade = ALLOWED_GRADES.has(gradeRaw) ? gradeRaw : 'Sahih';

    const topicRaw = readBoundedString(body.topic, 64) as HadithTopic;
    const topic: HadithTopic = ALLOWED_TOPICS.has(topicRaw) ? topicRaw : 'Ethics & Character';

    const book = readBoundedString(body.book, 160) || 'General Archive';
    const transliteration = readBoundedString(body.transliteration, 2000);
    const translationId = readBoundedString(body.translationId, 2000) || translationEn;

    const rawSanad = Array.isArray(body.sanadChain) ? body.sanadChain.slice(0, 20) : [];
    const sanadChain = rawSanad
      .map((s) => readBoundedString(s, 120))
      .filter(Boolean);

    const newRecord: HadithRecord = {
      id: `custom-${crypto.randomUUID()}`,
      collection: collectionRaw,
      book,
      number,
      narrator,
      grade,
      topic,
      title,
      arabic,
      transliteration,
      translationEn,
      translationId,
      sanadChain: sanadChain.length > 0 ? sanadChain : [narrator],
      isCustom: true,
    };

    hadithStore.unshift(newRecord);
    return res.status(201).json({ item: newRecord });
  });

  app.delete('/api/hadiths/:id', mutationLimiter, (req, res) => {
    const id = readBoundedString(req.params.id, 64);
    if (!/^custom-[a-zA-Z0-9-]+$/.test(id)) {
      return res.status(400).json({ error: 'Invalid custom Hadith identifier.' });
    }

    const index = hadithStore.findIndex((item) => item.id === id && item.isCustom);
    if (index === -1) {
      return res.status(404).json({ error: 'Custom Hadith record not found.' });
    }
    hadithStore.splice(index, 1);
    return res.json({ deleted: id });
  });

  app.post('/api/hadiths/analyze', aiLimiter, async (req, res) => {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      return res.status(400).json({ error: 'Invalid request payload.' });
    }

    const body = req.body as Record<string, unknown>;
    const hadithId = readBoundedString(body.hadithId, 64);
    const language = body.language === 'id' ? 'id' : 'en';

    if (!hadithId) {
      return res.status(400).json({ error: 'A valid Hadith ID is required.' });
    }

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

  app.post('/api/hadiths/research', aiLimiter, async (req, res) => {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      return res.status(400).json({ error: 'Invalid request payload.' });
    }

    const body = req.body as Record<string, unknown>;
    const rawQuestion = typeof body.question === 'string' ? body.question.trim() : '';
    const language = body.language === 'id' ? 'id' : 'en';

    if (!rawQuestion) {
      return res.status(400).json({ error: 'Please enter a research question or topic.' });
    }

    if (rawQuestion.length > 600) {
      return res.status(400).json({
        error: 'Research question must be 600 characters or fewer.',
      });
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
        input: `User Research Query: "${rawQuestion}"\n\nCurated Hadith Archive:\n${catalogSummary}`,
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

  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err instanceof SyntaxError && 'body' in err) {
      return res.status(400).json({ error: 'Malformed JSON request body.' });
    }
    return next(err);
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
