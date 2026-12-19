# CareerPath AI

AI-powered career matching, skill-gap analysis, and 90-day learning roadmap generator tailored for **Pakistan** and **remote / global** tech & digital careers.

> **Disclaimer:** Market data is a curated prototype dataset; AI output is guidance, not guarantees.

---

## Features

- **Interactive 3D Hero:** Mouse-reactive Three.js particle network (`src/three/scene.js`) with tab-visibility pausing, automatic 50% particle reduction on mobile (`< 768px`), and `prefers-reduced-motion` support.
- **Multi-Step Profile Wizard (`#analyze`):**
  - **Step 1 — Skills:** Tag input with keyboard-accessible autocomplete (`ArrowUp`/`ArrowDown`/`Enter`/`Escape`/`Backspace`) backed by `data/skills-market.json`.
  - **Step 2 — Background:** Education level, experience level, and multi-select interest chips.
  - **Step 3 — Goal & Location:** Optional target role and location preference (`Pakistan`, `Remote`, `Global`).
- **AI Career Matches (`#results`):**
  - Top 3 career recommendations with animated SVG circular match-score gauges.
  - Per-card Chart.js radar chart comparing **Your skills** vs **Required skills**.
  - Missing-skills chips, strengths summary, salary outlook notes, skeleton loaders, and friendly error/retry handling.
- **90-Day Interactive Roadmap (`#roadmap`):**
  - Three-phase vertical timeline (`30 days`, `60 days`, `90 days`) with scroll-triggered GSAP animations.
  - Checkable goals & capstone projects persisted in `localStorage`.
  - One-click **Download roadmap** export as a `.txt` checklist.

---

## Architecture

```text
+-------------------------------------------------------------------+
|  Browser (Vite Vanilla JS)                                        |
|                                                                   |
|  index.html + src/main.js                                         |
|   ├── src/three/scene.js     (Fixed Three.js WebGL background)    |
|   ├── src/ui/analyzeForm.js  (3-step wizard + validation)         |
|   ├── src/ui/resultsView.js  (SVG gauges + Chart.js radar charts) |
|   └── src/ui/roadmapView.js  (GSAP timeline + localStorage + .txt)|
|            |                                                      |
|            v  src/api.js  (POST /api/analyze, POST /api/roadmap)  |
+------------+------------------------------------------------------+
             |  Netlify Redirect (/api/* -> /.netlify/functions/:splat)
             v
+-------------------------------------------------------------------+
|  Netlify Functions (Node.js)                                      |
|                                                                   |
|  netlify/functions/analyze.js  ──┐                                |
|  netlify/functions/roadmap.js  ──┼──> netlify/lib/groq.js         |
|                                  │     (Model fallback, JSON      |
|  data/skills-market.json ────────┘      validation & retry)       |
+----------------------------------+--------------------------------+
                                   |  HTTPS (Bearer GROQ_API_KEY)
                                   v
                    Groq Chat Completions API
```

---

## Tech Stack

- **Frontend:** Vanilla JavaScript (ES Modules), Vite, Custom CSS Design System (`src/styles/tokens.css`, `src/styles/global.css`)
- **3D & Motion:** Three.js, GSAP (`ScrollTrigger`)
- **Data Visualization:** Chart.js (Radar charts)
- **Backend / Serverless:** Netlify Functions (v1), `netlify-cli`
- **AI Provider:** Groq API (`openai/gpt-oss-120b` default, automatic fallback to `openai/gpt-oss-20b` and `qwen/qwen3.8-27b`)

---

## Local Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Create `.env` in the project root** (copy `.env.example` and add your Groq API key):
   ```env
   GROQ_API_KEY=your_groq_api_key_here
   ```

3. **Start the local dev server** (runs Vite + Netlify Functions together on `http://localhost:8888`):
   ```bash
   npx netlify dev
   ```

4. *(Optional)* Test the `/api/analyze` function from a second terminal:
   ```bash
   node scripts/test-analyze.mjs
   ```

---

## Environment Variables

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `GROQ_API_KEY` | **Yes** | — | Your Groq API key used by Netlify Functions (`analyze` and `roadmap`). Never exposed to the client. |
| `GROQ_MODEL` | No | `openai/gpt-oss-120b` | Primary Groq chat model ID. Automatically falls back to `openai/gpt-oss-20b` / `qwen/qwen3.8-27b` if unavailable. |

---

## Deploying to Netlify

1. Push the repository to GitHub/GitLab/Bitbucket (ensure `.env` is not committed — it is listed in `.gitignore`).
2. Create a new site in Netlify connected to your repository.
3. Netlify will automatically read `netlify.toml`:
   - **Build command:** `npm run build`
   - **Publish directory:** `dist`
   - **Functions directory:** `netlify/functions` (with `data/**` and `netlify/lib/**` bundled)
4. In **Site configuration → Environment variables**, add `GROQ_API_KEY` (and optionally `GROQ_MODEL`).
5. Trigger a deploy. All `/api/*` requests will route transparently to `/.netlify/functions/:splat`.

---

Built by Muhammad Shahab | KhaniX
