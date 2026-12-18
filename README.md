# Hadits AI Database

A scholarly Hadith archive and AI-assisted research workspace built with React, Vite, Express, and the Gemini Interactions API (`@google/genai`).

## Features

- **Curated Bilingual Archive**: Browse authentic Hadith narrations with Arabic matn, transliteration, English and Indonesian translations, and chains of narration (*sanad*).
- **Search & Filtering**: Filter by classical collection, thematic topic, authenticity grade (*Sahih* / *Hasan*), or keyword.
- **Server-Side AI Research & Analysis**: Thematic inquiry and scholarly commentary powered by server-side Gemini API routes (`/api/hadiths/research` and `/api/hadiths/analyze`).
- **Catalog Submission**: Add custom Hadith records and export filtered archive sets as JSON.

## Security & Environment Configuration

1. Copy `.env.example` to `.env` for local development (never commit `.env` to GitHub).
2. Set `GEMINI_API_KEY` in `.env` locally or in **Settings > Secrets** when deploying.
3. Keep all credential files out of version control; `.gitignore` blocks `.env*`, `credentials/*`, and key files by default.

## Local Development

```bash
npm install
npm run dev
```

The server runs on `http://localhost:3000`.