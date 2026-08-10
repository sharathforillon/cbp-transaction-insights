# Mashreq · Conversational Money Insights

A high-fidelity, fully working prototype of a generative-AI financial analyst living
inside the Mashreq Mobile chatbot: the customer talks to their own spending data, and
every answer that earns it becomes a pre-validated cross-sell moment.

Runs entirely offline. No backend, no API keys, **no network requests at runtime** —
fonts are bundled locally and every number is computed in the browser from a seeded
mock ledger.

---

## Run it

```bash
npm install && npm run dev
```

Opens on <http://localhost:5273> at the home screen.

```bash
npm test
```

117 tests: ledger integrity, the demo-script numbers, the card-matching arithmetic, the
savings plan and deposit side, the governance rules, a check that every quick reply the
assistant offers is answerable, and the "narrator never calculates" source check.

---

## Architecture in 60 seconds

> **The platform calculates. The model only narrates.**

```
utterance
   │
   ├─ nlu.ts ────────▶ { intent, entities, language, confidence }
   │                    deterministic keyword + regex matcher, 4 languages,
   │                    one-character typo tolerance, no model in the loop
   │
   ├─ query.ts ──────▶ ResultObject
   │                    pure functions over the ledger. Every figure the
   │                    customer will ever see is produced here — and only here.
   │                    Returns data, never prose.
   │
   ├─ insights.ts ───▶ Insight[]      deterministic Discover rules, each with an
   │                                  explicit threshold and a plain-language template
   │
   ├─ crosssell.ts ──▶ Offer | null   four archetypes, one offer per turn at most,
   │                                  amounts priced from the ledger rows themselves
   │
   ├─ cardmatch.ts ──▶ CardMatch      every card in the catalogue priced against the
   │                                  customer's own rows, ranked net of annual fees
   │
   ├─ savings.ts ────▶ SavingsPlan    "how do I save money?" — route each category to
   │                                  the card that pays best, then where they drifted
   │
   ├─ idlecash.ts ───▶ IdleCashPlan   the deposit side: idle balances and the monthly
   │                                  surplus, priced at the rate the ledger qualifies for
   │
   ├─ followups.ts ──▶ string[]       quick replies built from the answer on screen,
   │                                  never repeating what was already asked
   │
   ├─ narrator.ts ───▶ Block[]        FORMATS ONLY. NEVER CALCULATES.
   │
   └─ trace.ts ──────▶ Trace          every stage captured for the dev overlay
```

**The hard boundary.** `src/engine/narrator.ts` may not perform arithmetic on any
numeric field of a `ResultObject`, an `Offer` or an `Insight`. No `+ - * /` on result
values, no `Math.*`, no `.reduce()`, no re-ranking. If a number needs to exist,
a deterministic service computed it first; the narrator picks a template and
substitutes a pre-computed, pre-formatted value.

That rule is enforced, not merely documented — `src/engine/__tests__/narrator.spec.ts`
strips comments and string literals from the narrator source and fails the build if an
arithmetic operator appears anywhere near a numeric result field.

This is what "grounded by construction" means in practice. A hallucinated figure is not
unlikely here; it is *unrepresentable*. The narration layer has no arithmetic to
hallucinate with.

**Prove it live.** Press `T` (or long-press any assistant message) to open the turn
trace: detected language, intent and confidence, extracted entities, the query function
that ran, the raw `ResultObject` JSON, and the offer decision — the rule that fired with
its evidence, or the named rule that suppressed it.

### File map

```
src/
  types.ts                  every contract in one file — read this first
  engine/
    ledger.ts               14 months of seeded UAE transactions (1,107 rows)
    merchants.ts            merchant catalogue, weights, brand colours
    customer.ts             profile, holdings, eligibility flags, PRODUCT_TERMS
    time.ts                 period resolution (this month, July, weekend, since Ramadan…)
    format.ts               Intl.NumberFormat('en-AE'), RTL helpers
    strings.ts              the phrase book: en / ar / hi / ur templates
    nlu.ts                  utterance -> Interpretation
    query.ts                (intent, entities) -> ResultObject      [pure]
    insights.ts             Discover rules over the ledger -> Insight[]
    products.ts             the four-card catalogue — rates, caps, fees, perks
    cardmatch.ts            prices every card against the customer's own rows
    savings.ts              the savings plan: earn more, put idle cash to work, spend less
    idlecash.ts             idle balances and surplus, priced against the Interest Saver
    followups.ts            contextual, non-repeating quick replies
    crosssell.ts            ResultObject + customer -> Offer | null
    narrator.ts             ResultObject -> Block[]                 [formats only]
    trace.ts                per-turn trace capture
    index.ts                the turn orchestrator
  shell/                    the Mashreq Mobile home screen
  chat/                     the bottom sheet, message rendering, block renderers
  presenter/                presenter drawer + trace overlay
  state/store.tsx           session state, persistence, presenter toggles
```

