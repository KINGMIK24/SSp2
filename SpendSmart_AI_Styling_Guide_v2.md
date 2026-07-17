# SpendSmart AI — Styling & Visual Identity Guide (v2, Hybrid Dashboard Direction)

**This supersedes the v1 "torn-receipt ledger" concept.** New direction: a **moss-toned SaaS finance dashboard** — the airy, organic softness of Reference A blended with the dense, structured card-and-table system of Reference B, weighted toward B. The receipt/ledger metaphor is retired; the "signature element" is now the **moss gradient card + circular icon badges + inline sparkline rows**, described below.

---

## Color palette

```css
:root {
  /* Base surfaces — soft, low-contrast, from Ref A */
  --ink: #1E241B;              /* primary text */
  --paper: #F4F6F1;             /* page background — warm-neutral, not stark white */
  --surface: #FFFFFF;           /* card/table backgrounds */
  --sidebar-tint: #EEF1EA;      /* light gray-green sidebar panel, from Ref B */

  /* Signature accent — dark olive/moss, from Ref B, dominant weight */
  --moss: #4A5D45;              /* card gradient start, primary brand accent */
  --moss-deep: #262F22;         /* card gradient end / diagonal sheen */
  --moss-soft: rgba(74,93,69,0.10);  /* tinted backgrounds, soft-fill buttons */

  /* Secondary accents — kept from v1, now used for status dots + tags only */
  --jade: #1B8A6B;               /* positive / income / savings dot */
  --amber: #C97A2B;              /* neutral / category dot */
  --ledger-red: #B23A32;         /* overspend / alert dot */
  --slate: #6B7280;              /* muted text, meta labels */

  --border: rgba(30,36,27,0.10);
  --border-soft: rgba(30,36,27,0.06);

  --radius-sm: 8px;
  --radius-md: 12px;
  --radius-lg: 18px;
  --radius-pill: 999px;
  --space-1: 4px; --space-2: 8px; --space-3: 12px; --space-4: 16px; --space-6: 24px; --space-8: 32px;
}
```

**Why:** moss/olive reads calm and premium without being another mint-fintech clone, and it's close enough to the old jade to keep continuity — jade now demotes to a semantic "positive" dot rather than the primary brand color. The soft paper/surface base keeps Ref A's air; the moss cards carry Ref B's density and gravity.

---

## Typography

No change from v1 — both references support this system fine.

- **Display:** `Space Grotesk` — nav brand, page H1/H2, big balance numbers.
- **Body:** `Inter` — all UI copy, table labels, descriptions.
- **Data:** `IBM Plex Mono` — every amount, date, %, right-aligned in tables/lists.

```css
--font-display: 'Space Grotesk', sans-serif;
--font-body: 'Inter', sans-serif;
--font-mono: 'IBM Plex Mono', monospace;
```

Type scale unchanged: H1 28px/500, H2 20px/500, Body 15px/400, Small/meta 13px/400 `--slate`, all monetary values mono + right-aligned.

---

## Sidebar navigation (merged)

Blend Ref A's warmth with Ref B's structure:

- `--sidebar-tint` background, full height, **collapsible** with a chevron toggle at the top (Ref B behavior).
- Nav items: icon + label rows, `--radius-sm` hover state, active item gets a `--moss-soft` fill + left accent bar in `--moss`.
- Below primary nav, keep Ref A's **"Expense Groups" checklist block**: small colored dot (not a full checkbox) before each label — `--jade` for savings/positive groups, `--ledger-red` for flagged/overspend groups, `--amber` for everyday/neutral groups. This is the one piece of Ref A's visual language that survives intact.
- No decorative floral art anywhere — see Layout principles below for its replacement.

---

## Signature element — moss card + circle badge + sparkline row

Replaces the torn-receipt motif entirely.

**Moss gradient cards** (balance card, "your card," any featured metric):
```css
.moss-card {
  background: linear-gradient(135deg, var(--moss) 0%, var(--moss-deep) 100%);
  border-radius: var(--radius-lg);
  color: #F4F6F1;
  position: relative;
  overflow: hidden;
}
.moss-card::after {
  /* subtle diagonal sheen, Ref B */
  content: "";
  position: absolute;
  top: -50%; left: -20%;
  width: 60%; height: 200%;
  background: linear-gradient(120deg, rgba(255,255,255,0.08), transparent 60%);
  transform: rotate(15deg);
}
```
Card corners stay generously rounded (`--radius-lg`) even in dense table contexts — this is where Ref A's softness tempers Ref B's sharper SaaS edges.

