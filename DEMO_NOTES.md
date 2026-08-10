# Presenter run sheet

**Before you start:** `npm run dev`, open <http://localhost:5273>, press `F` if you want
full-bleed, and press `P` once to check the drawer opens. Leave `Holds Cashback Card`
**ON**. If you have run through already, hit **Reset demo**.

Everything is local. Nothing can time out, rate-limit or fail on stage.

---

## The 4-minute path

> One customer question, one governed offer, one proof.

| | Do | Say while it renders |
|---|---|---|
| 1 | Home screen, tap the **Money insights card** | "This card exists today. Today it is a dead end — you read it and that's it." |
| 2 | Chat opens pre-seeded on July's Shopping spike | "Now it opens a conversation about the customer's own money." |
| 3 | Tap **Why so high?** | "Three purchases explain it. Without them, July is AED 2,890 — normal. That's an answer, not a chart." |
| 4 | Type `How much did I spend on groceries this month?` | ⏸ **PAUSE HERE — the RECOVER moment.** |
| 5 | Let the offer land | "AED 1,850 across nine trips. Six went on debit. The Cashback Card she *already holds* would have returned AED 74. We didn't sell her anything — we told her something true about a product she owns." |
| 6 | Press `T` | "Here is that turn's trace. Intent, confidence, the query that ran, the raw result object, and the rule that fired with the nine ledger rows it summed. The language model never touched a number." |

Close with: *"The answer is grounded because the architecture makes it grounded, not
because we asked the model nicely."*

---

## The savings moment — the strongest 90 seconds in the demo

Run this straight after step 6, or on its own if you only get two minutes.

| | Do | Say while it renders |
|---|---|---|
| A | Type `How can I save more money on my spending?` | "This is the question every customer actually has." |
| B | Let the hero land: **AED 8,024.78 a year** | ⏸ **PAUSE.** "Eight thousand dirhams a year, without her buying one thing differently. Her money today earns her eight dirhams." |
| C | Read the three moves | "Not a report — three things to do, ranked by what they are worth. Cards and deposits competing on the same measure." |
| D | Point at move 1 | "The biggest one isn't a card at all. AED 18,970 sitting in a savings account earning nothing. In the Interest Saver, at **6.25%**, that's AED 3,768 a year." |
| E | Point at the 6.25% | "And she gets 6.25% rather than 5% because her salary has landed with us six months running. We didn't ask her — we read it off her own account. That condition alone is worth AED 753 a year." |
| F | Point at the badges | "**Two of the three need nothing new.** We led with the things we don't get paid for. That is exactly why she'll believe the third." |
| G | Tap **Show me the full breakdown** | "The detail is one tap away — every category, every card, net of every fee. Offered, not imposed." |
| H | Optional: press `P`, turn **affordabilityPass** off, re-run | "Every new-card route disappears. What's left is what she can already do with her own wallet." |

Close with: *"Four cards, one savings account, one engine, zero hardcoded recommendations."*

---

## The 8-minute path

Steps 1–6 above, then:

| | Do | Say while it renders |
|---|---|---|
| 7 | Tap a chip in the answer (e.g. **Show those transactions**) | "Follow-ups keep the scope." — *this also clears the no-consecutive-offers rule for the next step* |
| 8 | Press `P`, switch **Holds Cashback Card** to OFF, close the drawer | ⏸ **PAUSE HERE — the governance moment.** |
| 9 | Run step 4 from the drawer: `Where did I spend the most this month?` | "Same customer, same data. She no longer holds the card, so the same evidence becomes a PRE-APPROVED offer at AED 128 — because she passes salary, credit policy and affordability." |
| 10 | Press `P`, switch **affordabilityPass** OFF, re-run the same question | "One flag. The offer is gone. Not softened — gone. Press `T` and the trace names the rule that stopped it." |
| 11 | Switch it back ON, close the drawer | |
| 12 | Type `كم صرفت على البقالة هذا الشهر؟` | ⏸ **PAUSE HERE — the Arabic moment.** "Same engine. The layout flips, the fonts change, the numerals stay Western Arabic, the currency reads درهم. This is not a translated screenshot — it is the same computation narrated in Arabic." |
| 13 | Type `Should I invest in gold?` | "It declines, says why, and offers the adjacent thing it *can* do. No product offer on a boundary turn." |
| 14 | Type `I never made this transaction` | "Complaint signal. It apologises, routes to disputes — and every offer is suppressed for the rest of the session. That rule is in the code, not in a prompt." |
| 15 | Type `Which card suits my spending?` | "All four cards, priced against the same six months. Solitaire wins the whole wallet by AED 61 — over a card with no fee at all. That closeness is the honest answer, and we show it rather than hiding it." |
| 16 | Type `What's the best card for dining?` | "Same engine, ranked on dining alone, and now the free Cashback Card beats both premium cards. The right card genuinely depends on the question." |
| 17 | Press `T` one last time | "Every turn in this demo has one of these. That is what makes it auditable." |

