# SpendSmart AI — UX & Content Guide

Separate from styling — this covers how each screen should flow and exactly what words go where. Voice: plain, active, no filler. Say what happened, not "successfully."

---

## Navigation & information architecture

Bottom nav on mobile / top nav on desktop, 4 items:
- **Dashboard** (home icon) — the default landing screen
- **Add** (plus icon) — opens manual/photo/voice entry
- **Archive** (folder icon) — receipt history
- **Chat** (message icon) — AI insights chat

Keep the label set to these four nouns everywhere — don't rename "Add" to "New expense" on one screen and "Log spend" on another.

---

## Onboarding (10 steps)

Each step: one screen, one idea, one visual, skip button always visible top-right. Progress dots at bottom, not a numbered "Step 3 of 10" label — the dots already communicate that.

1. **Welcome** — Headline: "Spend with clarity." Body: "Track every rupee without the spreadsheet." CTA: "Get started"
2. **Manual entry** — "Log an expense in seconds." Show the amount + category form.
3. **Photo scanning** — "Or just snap the receipt." Show a camera icon pulling data into a form.
4. **Voice entry** — "Say it instead of typing it." Show mic icon + example: "I spent 200 rupees at the pharmacy."
5. **Dashboard** — "See where it's really going." Preview 2-3 chart types.
6. **AI chat** — "Ask questions about your spending." Example prompt: "How much did I spend on food this month?"
7. **Archive** — "Every receipt, saved for later." Useful for returns, warranty claims, taxes.
8. **Batch mode** — "Scan a stack of receipts at once." For grocery runs or trip expenses.
9. **Shareable cards** — "Share your monthly recap." Show a sample summary card.
10. **Permissions** — Ask for camera + microphone access here, with a one-line reason each ("Camera access lets you scan receipts." / "Microphone access lets you log expenses by voice."). CTA: "Start tracking"

Store completion in `localStorage` (`onboarding_complete: true`) so it only shows once.

---

## Screen-by-screen copy

### Dashboard
- Page greeting: none needed — the total-spent number is the headline, per the styling guide. Skip "Welcome back" banners.
- Metric card labels: "Total spent", "Saved this month", "Receipts scanned" — plain nouns, no icons-as-labels.
- Empty state (no expenses yet): Headline "Nothing logged yet." Body: "Add your first expense to see your spending take shape." CTA: "Add expense"
- Chart section header: "Spending breakdown" (not "Analytics" or "Insights" — save "insights" for the chat feature so the words stay distinct)

### Add expense (manual)
- Field labels: "Amount", "Merchant", "Category", "Date", "Notes (optional)"
- Placeholder text: real examples, not "e.g." — Amount field placeholder: `450`. Merchant: `Starbucks`.
- Category select: don't force a dropdown-only choice — allow free text with autocomplete against existing categories, since a rigid list will frustrate users on day one.
- Save button: "Save expense" (verb-first, names the object)
- Success: no toast text needed beyond "Expense saved" — the new line appearing in the dashboard list is confirmation enough.

### Add expense (photo scan)
- Upload prompt: "Take a photo or upload a receipt"
- Loading state: "Reading your receipt…" (ellipsis = in progress only)
- Confirmation screen header: "Does this look right?" — then show editable parsed fields, not read-only text, since OCR will sometimes misread a total
- Confirm button: "Save expense" / Edit is implicit (fields are editable inline, no separate "Edit" button needed)
- Failure state: "Couldn't read that receipt clearly. Enter the details manually." — then drop straight into the manual form pre-focused on Amount. Never show a raw error string.

### Add expense (voice)
- Idle state: mic button with label "Tap to speak"
- Listening state: mic button pulses, label changes to "Listening…"
- After transcription: show the recognized text plainly ("Heard: 'I spent 200 rupees at the pharmacy'") before showing parsed fields — lets the user catch a mishearing before it becomes a wrong expense
- Same confirmation pattern as photo scan: "Does this look right?" with editable fields

### Batch mode
- Entry point: "Scan multiple receipts" button on the Add screen, secondary to the main single-scan CTA
- Multi-file state: thumbnail strip of all uploaded pages, reorderable
- Processing: "Reading 4 receipts…"
- Result: a list of parsed expenses, each individually editable and individually deselectable before the batch save

### Archive
- Search placeholder: "Search by merchant or category"
- Filter labels: "Date range", "Category" — real filter controls, not just a text search
- Empty state: "No receipts saved yet." Body: "Scanned and saved receipts will show up here." No CTA needed — it's a passive archive, not an action screen.
- Receipt detail view: full image, parsed fields below in mono, a "Delete" action in `--ledger-red`, no "Are you sure?" modal for a low-stakes single delete — just an undo toast: "Expense deleted. Undo"

### AI chat
- Empty state / first open: "Ask me about your spending." Suggested prompt chips below it, e.g. "How much did I spend on food this month?", "Where can I cut back?", "Compare this month to last month." — chips use `sendPrompt`-style tap-to-ask, not typing required
- Input placeholder: "Ask about your spending"
- Claude's responses in chat: cite real numbers pulled from the user's actual data, never vague ("You're spending a lot on food") — always specific ("You spent ₹4,200 on food this month, 18% more than last month.")

### Shareable card generator
- Entry point on dashboard: "Share summary" button (secondary style, not primary — this is a nice-to-have action, jade primary stays reserved for Save/Scan actions)
- Card preview screen: shows the generated card with a "Download" and "Share" button
- Card content itself: total spend, top category, days tracked, tagline "Spend with clarity" — keep it to 3-4 numbers max, this is meant to be glanceable when shared

---

## Error & empty-state principles (apply everywhere)

- Say what happened, then what to do. One sentence each. No "Error:" prefix.
- Never surface raw API errors or stack traces to the user — catch everything, show a plain-language fallback, and drop the user into a working manual path (see photo-scan failure above).
- Empty states are an invitation, not an apology — never "Nothing here yet 😔". Name the space, explain it in one line, give a CTA when the screen is meant for action (Dashboard, Add) and skip the CTA when it's passive (Archive).

## Confirmation pattern (reused across scan/voice/batch)

Always: parse → show editable fields → user confirms → save. Never auto-save an AI-parsed expense without a confirmation step — OCR and voice parsing will be wrong often enough that skipping confirmation will erode trust in the app within the first few uses.