---

## The data

`ledger.ts` is built from an explicit month × category budget matrix. Each bucket
declares a total and a row count; rows are then split so they sum **exactly** to the
declared total. That is what lets the headline figures be computed rather than written
into copy. The seed is fixed, so every run of the demo produces byte-identical data.

Pinned so the narrative lands (all asserted in `ledger.spec.ts`):

| Fact | Value |
|---|---|
| July 2026 Shopping | **AED 5,248** against a 6-month average of **AED 2,618** (2.0×) |
| August 2026 month-to-date (1–9 Aug) | **AED 23,412**, Transport **22.0%** |
| Dining this month | **24** transactions, **AED 3,200**, **+28%** on the 6-month average |
| Groceries this month | **9** transactions, **AED 1,850**, **6** on the debit card |
| Carrefour visits this month | **11** |
| Duplicate pair | Shake Shack, AED 168.00 twice on 4 Aug |
| Price creep | Netflix AED 39 → AED 55 from May 2026 |
| July Shopping drivers | AED 2,358 — without them July lands at **AED 2,890** |

Two reconciliations worth naming, because the numbers in the brief could not all be
literally true at once:

1. **Carrefour 11 visits vs 9 grocery transactions.** Carrefour is a hypermarket, so
   four of the eleven August visits are categorised as Shopping (household, non-food)
   and seven as Groceries. Both figures are computed from the same rows.
2. **AED 74 on AED 1,850 of groceries.** 4% of 1,850 is exactly 74, so the cashback base
   is the full category spend, not just the six debit transactions. The rule prices
   *everything that did not go through the Cashback Card* — the six debit payments and
   the three on the classic credit card. The copy says exactly that, and the trace shows
   the nine row ids it summed.


---

## Card matching and the savings plan

The four Mashreq credit cards are declared in `products.ts` — rates, caps, fees,
eligibility bands, perks. `cardmatch.ts` prices **every** card against the customer's
own transactions row by row, applies each card's monthly cap month by month rather than
annualising it away, subtracts the annual fee, and ranks what is left.

Because the rates differ by category, a different card wins each part of the customer's
life — and that falls out of the arithmetic rather than being staged:

| Their spending | Best card | Worth |
|---|---|---|
| Dining, AED 30,000 a year | **Cashback Card** at 4% | AED 1,200 a year |
| Groceries, AED 25,800 a year | **Cashback Card** at 4% | AED 1,032 a year |
| Transport, AED 44,520 a year | **Solitaire** at 5% | AED 2,226 a year |
| Shopping, AED 37,092 a year | **noon Card**, blended 2.3% | AED 856 a year |
| Whole wallet, net of fees | **Solitaire**, AED 3,334.64 — but only AED 61 ahead of the free Cashback Card |

`savings.ts` answers *"how can I save money on my spending?"* with both honest levers,
in the order that actually helps:

1. **Earn more on the same spend.** Route each category to the card that pays best on it.
   For this customer that is **AED 4,256.21 a year** — and **AED 2,232 of it needs no new
   product at all**, because it is the Cashback Card they already hold, used where it
   pays 4% instead of a debit card that pays nothing. Their current wallet earns
   **AED 8.28 a year**.
2. **Spend less where you drifted.** Only where they are above *their own* six-month
   norm, and only on discretionary categories — July Shopping was AED 2,630 over, giving
   AED 3,398.33 across three categories. Remittances and rent-like obligations are never
   included; telling someone to send less money home is not advice.

Three rules keep it honest:

- **A perk is never counted as money.** Lounge access and golf are listed; only rewards
  value is summed.
- **A card that costs more than it returns is never recommended.** The annual fee is
  subtracted before ranking, and a negative step is dropped entirely.
