# Five-minute demo

The thread: **an attractive deck, a data room that contradicts it, a document that settles the
case.** Worms saw it before the investment committee, with sources.

All companies, people and figures in the demo are fictional.

## Before you start

```bash
npm run reset
```

```bash
npm run dev
```

Open http://localhost:3000 and sign in as **Associate**. Check that My priorities shows the
follow-up on Rubblr. Use a 1440 px wide window and the light theme.

The interface opens in English (set in `config/fund.json`); the account menu switches it to
French. Quoted passages, documents and emails stay in their original language.

The whole path is rehearsed automatically (server running, fresh database):

```bash
npm run smoke
```

No installation? The static tour at https://worms-demo.netlify.app runs the same sample data in
the browser.

## The script

### 0:00 — The problem (20 s)

> "A team reads the deck, opens the data room, redoes the maths, writes a memo, and forgets what
> it decided last year. Worms does it in one flow, every figure points to its source, and the
> fund's memory remembers."

Landing screen: **Today**. **My priorities**: the follow-up on Rubblr, passed in October as
"too early", to revisit at €50k monthly revenue. Go to **Dealflow**: deals by stage. Hover a
received deck: **Pass** (a reason, it goes to the pass list) or **Continue** (first call). Drag a
card from one column to another. The worm under each card shows the time spent at each stage.

### 0:20 — Preview: the deck says one thing, the data room another (60 s)

Open **Oriel Carbon**. At the top, **Already seen by the fund**: Yanis Morel, CTO, had pitched
Gridsight, passed in 2024. Under the header, **Opinions on the decision**: three opinions from the
team, the latest in full. Below, the summary of the documents, the figures, then **Open the deck**
and one-word questions (**Team**, **Customers**, **Competitors**, **Rounds**).

- The figures: ARR of €11.6M and, underneath, the €18.2M shown in the deck.
- Hover the figure: the source mark appears. Hover it in turn and open **KPI · p. 1**: the drawer
  opens on the exact row of the spreadsheet, highlighted, with its verified status.

> "The deck adds ARR to the volume of credits resold. Don't take my word for it: here is the row.
> And the screen stays light: the source is there when you ask for it."

- Open **Red flags**, then the first one: the detail, the three passages, **Explore this point**.
- Open **What each document says**: for ARR, the deck next to the KPI export.

### 1:20 — Cross-check and questions (60 s)

**Cross-check** tab: four contradicted claims, including "100% certified credits" and "2.4 Mt CO2e
avoided". Open an external source.

> "In the demo the external sources are fictional and labelled as such. With a model connected,
> this is web search."

**Questions** tab: the ten questions from the analysis, with their reason and priority.

- Drag a question to the top. Tick two, **Write a message**: a single email to the founder.
- Under a question, a passage from a received document, with its page. **Answers the question**:
  it moves to archived, with its source.

> "Every document that arrives is read against the open questions. Worms proposes the passage;
> you decide whether it answers."

### 2:20 — Query the documents (40 s)

**Questions** tab → **Query the documents**.

- Ask "How many months of cash does the company have?": ten months, two sources.
- Ask "What is Oriel's customer acquisition cost (CAC)?": "The information is not in the data
  room", with the document to request.

> "A tool that invents an answer is dangerous. This one says when it does not know."

### 3:00 — Memo and evidence check (50 s)

**Memo** tab.

- At the top: the traceability counter, then the **evidence check**: for each section, what is
  verified in a document, only stated in the deck, estimated by the team, or missing.
- The memo opens with the **risks**.
- **Approve for export**, then download the **DOCX**.

> "Nothing leaves Worms without a person's approval. If the memo changes, it must be approved
> again."

### 3:50 — A document arrives by email (40 s)

**Inbox** (7 emails to handle). On the left, each email shows its type: new deck, document for a
deal, report, passed company coming back, introduction. Open Léna Boyer (Rubblr): Worms recalls
the "too early" pass and the condition to revisit, €50k monthly revenue; she announces €64k. Open
Julien Marchal: an introduction without a deck; **Request the deck** opens a prepared reply. Then
"Oriel Carbon: independent credit review", with its PDF: Worms has recognised the document. **Move
to Oriel Carbon**: the steps run, then the Versions tab opens.

- "The analysis changes because an independent review finds that 38% of the credits sold in 2025
  come from projects whose certification is suspended."
- Show the diff: new red flags, changed fields.
- **Documents** tab: the review is filed and marked **Third party** (sent by a co-investor).

> "Decks and documents arrive by email. Worms polls the mailbox and brings them into the loop:
> nobody downloads and re-uploads a file."

### 4:30 — Opinions, portfolio, memory and agents (40 s)

Open **Opinions on the decision** and write yours in one sentence. No vote: everyone says what
they think, the decision stays with the team.

**Memory**: the companies the fund knows, their last decision and their follow-up (Rubblr today,
Tidalis overdue). **Filters** → reason "Too early": two companies; **Export** to Excel or CSV,
after approval. On Rubblr, the **History**: first contact, move to phase 1, pass and reason,
follow-up, the email received this morning. Open **Constellation**: Yanis Morel links Oriel to
Gridsight.

**Portfolio** → Oriel: a PDF report waits for its mapping to be validated. **Confirm and import**.
The next quarter is imported on its own; curves and alerts update (cash 16% below budget).

**Worm Agents**: what comes next, agents built into Worms for analyses and recurring tasks.

> "The fund no longer forgets a company it passed on, nor the condition to revisit it."

### 5:00 — Close

> "What you have just seen runs without a model, on sample data. The analyses are prompts and
> schemas written for a venture fund: connecting a model is one environment variable."

## If a question comes up

| Question | Where to show it |
|---|---|
| "How do you know the quote is right?" | Source drawer: the page text as indexed, the passage highlighted, its verified status |
| "Who approved what?" | Settings → Activity log |
| "What if our thesis changes?" | Fund › Thesis: stages, round sizes, sectors, written answers |
| "What does someone outside the team see?" | Sign in as Guest: no deals |
| "Can we change the model's instructions?" | The versioned files in `prompts/` |
| "Can it use our colours and logo?" | `config/fund.json`, see [configuration](configuration.md) |
| "What about our call notes?" | Documents tab → meeting note; Connectors → Meetings (to be connected) |
| "Does it plug into our mailbox?" | Settings → Connectors → Fund mailbox; `WORMS_IMAP_*` variables; Gmail and Outlook OAuth to come |

## If something breaks

- Blank page or inconsistent data: `npm run reset`, then restart.
- The inbox is empty: the email has already been brought into the loop (see the Versions tab).
  `npm run reset` starts again from scratch.
- No network: nothing to do, demo mode does not need it.