---

## The three moments to pause on

1. **The RECOVER offer (step 5).** The point is not the AED 74. The point is that we
   told a customer something true about a product she already pays for. That is the
   whole difference between a cross-sell and a nuisance.

2. **The eligibility toggle (step 10).** This is the most persuasive thing in the deck
   for a risk or compliance audience. The offer does not appear and get filtered — it is
   never constructed, because the rule fails. Let the silence sit for a beat.

3. **The Arabic turn (step 12).** For a UAE customer base this is not a nice-to-have.
   Let them see the RTL flip happen live rather than describing it.

4. **"AED 2,232 needs no new product" (savings step C).** If you only land one line all
   morning, land this one. It is the proof that the engine optimises for the customer
   first — and it is precisely why the customer will believe the other AED 2,024 that
   does need a new card.

---

## If something goes sideways

| Symptom | Fix |
|---|---|
| An offer you expected did not appear | An offer showed on the previous turn — the consecutive-turn rule. Ask one neutral question, then retry. Or hit **Reset demo**. |
| You want the same offer twice | **Reset demo** clears the session cap and any dismissals. |
| Animations feel slow for the room | **Skip animations** in the presenter drawer. |
| Chat is cluttered mid-demo | **Reset demo**. The conversation survives a browser reload so a stray refresh will not lose your place, but it expires after 30 minutes of inactivity — come back later and the chat opens clean on the greeting. |
| Keyboard shortcuts not responding | Click the grey background once to move focus off the composer, then press the key. |
| No keyboard at all | Triple-tap the NEO PLUS logo to open the presenter drawer. |

---

## Questions you will get, and the honest answer

**"Are these real Mashreq product terms?"**
No. The 4% rate and AED 200 cap are clearly-labelled placeholders in a single constant
(`PRODUCT_TERMS` in `src/engine/customer.ts`), each carrying a comment saying to replace
them with published terms before any external use. The *mechanism* is real; the rate is a
parameter.

**"Is this transaction data real?"**
No. It is 14 months of seeded synthetic UAE transactions, ~1,100 rows, generated
deterministically so every run of the demo is identical.

**"Where is the LLM?"**
Not in the number path, by design. In this prototype the intent parsing is a
deterministic matcher so the demo cannot fail offline. In production the model does
exactly two jobs: parse the utterance into a structured query, and phrase the answer from
a computed result object. It never sees an arithmetic problem. Show them
`narrator.ts` — and the unit test that fails the build if anyone puts arithmetic in it.

**"Could it recommend the wrong product?"**
Every offer is a rule with a named id, an explicit trigger and an eligibility gate, and
every turn records which rule fired or which rule suppressed it. Press `T`.

**"Are these the real card rates?"**
No — every rate, cap and fee in `src/engine/products.ts` is a clearly-marked placeholder,
and the Cashback Card's terms are read from the same constant the offer archetypes use so
the two can never disagree. Swap in published terms and every number in the savings plan
and the card comparison moves with them. Nothing is hardcoded into copy.

**"Why does it recommend a card with a AED 1,500 fee?"**
Because after subtracting that fee it is still worth AED 1,168 a year to this customer,
computed from her own transactions. If the fee exceeded the return, the card would be
dropped from the plan entirely — that rule is in `savings.ts` and it is tested.

**"Isn't the savings answer just a sales pitch?"**
It leads with the AED 2,232 the customer can capture using a card she already holds —
the part the bank earns nothing extra from. The paid recommendations come second, net of
their fees, and the "spend less" section is restricted to categories where she is above
her own norm. If eligibility fails, the new-card half vanishes and the answer is still
useful.