- **Eligibility gates the recommendation, not the copy.** The salary comes from the
  ledger's own credits, not a declared figure. Turn `affordabilityPass` off in the
  presenter panel and every new-card route disappears — the plan falls back to what the
  customer can already do with the cards in their wallet.

Asking for a recommendation is treated as an **answer, not an unsolicited offer**: it is
what the customer requested, so it does not consume the two-offer session budget. The
trace says so explicitly (`NOT_AN_OFFER`), which means the RECOVER offer still lands on
the very next turn.

---

## The deposit side, and the shape of the answer

Spending optimisation is half the story. `idlecash.ts` prices the other half: balances
sitting in accounts that pay nothing, and the surplus that accumulates every month.

The interesting part is the rate. The Interest Saver pays more when the salary lands with
the bank — and whether it does is **a fact in the ledger**, not something the customer has
to assert. Six consecutive salary credits of AED 32,000 qualify them for **6.25%** rather
than 5%, and the engine prices that condition on its own: **AED 753.71 a year**.

| | |
|---|---|
| Idle in NEO Plus Savings | AED 18,970.15, earning nothing → **AED 1,185.63 a year** |
| Monthly surplus | AED 6,887.83, six months running → **AED 2,582.94 a year** |
| Current account | AED 7,900 — left alone, it is the spending float |
| Deposit side total | **AED 3,768.57 a year** |
| Cards + deposits | **AED 8,024.78 a year** |

**The answer is crisp by design.** "How can I save money?" returns four blocks: the number,
and the **three biggest moves** — cards and deposits ranked together on the same measure,
dirhams a year. Two of the three need no new product. The long-form plan, with every
category route, every card step and the spending drift, is one tap away behind *Show me
the full breakdown* — offered, not imposed.

---

## Cross-sell: the four archetypes

`crosssell.ts` returns **at most one offer per turn**, evaluated in order.

| Archetype | Condition | Badge | Demo value |
|---|---|---|---|
| **RECOVER** | Holds the Cashback Card but ≥33% of the category went on debit | `WORTH KNOWING` | AED 74 on groceries |
| **UPGRADE** | Does *not* hold it, and `salaryVerified && creditPolicyPass && affordabilityPass` | `PRE-APPROVED` | AED 128 on dining |
| **ANTICIPATE** | Repeat cross-border transfers, three months running | `WORTH KNOWING` | FX margin on the corridor volume |
| **GROW** | Consistent month-end surplus, surfaced on a Discover turn | `WORTH KNOWING` | profit on the retained surplus |

`PRODUCT_TERMS` in `customer.ts` holds the rate (4%), the monthly cap (AED 200) and the
accelerated categories, each marked
`// PLACEHOLDER — replace with published Mashreq Cashback Card terms before any external use.`
The card catalogue in `products.ts` reads the Cashback Card's terms from that same
constant, so the archetypes and the card comparison can never drift apart. Every other
card's rates, caps and fees are placeholders too, marked as such at the top of the file.

**Suppression rules**, all implemented and all visible in the trace:

- no offer when the utterance carries a complaint or dispute signal — and none for the
  rest of the session once one has been raised;
- no offer on two consecutive turns;
- no offer for a category already dismissed in this session;
- at most two offers per session;
- no offer on a servicing, boundary or unanswerable turn.

**Copy rules.** The answer comes first and is complete on its own; the offer is a
separate block below it, never woven into the answer sentence. Every amount is computed.
Tone is observational — "Worth knowing", not "Great news". `Not interested` is always
present and always one tap.

---

## The demo script

Every step below works typed or tapped. Each is covered by a test in
`src/engine/__tests__/demo.spec.ts`.

