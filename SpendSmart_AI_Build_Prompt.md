# SpendSmart AI — Build Prompt

Paste this whole prompt into your AI coding tool (Antigravity, Claude Code, etc.) to scaffold and build the project in one pass.

---

## Project Overview

Build a web app called **SpendSmart AI** — tagline: *"Spend with Clarity"*.

It is an AI-integrated expense tracker that supports both manual entry and photo/receipt-based entry. The goal is a polished, functional MVP that can be demoed today.

---

## Tech Stack

- **Frontend:** HTML, CSS, vanilla JavaScript (no framework — keep it simple and fast to ship)
- **Backend:** Python, Flask
- **AI:** Groq API (for receipt OCR/parsing, voice-to-expense parsing, and the insights chatbot)
- **Storage:** Local JSON file (`data/expenses.json`) for MVP — structured so it can be swapped for a real database later. Receipt images saved to `data/receipts/` and referenced by filename in the JSON.
- **Styling constraint:** ALL styling must live in a **single file**, `style.css`, at the project root. No inline styles, no per-page CSS files. Use CSS custom properties (variables) at the top of the file for colors, spacing, and fonts so the whole theme can be edited from one place.

---

## Folder Structure

```
spendsmart-ai/
├── app.py                  # Flask entry point, all routes
├── requirements.txt
├── .env                    # GROQ_API_KEY=xxxx (never hardcode the key)
├── .env.example
├── data/
│   ├── expenses.json       # array of expense objects
│   └── receipts/           # uploaded receipt images
├── static/
│   ├── style.css           # THE single stylesheet
│   ├── script.js           # main app logic, fetch calls to backend
│   └── charts.js           # chart rendering logic (Chart.js via CDN)
├── templates/
│   ├── index.html          # dashboard
│   ├── add_expense.html    # manual + photo + voice entry
│   ├── archive.html        # digital receipt archive
│   └── onboarding.html     # 10-step onboarding demo
└── README.md
```

---

## Backend — `app.py` (Flask)

Implement these routes:

1. `GET /` — dashboard (renders `index.html`)
2. `GET /add` — add expense page
3. `POST /api/expenses` — add a new expense (manual entry: amount, category, merchant, date, notes)
4. `GET /api/expenses` — return all expenses as JSON (support optional query params: `?month=`, `?category=`)
5. `POST /api/expenses/scan` — accepts an uploaded receipt image, sends it to Groq for OCR/parsing (extract merchant, amount, date, line items), saves the image to `data/receipts/`, returns parsed data for user confirmation before saving
6. `POST /api/expenses/voice` — accepts a transcribed text string (e.g. "I spent $12 at Starbucks"), sends to Groq to parse into structured expense data (amount, merchant, inferred category), returns parsed data for confirmation
7. `POST /api/chat` — AI chat endpoint. Takes a user question, pulls relevant expense data from `expenses.json`, sends both to Groq with a system prompt instructing it to act as a personal finance insights assistant, returns the response
8. `GET /api/summary` — returns aggregated stats for the dashboard: total spend, savings estimate, monthly breakdown by category, data shaped for 8 chart types (see below)
9. `POST /api/expenses/batch` — accepts multiple images in one request for batch scanning / multi-page stitching (treat consecutive pages as one long receipt, concatenate OCR text before parsing)
10. `DELETE /api/expenses/<id>` — delete an expense

Load `GROQ_API_KEY` from `.env` using `python-dotenv`. Never expose the key to frontend — all Groq calls happen server-side.

Expense object shape (JSON):
```json
{
  "id": "uuid",
  "amount": 12.50,
  "merchant": "Starbucks",
  "category": "Food & Drink",
  "date": "2026-07-16",
  "notes": "",
  "receipt_image": "receipts/abc123.jpg",
  "source": "manual | photo | voice",
  "created_at": "ISO timestamp"
}
```

---

## Frontend Features to Implement

### 1. AI-Powered Receipt Scanning
- File upload input (accepts camera capture on mobile via `capture="environment"`)
- On upload, POST to `/api/expenses/scan`, show a loading state, then show a confirmation card with the parsed merchant/amount/date/category so the user can edit before saving

### 2. Voice Entry
- Use the browser's built-in `SpeechRecognition` / `webkitSpeechRecognition` API to capture speech client-side, convert to text, then POST the text to `/api/expenses/voice`
- Show parsed result for confirmation before saving (same pattern as receipt scan)

### 3. Intelligent Dashboard
- Pull data from `/api/summary`
- Render **8 chart types** using Chart.js (via CDN): e.g. pie (category breakdown), bar (monthly totals), line (spending trend over time), doughnut (top merchants), stacked bar (category by month), radar (spending habits vs budget), horizontal bar (top 5 categories), area chart (cumulative spend)
- Show total spending, estimated savings, and a monthly breakdown summary at the top

### 4. Smart Insights & AI ChatBox
- A chat widget (fixed bottom-right, expandable) that POSTs user questions to `/api/chat`
- Display conversation history in the session (client-side state is fine for MVP)

### 5. Digital Receipt Archive
- Grid/list view of all expenses with a receipt image attached
- Click to view full-size image, with expense details overlaid or alongside
- Search/filter by merchant, date range, category

### 6. Batch Mode & Multi-Page Stitching
- Allow multi-file select in the upload input
- Send all files together to `/api/expenses/batch`
- Backend treats them as one logical receipt (or multiple — decide based on whether Groq's OCR suggests continuation, e.g. no clear total on early pages)

### 7. Shareable Cards
- A "Generate Summary Card" button on the dashboard that renders a styled card (canvas or styled HTML converted to image via `html2canvas` CDN) with weekly/monthly totals, downloadable as PNG

### 8. User Experience
- Add subtle CSS transitions/animations (fade-ins, button press feedback)
- Add haptic feedback on supported mobile browsers via `navigator.vibrate()` on key actions (save expense, scan complete)
- Build a **10-step onboarding demo** (`onboarding.html`) — a simple step-through modal/carousel introducing each feature, shown on first visit (track via `localStorage` flag)

---

## Styling Requirements

- Single file: `static/style.css`
- Define CSS custom properties at `:root` for: primary color, secondary/accent color, background, text colors, font family, spacing scale, border-radius scale
- Mobile-first responsive design (this is an expense tracker — assume heavy mobile usage for receipt photos)
- Clean, modern fintech aesthetic — generous whitespace, clear typographic hierarchy, a confident accent color for CTAs (e.g. amounts, "Save" buttons)

---

## Build Order (for getting a working demo TODAY)

1. Scaffold folder structure + `requirements.txt` (flask, python-dotenv, groq, werkzeug)
2. Build `app.py` with the manual-entry route and JSON storage working end-to-end first
3. Build `index.html` + `style.css` skeleton + dashboard with at least 2-3 charts wired to real data
4. Build `add_expense.html` manual entry form, confirm full round trip (add → shows on dashboard)
5. Add photo scanning route + UI (this is the most complex integration — do it once the core loop works)
6. Add voice entry
7. Add AI chat box
8. Add archive page
9. Add batch mode, shareable cards, onboarding, polish/animations last (nice-to-haves if time runs short)

---

## Notes
- Keep Groq prompts strict: for receipt/voice parsing, instruct the model to return **only valid JSON** matching the expense schema, no prose, so the backend can parse it directly without brittle string handling.
- Wrap all Groq calls in try/except with a sensible fallback (e.g. return the raw text and let the user fill in the form manually) so a bad AI response never breaks the flow on demo day.
