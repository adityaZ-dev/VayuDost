# VayuDost — Urban Air Quality Assistant

**Tagline:** *Your friendly companion for cleaner air.*  
Built for **Google PromptWars · Challenge 6 (Urban Air Quality Assistant)**.

VayuDost is a GenAI-powered clean-air companion that helps families and communities navigate winter smog and urban air pollution through real-time **Indian CPCB NAQI** monitoring, low-emission daily routines, indoor air quality hacks, sustainable lifestyle alternatives with quantified direct impact, and neighborhood pollution tracking.

---

## Challenge 6 Alignment

| Challenge 6 Requirement | Implementation in VayuDost |
| :--- | :--- |
| **GenAI-powered assistant** | **Vayu AI** (`/api/chat`) built on `@google/genai` streaming with server-side context injection (live NAQI, dominant pollutant, weather dispersion, household sensitivity profile, Today's Plan, sustainable swaps, and multi-city comparisons) plus `gemini-3.8-flash` + fallback resilience. |
| **Low-emission daily routines** | **Today's Clean-Air Plan** (`/api/plan`) prioritizes daily habits matched to real AQI, wind dispersion, commute mode, and cooking fuel, persisted in SQLite/Prisma. |
| **Indoor air quality hacks** | **Indoor Air Quality Toolkit** offers forecast-timed ventilation windows, kitchen exhaust timing, stopping incense/dry sweeping, and a room-size CADR HEPA sizing advisor. |
| **Sustainable alternatives & direct impact** | **Choice Impact Simulator** (`src/lib/aqi/impact-calculator.ts`) interactively models weekly CO₂ avoided (`kg/week`) and personal PM exposure reduction (`%`) for commute, cooking fuel, and zero-burning swaps tailored to local weather/smog. |
| **Families & communities** | **Family Profile** captures children, elderly members, and respiratory sensitivities; **Community Tab** (`/api/community`) provides 24h local incident reports with transactional upvote deduplication (`PollutionVote` → `corroborated` at 3+ confirmations) and CPCB SAMEER / CPGRAMS escalation links. |

---

## Architecture & Tech Stack

- **Framework:** Next.js 15 (App Router), React 19, TypeScript (`strict`), Tailwind CSS v4
- **AI Integration:** `@google/genai` (`src/app/api/chat/route.ts`, server-only `GEMINI_API_KEY`)
- **Live Data Feeds:**
  - Open-Meteo Air Quality & Weather APIs (`PM2.5`, `PM10`, `NO2`, `SO2`, `O3`, `CO`, US AQI kept separate, temp, humidity, wind, hourly series)
  - Optional WAQI nearest official station lookup (`WAQI_API_TOKEN`)
  - Official **Indian CPCB NAQI** piecewise linear sub-index calculation (`src/lib/aqi/cpcb.ts`)
- **Database:** Prisma ORM + PostgreSQL (`prisma/schema.prisma`: `HouseholdProfile`, `SavedLocation`, `DailyPlanCompletion`, `PollutionReport`, `PollutionVote`)
- **Audio Wellness:** Zero-asset **Web Audio API** soundscape synthesizer (`src/components/audio/AmbientAudioPlayer.tsx`)

---

## Prompting & Context Grounding (`buildVayuSystemPrompt`)

Every call to `POST /api/chat` constructs a structured server prompt from real verified state:
1. Active location coordinates, CPCB NAQI score/band, dominant pollutant, monitoring station vs. model disclosure, trend vs. 3h earlier, and forecast cleanest 2h ventilation window.
2. Household profile (adults, children, elderly, respiratory sensitivity, commute, exercise, cooking fuel, HEPA purifier).
3. Prioritized daily plan progress and illustrative direct CO₂/PM impact estimates.
4. Real multi-city snapshots for up to 4 saved locations.
5. Strict grounding constraints: never fabricate readings/timestamps, never claim "guaranteed safe", and frame guidance strictly as wellness support.

---

## Deploy to Vercel

1. Import `adityaZ-dev/VayuDost` in [Vercel](https://vercel.com/new).
2. In your Vercel project, go to **Storage → Create Database → Neon / Postgres** (sets `DATABASE_URL` automatically).
3. Add **Environment Variables**:
   - `GEMINI_API_KEY`: your Gemini API key
   - `WAQI_API_TOKEN` *(optional)*: WAQI station token for official city monitors
4. Deploy! Vercel runs `npm run build` (`prisma generate && next build`).
5. Push the schema once to your Postgres database:
   ```bash
   npx prisma db push
   ```

## Local Setup

```bash
npm install
cp .env.example .env.local
# Add DATABASE_URL (PostgreSQL connection string) and GEMINI_API_KEY in .env.local
npx prisma generate && npx prisma db push
npm run dev
```

### Verification Commands

```bash
npm run lint
npm run typecheck
npm run test
npm run build
```