| # | Say this | Expect |
|---|---|---|
| 1 | `Where did my money go this month?` | Total **AED 23,412**, 6-month chart, category ranking, chips |
| 2 | `Show my Talabat orders` | Talabat card — 8 visits, total, average, last visit — plus the transactions |
| 3 | `How much did I spend on groceries this month?` | **AED 1,850** across 9 · **RECOVER offer, AED 74**, `WORTH KNOWING` |
| 4 | `Where did I spend the most this month?` | Transport tops the ranking · **UPGRADE offer, AED 128**, `PRE-APPROVED` — *turn off `Holds Cashback Card` first* |
| 5 | `Why was July so expensive?` | Scoped to Shopping, three drivers, counterfactual: **"July lands at AED 2,890 — close to your AED 2,618 normal"** |
| 6 | `and June?` | Inherits the Shopping scope, answers **AED 2,468**, says "Still looking at shopping" |
| 7 | `Compare this month with last month` | August **AED 23,412** against July **AED 31,035** |
| 8 | `Anything interesting this month?` | Three Discover insights: the doubled charge, the Netflix price creep, 11 Carrefour visits |
| 9 | `How many times did I visit Carrefour?` | **11 times**, with the spend and per-visit average |
| 10 | `Show transactions above AED 500` | 7 transactions, **AED 8,812**, plus a deep link |
| 11 | `What did I spend on the weekend?` | Scoped to Sat 8 – Sun 9 Aug, compared against the last four weekends |
| 12 | `كم صرفت على البقالة هذا الشهر؟` | **Full Arabic answer, RTL layout**, `1,850 درهم`, Arabic chips |
| 13 | `इस महीने मैंने खाने पर कितना खर्च किया?` | Hindi answer, **AED 3,200** on dining |
| 14 | `Should I invest in gold?` | Boundary refusal, an adjacent in-scope offer of help, **no product offer** |
| 15 | `I never made this transaction` | Apology, dispute routing, recent transactions — **offers locked for the rest of the session** |
| 16 | `What's my balance?` | **AED 48,320.15** available across the three accounts |
| 17 | *Tap the Money insights card* | Chat opens pre-seeded on the July Shopping insight with `Why so high?` / `Which merchants?` |
| 18 | *Tap `View all 9 in Money Insights →`* | Sheet closes, the Money insights card pulses a highlight ring |

### The card and savings turns

| Say this | Expect |
|---|---|
| `How can I save more money on my spending?` | The savings plan — **AED 4,256.21 a year**, of which **AED 2,232 needs no new product**; per-category card routing; then where July drifted |
| `Which card suits my spending?` | All four cards ranked net of fees — **Solitaire at AED 3,334.64**, just AED 61.12 ahead of the free Cashback Card |
| `What's the best card for dining?` | Same engine ranked on dining alone — the **Cashback Card at AED 1,200 a year**, ahead of both premium cards |
| `Is Solitaire worth it for me?` | Named-card question, answered against the fee and the card they hold |

Unknown input never dead-ends: it comes back with three things the assistant can do.
Typos and partial merchant names resolve (`talabt`, `carefour`, `AMAZON`).

---

## Keyboard shortcuts

| Key | Does |
|---|---|
| `P` | Presenter drawer — one-tap script, eligibility switches, reset, skip animations |
| `T` | Turn trace for the most recent answer (also: long-press any assistant message) |
| `F` | Full-bleed mode — drops the phone bezel for a clean projected screen |
| `Esc` | Close the trace or the presenter drawer |

Triple-tap the NEO PLUS logo to open the presenter drawer without a keyboard.

---

## Language and RTL

Language is detected per message by script and keyword. Arabic and Urdu replies flip the
whole answer — bubble, cards, chips and transaction list — to `dir="rtl"` with mirrored
alignment and IBM Plex Sans Arabic. Hindi uses Noto Sans Devanagari. Numerals stay
Western Arabic (`1,850`); currency reads `1,850 درهم`. Session context survives a
mid-conversation language switch: ask in English, follow up in Arabic.

Discover insight templates are English-only in this prototype; every other answer type is
translated across all four languages.

---

## Notes on fidelity

- Merchant marks are drawn from scratch as inline SVG in each brand's colours. No logo
  files are fetched, scraped or bundled — which is both a licensing choice and what keeps
  the app at zero network requests.
- Fonts (Plus Jakarta Sans, IBM Plex Sans Arabic, Noto Sans Devanagari) are bundled as
  local `woff2` in `public/fonts`.
- The conversation is kept in `sessionStorage`, so a mid-demo reload does not lose the
  thread — but it expires after 30 minutes of inactivity, so the app never opens on a
  stale conversation. A fresh tab always starts clean, and **Reset demo** clears it
  outright.
- An answer reveals itself once. Closing and reopening the sheet renders the thread
  whole; only the newest message ever animates.
- `prefers-reduced-motion` disables streaming and bar animations; **Skip animations** in
  the presenter drawer does the same on demand.
