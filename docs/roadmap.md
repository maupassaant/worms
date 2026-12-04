# Roadmap

Worms is usable today in demo mode and with a connected model. What follows is the order in which
the remaining work makes it a daily tool for an investment team. Each step ends with a measure.

## Next

1. **Measure with a real model.** Run the evaluations live (`npm run evals -- --live`) on a
   set of past deals whose outcome is known. Publish field accuracy, unverified citations and
   missed inconsistencies.
2. **Mailbox over OAuth.** IMAP polling exists; add OAuth for Gmail and Microsoft 365, and sender
   filtering.
3. **Meeting notes.** Plug the first meeting-notes provider into the existing connector contract,
   so a founder call joins its deal without manual entry.
4. **CRM sync.** Deals enter from the team's CRM; red flags and fund memory flow back. Worms does
   not replace the CRM.
5. **Production basics.** Single sign-on, object storage, a job queue, finer permissions (read
   only, per-tab access, time-limited sharing with a co-investor).

## Later

- Fund-level SFDR principal adverse impacts, weighted by ownership, with the periodic report export.
- Data collection from portfolio companies through a per-company link.
- Comparables and market maps built from public sources and the fund's own deal history.
- Board preparation: variance to plan, open points from the last board, questions to ask.

## Out of scope

- **A score that decides.** Worms ranks and documents; the investment committee decides.
- **Unsourced generation.** A sentence that cannot be tied to a passage does not belong in a memo.
- **Sourcing.** Other tools do it; Worms works between the deck and the committee.

## Technical debt

- OCR for scanned PDFs.
- Semantic embeddings by default once a provider is chosen.
- Automatic model fallback on refusal, tested with a live key.
- Load tests on a data room of several hundred documents.