**Circle icon badges** (transaction rows, subscription lists, contact avatars): 32–36px circle, `--surface` or tinted fill, centered icon/initial — used consistently instead of square icons.

**Inline sparklines**: every data-dense table row (Currency, Expense History, category performance) gets a small trailing sparkline in `--jade`/`--ledger-red` depending on trend direction, `--slate` when neutral. Keep them tiny (≈60×20px) and unlabeled — they're texture, not a chart.

---

## Layout & density (Ref B weighted)

- **Tighter SaaS density** over Ref A's airy consumer spacing: smaller row heights (36–40px in tables), more columns where data supports it, tables over card-grids as the default for lists (Currency, Expense History, Customer Transactions style).
- **No decorative floral/organic illustration accents.** That "soft/organic" signal is now carried entirely by rounded corners, the paper background tone, and generous card radius — not by imagery.
- Metric summary row at top (balance, income, expense, currency-style mini panel) stays card-grid, 3–4 across desktop, stacked on mobile — this is the one place Ref A's pastel-metric-card format survives, just recolored into moss/paper instead of pastel gradients.
- Dashboard hero still leads with the total-balance number in large mono type inside a moss card, not a plain banner.

---

## Buttons

- **Primary (Send, Save, Scan):** `--radius-pill`, `--moss` fill, white text, no shadow.
- **Secondary (Receive, Cancel, Voice entry):** `--radius-pill`, `--moss-soft` fill, `--ink` text, no border (soft-fill pill per Ref B, not Ref A's ghost-outline style).
- **Destructive (Delete):** `--ledger-red` text on transparent, pill shape, fills red at 10% on hover.

---

## Motion

- Table rows / sparklines: fast, quiet 150ms ease transitions only.
- The one deliberate motion moment carries over from v1, re-themed: when a receipt scan or voice entry completes, the confirmation surface animates in as a **moss card reveal** — height/opacity, `cubic-bezier(0.34, 1.56, 0.64, 1)`, 300–400ms. No "printing" effect since the receipt metaphor is gone — just a confident card pop.
- Respect `prefers-reduced-motion: reduce` → plain fade fallback.

---

## Component quick-reference

| Element | Treatment |
|---|---|
| Primary button | `--radius-pill`, `--moss` fill, white text |
| Secondary button | `--radius-pill`, `--moss-soft` fill, `--ink` text |
| Destructive action | `--ledger-red` text, pill, red-10% fill on hover |
| Featured/balance card | Moss gradient (`--moss`→`--moss-deep`), diagonal sheen, `--radius-lg` |
| Metric summary cards | `--surface` on `--paper`, mono number, muted label, 3–4 across grid |
| Data tables | Dense rows (36–40px), circle icon badges, right-aligned mono values, trailing sparkline |
| Sidebar | `--sidebar-tint` bg, collapsible chevron, colored-dot expense groups |
| Category dots | `--jade` positive / `--amber` neutral / `--ledger-red` flagged — dot only, no stamp/pill shape |
| Input fields | White bg, 1px `--border`, `--radius-sm`, mono font for amounts |
| Chat bubble (AI) | `--paper` bg, `--ink` text, `--radius-md` |
| Chat bubble (user) | `--moss-soft` bg, `--ink` text, `--radius-md` |

---

## Quick-paste implementation prompt

> Build the SpendSmart AI UI as a moss-toned SaaS finance dashboard. Base surfaces are warm-neutral white/paper (`#F4F6F1` bg, `#FFFFFF` cards) with a light gray-green collapsible sidebar (`#EEF1EA`). Featured cards (balance, card widget) use a dark olive/moss diagonal-gradient fill (`#4A5D45` → `#262F22`) with a subtle sheen overlay and generously rounded corners (18px). Typography: Space Grotesk for headings/big numbers, Inter for body/UI copy, IBM Plex Mono for every monetary value and date, right-aligned. Buttons are fully pill-shaped with soft moss fills, not outlined. Data lists (transactions, currency rates, subscriptions) are dense tables with 36–40px rows, circular icon badges, and tiny trailing sparklines colored jade (`#1B8A6B`) for positive trend / red (`#B23A32`) for negative. Sidebar expense-group items use small colored dots (jade/amber/red) instead of checkboxes. No decorative illustration or floral accents anywhere — softness comes from color warmth and rounded radii only, not imagery. One motion moment: confirmation cards pop in with a bouncy cubic-bezier(0.34,1.56,0.64,1) reveal on scan/voice-entry completion; everything else is 150ms ease.
