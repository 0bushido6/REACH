---
type: schema
title: Wiki Schema
version: "1.14"
status: draft
created: 2026-10-18
updated: 2026-12-01
---

# Wiki Schema (v1.14)

**This is the full version.** The short version, `00-meta/schema-core.md`, is read every session; the sections here are printed by job (`python site/tools/context.py rules <job>`). Where they differ, this version wins. (Section 18 explains the split.)

This is the rulebook for the intelligence LLM Wiki. Any person or AI agent working in this vault follows it. It is written in plain language on purpose, so it works with any tool.

## 1. Purpose

This vault is **REACH** (Repository of Evidence, Analysis, Concepts and Human judgment), Brian Doty's personal intelligence wiki: interlinked markdown pages drafted by an AI from Brian's sources and verified by Brian. It follows the LLM Wiki pattern (raw sources → wiki pages → schema), with one added rule: **nothing becomes part of the wiki until Brian has reviewed and approved it.**

The name stands for its four parts: **Evidence** is the rated sources, **Analysis** is the structured techniques and frameworks, **Concepts** are the wiki pages, and **Human judgment** is Brian's verification and perspectives. Use the name and its full form in any published or HTML version of the wiki.

Objectives, in priority order:

1. **A productivity tool for life:** a trusted reference for intelligence work, during and after school.
2. **A showcase of Brian's work:** a portfolio of disciplined, sourced, AI-assisted analysis.
3. **A record of Brian's developing perspective:** how his judgments and worldview grow over time.

Every change follows the loop **think → calculate → verify**: Brian frames the task (think), the AI drafts (calculate), Brian approves, revises or rejects (verify).

## 2. Folder map

| Folder | What goes there | Who writes it |
| --- | --- | --- |
| `00-meta/` | Schema, ontology, index, log, export protocol | AI drafts; Brian approves |
| `00-meta/templates/` | One template per page type | AI drafts; Brian approves |
| `00-meta/bases/` | Obsidian Bases views | AI drafts; Brian approves |
| `00-meta/evaluation/` | Gold questions and scores | Brian sets questions; AI drafts; Brian verifies |
| `01-sources/` | Immutable original files, by course (`sail/`, `int423/`, `ira/`), `my-work/` (Brian's own coursework and prompts, section 17), `external/`, and Brian's worldview framework (`worldview/`) | Brian only. The AI reads but never edits, moves or deletes. One exception: the AI renames a new file to the source filename format (section 5). |
| `02-wiki/` | The wiki pages, in subfolders by page type | AI drafts; Brian verifies |
| `03-perspectives/` | Brian's reflections and judgments | Brian only (the AI may suggest prompts) |
| `04-outputs/` | Filed answers and products | AI drafts; Brian verifies |
| `05-prompts/` | Reusable prompts | Brian (AI may draft) |
| `06-workflows/` | Step-by-step processes | AI drafts; Brian verifies |
| `07-guides/` | How-to pages | AI drafts; Brian verifies |
| `08-archive/` | Rejected drafts | AI moves them; nothing is deleted |
| `99-attachments/` | Images and other attachments | Either |
| `site/` | The REACH site: its local server, page code, styles, fonts and libraries, the logo and intro files (`site/assets/logo/`), and the scripts that check and build the wiki (`site/tools/`), so they survive a session. `REACH.bat` at the vault root starts it. | AI drafts; Brian approves |

**The REACH site** shows the wiki in a browser. It runs only on Brian's laptop, needs no internet, and reads the vault. **One exception to offline:** the YouTube tool contacts YouTube after Brian opens a video and presses a button (the first speech-to-text run also downloads its model). It uses no AI service. It saves to `~/REACH-outbox/youtube/`, where Brian reviews it.

**The AI asks before opening REACH or Obsidian** (Brian, 2026-11-25): before starting the REACH program or site, including hidden test runs in a headless browser, and before opening Obsidian in any form, it says what will open and why and waits for his yes. One yes covers only that task. Otherwise it checks code without running it, and tests the plugin against a stand-in that does not start REACH. **One exception to reading only:** when Brian clicks Verify or Return to draft on one page, the site changes that page's `status`, `verified_on` and `last_verified`, and the status word at the end of that page's row in `00-meta/index/`, so the index never lags behind his verifications (Brian, 2026-12-01). Verifying takes his three checks (section 11), one page per click; there is no verify-all. The REACH plugin for Obsidian (`.obsidian/plugins/reach/`) does the same. Both record each change in `~/REACH-outbox/verifications.csv`. The AI never uses either to change a status. Every other change is still made in the vault files through the loop in section 12. What the site makes (briefs, workbench products, analytic briefs) it saves to an **outbox** outside the vault, `~/REACH-outbox/`; the AI files what Brian keeps into `04-outputs/` as drafts. It reads the vault each time it loads, so it always shows the wiki as it is. It shows every page with its status badge, opens each cited source at the cited page with the cited text highlighted, and draws each page's typed relationships as a small graph. It depends on the conventions in this schema (frontmatter properties, `[[wikilinks]]`, the footnote format in section 8, the callouts in section 10), so keep them exact.

**Diagrams.** A page that describes a model, cycle, process or chart can have a diagram, drawn in the REACH colors from what the page itself says (it adds no claim the page does not make). It is an SVG file in `99-attachments/diagrams/` named exactly like the page (`F3EA.svg` for `F3EA.md`). The site shows it on that page, so adding one does not change the page or its status. Brian reviews each diagram with its page.

Pages are organized by concept and page type, not by course. A shared idea (for example, a structured analytic technique taught in two courses) gets one page, and the `courses` property lists every course it belongs to.

## 3. Page types and properties

Every page begins with YAML frontmatter.

### 3.1 Shared properties (all wiki pages)

| Property | Meaning |
| --- | --- |
| `type` | The page type (see 3.2) |
| `title` | Human-readable title, matching the filename |
| `aliases` | Abbreviations and alternate names (list) |
| `status` | `draft`, `verified`, `disputed` or `archived` (see section 4) |
| `courses` | List of `SAIL`, `INT423`, `IRA`, or empty |
| `sources` | List of links to source notes this page draws on |
| `created` | Date created (YYYY-MM-DD) |
| `updated` | Date last changed (YYYY-MM-DD) |
| `verified_on` | Left blank by the AI; Brian fills it when he verifies |
| `last_verified` | Only on a page that was verified and is now `draft`: the date it was last verified. Removed when Brian verifies it again |

Every wiki page also carries the ten relationship properties from `00-meta/ontology.md`, each as a list of links (an empty list is allowed): `is_a`, `part_of`, `example_of`, `supports`, `contradicts`, `uses`, `precedes`, `defined_in`, `contrasts_with`, `applies_to`.

### 3.2 Type-specific properties

| Type | Folder | Extra properties |
| --- | --- | --- |
| `source-note` | `02-wiki/source-notes/` | `source_type` (slides, lecture notes, article, directive, book, transcript…), `author`, `originator`, `date_published`, `date_accessed`, `course`, `original_file` (path inside `01-sources/`), `video_url` (videos only: the link to the video), `page_offset` (optional: the number to add to a printed page to get the PDF page, e.g. `24` when printed p. 1 is PDF page 25; leave it blank when they match or the source has no printed pages), `reliability` (A–F), `credibility` (1–6), `rating_rationale`, `bias_check` (the date the source's bias check was written; blank until then; section 9) |
| `concept` | `02-wiki/concepts/` | none |
| `term` | `02-wiki/terms/` | `defined_in` (source note). When courses define a term differently, each definition gets its own section in the body. |
| `framework` | `02-wiki/frameworks/` | `category` |
| `technique` | `02-wiki/techniques/` | `category` (e.g., diagnostic, contrarian, imaginative), `hub` (link to the SAT hub page) |
| `entity` | `02-wiki/entities/` | `entity_type` (person, organization, case) |
| `course-hub` | `02-wiki/courses/` | `course_code`, `semester` (e.g., Fall 2026) |
| `perspective` | `03-perspectives/` | `about` (links), `confidence` (high, medium, low), `written_by: Brian` |
| `output` | `04-outputs/` | `question`, `asked_on`, `output_format`, `confidence` (high, medium, low: the overall confidence in the output's main judgment) |
| `prompt`, `workflow`, `guide` | `05-prompts/`, `06-workflows/`, `07-guides/` | `use_case` |
| `worldview` | `02-wiki/worldviews/` | none. Only [[Biblical Christian Worldview]] and the pages that set out Brian's framework state positions as Brian's; other worldview pages are for information (see section 15) |
| `religion` | `02-wiki/religions/` | none. For information; never Brian's positions (see section 15) |

**Hub pages.** A hub is a page of its normal type (for example, the SAT hub is a `technique`) with `category: hub`. It defines a family of pages and lists them. Each member page points to it through its `hub` property. Course hubs are the exception: they have their own type, `course-hub`.

**Semester format.** Write `semester` as the season and year, e.g., `Fall 2026`.

### 3.3 Meta files

The files in `00-meta/` run the wiki; they are not wiki content. They use only `type`, `title`, `status`, `created` and `updated`, and do not carry the relationship properties. **Templates are the exception:** each template in `00-meta/templates/` carries the `type` and full frontmatter of the page type it creates, so a page made from it is correct from the start.

| Type | File |
| --- | --- |
| `schema` | `00-meta/schema.md`, the full version, and `00-meta/schema-core.md`, the short version (both have `version`) |
| `ontology` | `00-meta/ontology.md` (also has `version`) |
| `index` | `00-meta/index.md` (counts and links) and `00-meta/index/index-*.md` (one per kind of page) |
| `log` | `00-meta/log.md` (the newest entries) and `00-meta/log/log-*.md` (older entries, unchanged) |
| `protocol` | `00-meta/export-protocol.md` |
| `handoff` | `00-meta/session-handoff.md` (one page for resuming in a new session; replaced, not added to) and its archives in `00-meta/log/` |
| `evaluation` | files in `00-meta/evaluation/` (gold questions and their scores) |
| `design` | design records in `00-meta/` named `design-YYYY-MM-DD.md` (what was planned for the site or the wiki, and why, kept for history) |

Note: on `term` pages, `defined_in` is both a type-specific property and one of the ten relationships. It is one property, not two.

## 4. Statuses

| Status | Meaning | Who sets it |
| --- | --- | --- |
| `draft` | Written or changed by the AI and not yet verified | The AI (every page it writes or edits) |
| `verified` | Brian has checked it against the review checklist (section 11) | **Brian only** |
| `disputed` | The page has an unresolved contradiction between sources or pages | The AI may propose it; Brian confirms |
| `archived` | A rejected draft, kept in `08-archive/` | The AI, when Brian rejects a draft |

If the AI changes a verified page, the page goes back to `draft` until Brian re-verifies it, except for a minor edit. Its `verified_on` date moves to `last_verified`.

**Minor edits keep `verified`.** Only these count: adding or rewording a source note's Worldview lens line; changing a rating shown in a footnote to match its source note after Brian has approved the new rating; repairing a link, alias or footnote number without changing what it points to; and formatting that changes no words. Adding a Worldview lens section, or changing any claim, citation, relationship or judgment, is not minor. The AI logs each minor edit by page, leaves `verified_on` as it is, and updates `updated`. If in doubt, the edit is not minor. (This applies from v1.7; pages already returned to draft stay draft until Brian re-verifies them.)

**Warning before mass resets.** When a fix would return more than five verified pages to `draft`, the AI says how many, and which, before asking for approval.

**Factual discrepancies are not disputes.** When sources differ on a detail (a date, a document number, a count), the page records both versions, each with its citation, and the source notes mention it in their source summary statements. No `contradicts` is added. `contradicts` and `disputed` are reserved for conflicts that bear on what the wiki claims and that Brian must resolve.

**`disputed` warns readers that a page contains a contradiction no one has resolved yet.** Neither readers nor the AI answering a query should rely on the contested claim until it is resolved. (Courses that define a term differently are not a dispute; each definition just gets its own section.) To resolve a dispute:

1. The AI adds the `contradicts` relationship between the conflicting pages, logs the conflict, and proposes `disputed`.
2. Brian confirms or declines.
3. Brian decides the resolution: favor the better-rated source, record both views with their citations, or write a perspective on it.
4. The AI applies the change and logs it. The page returns to `draft`, and Brian re-verifies it.

## 5. Naming

- Filenames are in Title Case and human-readable, with no special characters except hyphens. Example: `Analysis of Competing Hypotheses.md`. This includes prompts, workflows, guides and outputs (e.g., `Phase 1 Build Prompt.md`).
- **Exception:** meta files in `00-meta/` are lowercase with hyphens (`schema.md`, `session-handoff.md`), because they run the wiki rather than hold its content. Templates are named `Template - <Type>.md`.
- Source notes are named `Source - <Short Title>`, e.g., `Source - SAIL Module 4 Slides`.
- **Source files** in `01-sources/` are named `<Author Name> - <Name of source or file>`, e.g., `Richards Heuer - Psychology of Intelligence Analysis (1999).pdf`.
  - The author is the person or organization responsible. Keep common acronyms (ODNI, CIA, DoW). Use "Author Redacted" or "Author Unknown" when there is none.
  - Add the year in parentheses when known. Drop course reading-order numbers (such as `3.1`). Avoid apostrophes and characters other than letters, numbers, spaces, hyphens, periods, commas and parentheses.
  - When Brian adds a file that does not follow the format, the AI renames it with `git mv` (or a plain move if the file is untracked), updates every link and `original_file` that points to it, and logs the rename. This is the only change the AI may make in `01-sources/`.
  - Exact duplicates are removed (Git history keeps a copy), and the removal is logged.
- Abbreviations and alternate names go in `aliases` (e.g., `ACH`), so every link resolves to one page. Never create a second page for an alias.
- Never rename a verified page without asking Brian.

## 6. One idea per page

- Each page covers one idea. If a page starts covering two, propose splitting it.
- **Terms** are short: a 1–3 sentence definition plus links. When sources define a term differently, add a **Definitions by source** section with one subsection per source. Cited material that does not fit the short definition (measures, examples, uses, limits, history) goes in a **More on this term** section at the bottom of the page, after the other content sections and before Related, so larger topics keep what they need without lengthening the definition. Its bullets or subsections follow the usual citation rules.
- **Sub-terms.** A narrower term named on a term page (for example, a single centrality measure) gets its own term page only when a source defines it; otherwise it stays an alias or a line in More on this term.
- **Concepts** are explained in plain words, with examples.
- **Frameworks and techniques** use a fixed outline: Purpose, Steps, Inputs, Outputs, When to use, Limits, Example. They may add extra sections where a source needs them (e.g., "Moore's version", "Where it fits", "Background"); the fixed sections stay.
- **Entities** state who or what the entity is, why it matters to the wiki, and its connections.
- **Source notes** cover one file in `01-sources/` each (class notes, slides, transcribed handwritten notes, articles, directives) and use a fixed outline:
  - **Summary:** 2–4 sentences on what the source is and covers.
  - **Key points:** bullets, each with its locator (slide, page or section).
  - **Original:** a link to the original file, to the exact page where possible, e.g. `[[SAIL Module 4 Slides.pdf#page=12]]`. It also states **how much has been read** (e.g., "read in full" or "read: pp. 1–11, 45–47") and, if PDF and printed pages differ, the **page offset** (e.g., "printed page = PDF page − 24").
  - **Bias check:** the source's slant, then the reading biases to watch, by [[Bias Check]] (section 9).
  - **Source summary statement:** strengths, weaknesses, what it corroborates or conflicts with (see section 8), and a **Worldview lens** line (see section 15).

## 7. Linking

- Use `[[wikilinks]]`, by page title or alias.
- **Typed relationships** go in the relationship properties (see `00-meta/ontology.md`).
- **Plain links in the body** mean loose association only.
- Brian checks every proposed link and relationship during verification.

## 8. Citations (ICD 206 style)

- Every factual claim on a wiki page carries a numbered Obsidian footnote, like `[^1]`.
- Each footnote gives the source note link, a precise locator (page, slide or section) and the source's rating. Example:
  `[^1]: [[Source - SAIL Module 4 Slides]], slide 12 (B2).`
- **Locators** point to the printed page where the source has one, plus a paragraph, figure or table number when it helps (`p. 72, para. B-48`). If the source has no printed pages (an e-book or web copy), use chapter and section with the nearest printed page (`section 1.2, from p. 4`) or the PDF page, and say which. Before a page is presented for review, the AI checks each new locator against the original file.
- **Videos** are cited by time: `at 12:34` (hours as `1:02:34`). The source note's `video_url` lets the site open the video there. Quote only lines Brian has marked as checked against the video, or say the line is unchecked.
- Footnotes link to the **source note**, a page in `02-wiki/source-notes/` that any reader can open. The source note summarizes the source, gives its rating, and links to the original file in `01-sources/`. Footnotes never link to raw files directly.
- Every source note must make sense on its own, because a reader reaches it straight from a footnote. (Planned for the HTML version of the wiki: clicking a footnote opens the cited source note in a side panel.)
- **Plain-words summaries.** A short summary in plain words (for example, the opening of a concept page) may go without its own footnote, but only if every claim in it is stated and cited elsewhere on the same page. It adds nothing new. Lint reports summaries that add uncited claims.
- A claim without a source does not go on the page. When a needed source is missing, the AI tells Brian exactly what is missing (the topic, and what kind of source would cover it) so he can add it.
- Each source note ends with a short **source summary statement**: its strengths, its weaknesses, what it corroborates or conflicts with, and a Worldview lens line (section 15).

## 9. Source ratings (Admiralty system)

Every source note has a reliability letter and a credibility number, written together (e.g., `B2`).

| Reliability (the source) | Credibility (the information) |
| --- | --- |
| A: Completely reliable | 1: Confirmed by other sources |
| B: Usually reliable | 2: Probably true |
| C: Fairly reliable | 3: Possibly true |
| D: Not usually reliable | 4: Doubtful |
| E: Unreliable | 5: Improbable |
| F: Reliability cannot be judged | 6: Truth cannot be judged |

The AI proposes a rating with a one-line `rating_rationale`. Brian confirms or changes it.

**How the AI rates a source.** The AI follows [[Source Credibility Framework]]: it identifies the source, grades the reliability of the source and the credibility of its information separately from the factors the framework lists, names the deciding factors in `rating_rationale`, and covers the source's strengths, weaknesses and corroboration in the source summary statement. Ratings are reviewed when a new source confirms or conflicts with an older one. Ratings set before the framework are re-checked against it during lint.

**Bias check (Brian, 2026-12-01).** Every source note has a **Bias check** section, written by the AI with the source note and its rating, following [[Bias Check]]: Part A, the source's slant (motivation and possible bias, manipulability, motive to mislead); Part B, the biases that could act on how we read it (the ten INT 423 biases, mirror imaging, and the worldview question). The AI sets `bias_check` to the date it wrote the section; REACH shows that as the source's bias checkmark. Brian confirms the section when he verifies the source note. The check informs the reliability grade; it does not set it. Source notes written before this rule get theirs in batches.

**Ratings and the worldview.** Ratings rest on the evidence, by the factors in the framework. Brian's worldview does not raise or lower a grade; where a source conflicts with it, the conflict is stated in the source note's Worldview lens line (section 15). A separate worldview-based source filter is a logged idea (log, 2026-11-19), not yet in use.

## 10. Analytic language (ICD 203)

- **For now, the wiki's own judgments state a confidence level only** (high, medium or low; Brian prefers "medium," and "moderate" in sources means the same level), describing the strength of the evidence and reasoning behind them. They do not use likelihood terms (decided by Brian, 2026-11-01).
- The likelihood terms (almost no chance, very unlikely, unlikely, roughly even chance, likely, very likely, almost certain, as in ICD 203) are kept for reference and for reporting what sources say. **Never put a confidence level and a likelihood term in the same sentence.**
- **Optional likelihood note:** the user may add a likelihood term to a judgment as a separate note, in its own sentence. This is optional, not the main practice; the AI does not add one unless asked.
- Pages still report sources faithfully, including sources that combine confidence and likelihood in one sentence.
- Keep three things clearly separate: **source information** (what a source says, cited), **assumptions** (what is taken as given, labeled), and **judgments** (conclusions drawn, labeled and worded with the terms above).
- Brian's own perspectives are always labeled as his judgment.
- Plain cited text is source information. Assumptions and judgments go in labeled Obsidian callouts, so the difference is visible on every page:

  ```
  > [!assumption]
  > The adversary's doctrine has not changed since 2024.

  > [!judgment]
  > We assess with medium confidence that the group is expanding recruitment online.
  ```

  Brian's judgments use `> [!judgment] Brian's judgment`. The AI uses that label only for a judgment Brian has stated himself. Approving a page does not turn the AI's judgment into Brian's. A judgment the AI proposes goes in `> [!assumption] AI-proposed judgment (not Brian's)`.

## 11. Review protocol

- **Current mode: item by item.** The AI presents one drafted page at a time and waits for Brian's decision: approve, revise or reject.
- **Several decisions in one message:** when related decisions belong together (e.g., a source note and a small change to an existing page), the AI may present them as clearly labeled items (A, B, C…), each with its own approve, revise or reject. Brian may decide each one separately.
- Switching to batch review happens only when Brian explicitly says so, and the switch is logged.
- **Approve** means the page stays `draft` until Brian checks it in Obsidian and sets `verified` himself. **Revise** means the AI applies the changes, shows them, and waits again. **Reject** means the page is archived (section 13).
- **Brian's verification checklist** for every page:
  a. The claims match the source at the cited locator.
  b. Every link and relationship is correct.
  c. The content is accurate, complete for its scope, and in plain language.
  d. For a source note: its bias check is fair and complete (section 9).
- **Sampled verification (low-risk pages only).** Brian may verify a batch by checking a sample. He names the batch and sets the sample size, and the AI picks the pages at random. If any sampled page fails the checklist, the whole batch is checked page by page. Low-risk pages are term definitions and pages whose only change is mechanical. Pages with judgments, ratings, worldview content or `contradicts` are never sampled. The log records the batch, the sample and the result. Only Brian sets `verified`.

## 12. Operations

Every operation follows think → calculate → verify and is logged in `00-meta/log.md`.

### Ingest (add a source)

1. **Think:** Brian adds a file to `01-sources/` and says what matters most in it.
2. The AI reads the whole source (in page ranges if it is long) and reports how much it read.
3. The AI proposes a plan: the source note, the pages it would create or update, and the typed relationships. Brian approves or trims it.
4. **Calculate:** the AI drafts the source note first (with a proposed rating and its bias check, section 9), then each page, one at a time, all as `draft`.
5. **Verify:** Brian approves, revises or rejects each page.
6. The AI updates `00-meta/index.md` and the course hub, logs the ingest, and asks before committing.

### Query (answer a question)

1. **Think:** Brian asks a question.
2. **Calculate:** the AI searches first (`context.py find`), opens the index files it needs, then reads the relevant pages. It answers **only from wiki pages** (closed world), cites them, and says clearly what the wiki does not contain.
3. Anything taken from `03-perspectives/` is labeled as Brian's judgment.
4. **Verify:** if Brian wants the answer kept, it is filed in `04-outputs/` as a `draft` output page.

### Lint (health check, monthly)

1. **Think:** Brian asks for a health check (about once a month).
2. **Calculate:** the AI checks for broken links, missing or invalid properties, claims without citations, orphan pages, duplicate pages or aliases, unresolved contradictions, stale drafts (pages still `draft` whose `updated` date is more than 30 days old, meaning Brian has not reviewed them yet), index entries out of sync with the files, alias collisions (one alias on two pages), duplicate or unused footnotes, footnotes missing a rating, slides-only pages still waiting for an original source (tracked in `07-guides/Sources to Find.md`), source ratings not yet checked against [[Source Credibility Framework]], source notes without a Worldview lens line (the AI drafts the missing lines with the lint, for Brian's review), and source notes without a bias check (the AI drafts the next batch, for Brian's review). It reports its findings and proposes fixes; it does not apply them yet.
3. **Verify:** Brian approves fixes item by item. The approved fixes are applied and logged.

### Gold questions (scoring)

Gold questions are scored by Brian or by a second model, not only by the model that answered them. Each score names its scorer. A score given only by the answering model is marked provisional.

## 13. Archive rules

- Rejected drafts are never deleted. They move to `08-archive/` with `status: archived` and a `rejected_reason` property giving Brian's reason.
- An archived draft can be revived later. It returns to its proper folder as `draft`, and the revival is logged.

## 14. Exclusions and privacy

- **No internship material**, ever: no files, notes, names or details from Brian's internship.
- **Brian's own work only:** Brian's completed coursework and the prompts he develops may go in `01-sources/my-work/` (section 17). Grades, instructor feedback and other students' work stay out.
- **Local first:** the wiki lives and runs on Brian's computer. A private GitHub repository holds a backup copy only. Nothing is published or hosted. The AI pushes to the backup only when Brian asks.
- **Video transcripts never go to GitHub.** They are personal study copies. They go in `01-sources/youtube/`, named `<Channel> - <Title>.transcript.md`; `.gitignore` keeps that folder and every `.transcript.md`, `.vtt` and `.srt` file out of Git. Pages quote short passages only; no page reproduces a transcript.
- **Closed world:** wiki content comes only from sources in the vault. The AI adds no outside knowledge; if something is missing, it asks Brian to add a source.

## 15. Worldview

- Brian's worldview is the **Biblical Christian Worldview Framework**, kept in `01-sources/worldview/` in a full and a condensed version. The condensed version is the working lens; the full version is the reference for detail.
- The AI operates under this framework as the lens for framing questions, analysis, perspectives and judgments, following its operating instructions (full version, Part 0).
- The framework does not change what a source says. Source information is still reported faithfully and cited (sections 8 and 10); in the framework's own words, "We construct assessments, but we do not construct reality."
- Judgments and assumptions that rest on the worldview are labeled `> [!assumption] AI-proposed judgment (not Brian's)`, or `> [!judgment] Brian's judgment` if Brian stated them (section 10), naming the worldview commitment they rest on.
- **Worldview lens on sources.** Every source note's source summary statement ends with a **Worldview lens** line: what the source assumes about God, reality, truth, purpose and humanity; where it agrees or conflicts with the framework; and any conflict with Scripture, stated openly. It is Brian's lens applied by the AI and says so. It never changes how the source is summarized or rated (section 9).
- **Worldview lens on pages.** Frameworks, techniques, perspectives, outputs, and pages about persons, ethics, purpose or truth claims end with a **Worldview lens** section before Related, citing the worldview source notes; any judgment in it follows section 10. Other pages (most terms, plain concepts and entities) leave it out unless the worldview bears on them.
- **Brian's worldview is one page:** [[Biblical Christian Worldview]], with the pages that explain parts of his framework (such as [[Imago Dei]]). They cite its source notes. Changes to his positions are made only by Brian; the AI proposes, Brian decides.
- **Other worldviews and religions are for information.** Their pages report what each view holds, fairly and from its own sources, and never state its positions as Brian's. Each ends with a Worldview lens section from Brian's framework, the only lens the wiki uses.

## 16. Source text cache

- To avoid re-extracting the same PDFs each session, the AI may keep plain-text copies of sources in `.extracts/` at the vault root, one file per source, with page breaks kept so locators can be checked.
- `.extracts/` is ignored by Git and hidden from Obsidian. It is a working aid only: never cite it, and always check a locator against the original file.

## 17. Brian's own work

A place for the work Brian produces himself, so the wiki can connect and build on it (the SAIL Portfolio Description asks for completed course work ingested as sources).

- **Where it goes:** `01-sources/my-work/`, in two subfolders:
  - `coursework/`: Brian's completed course work (papers, analyses, assessments, homework products, notes), one file per item.
  - `prompts/`: prompts Brian has developed, kept as he wrote them (a single file may hold a whole prompt library).
- **Who adds it:** Brian only. The AI reads it and, as with all sources, may only rename new files to the source filename format (section 5), here `Brian Doty - <Title> (<year>)`.
- **What stays out:** grades, instructor comments and feedback, other students' work and internship material (section 14).
- **Source notes:** each item gets a source note like any other source. Brian's own work is rated as a record of his work and reasoning, not as an outside authority; claims that rest on it alone are labeled as his.
- **Prompts as pages:** each prompt Brian wants in the wiki gets its own `prompt` page in `05-prompts/`, citing the source note, with its `use_case`, what it is for, why it works, the model it was verified against, and its planned refinements.
- **Coursework in pages:** wiki pages may cite Brian's coursework the way they cite any source. Brian's own conclusions drawn from it belong in `03-perspectives/` or in labeled `Brian's judgment` callouts (section 10).

## 18. Change control

- The schema has a version number (in the frontmatter and the title) and a changelog below.
- The AI proposes schema changes; Brian approves them; each change is logged in `00-meta/log.md` with operation `schema`.
- Git commits happen only after Brian says yes, with short, descriptive messages.
- **Two versions (option A2, Brian, 2026-11-25; on trial, to be reviewed with him).** The full schema keeps every rule. The short version holds what every task needs and a table of jobs. A rule change is made here first, then in the short version if it belongs there; both carry the same version number.
- **Size limits.** `site/tools/context.py` keeps the files an AI always reads small: `budget` checks the limits (short schema 13,000 characters, log 24,000, handoff 6,000, index 5,000, log entry 1,600), `rotate` moves older log entries to `00-meta/log/` unchanged, and `index` rebuilds the index. The AI runs all three before asking to commit, and the lint includes `budget`.
- **Read every time.** Claude Code runs `context.py start --brief` at the start of every session, resume and compaction (`.claude/settings.json`). Other AI tools are sent to it by `AGENTS.md`, `GEMINI.md` and `.github/copilot-instructions.md`. Every AI commit message carries `Schema-Read: <code>`, which `start` prints and which changes whenever the short schema changes; `.githooks/commit-msg` refuses an AI commit without the current code or over a size limit. An AI also ends its commits with its own attribution line. Brian's own commits are only advised. Video transcripts are refused in any commit. On a new computer: `git config core.hooksPath .githooks`. The code shows that the rules were printed, not that they were followed; Brian's review remains the check.

### Changelog

| Version | Date | Change |
| --- | --- | --- |
| 0.1 | 2026-10-18 | First draft (Phase 1). |
| 0.1 | 2026-10-23 | Wiki named REACH (section 1). |
| 0.1 | 2026-10-31 | Source filename format and the AI's rename exception (sections 2 and 5). |
| 0.1 | 2026-11-02 | Confidence-only judgments with an optional likelihood note (section 10); worldview folder, page type and section 15. |
| 0.1 | 2026-11-02 | Confidence levels are high, medium, low ("medium" preferred; equals "moderate") (sections 3.2 and 10). |
| 1.0 | 2026-11-07 | Phase 1 Report proposals approved by Brian: templates carry their page type (3.3); hub pages and semester format (3.2); Title Case for prompts and other non-meta files, lowercase meta files (5); Definitions by source, extra framework sections, and reading coverage and page offset in source notes (6); locator rule (8); factual discrepancies versus disputes (4); labeled multi-decision review messages (11); new lint checks (12); source text cache (16). A `topics` property was considered and declined. |
| 1.0.1 | 2026-11-07 | Added the `evaluation` meta type for `00-meta/evaluation/` (3.3). |
| 1.0.2 | 2026-11-10 | Plain-words summaries may go without a footnote when every claim in them is cited elsewhere on the page (8). From the first Phase 2 lint; approved by Brian. |
| 1.1 | 2026-11-11 | New section 17, Brian's own work: `01-sources/my-work/` holds his completed coursework (`coursework/`) and the prompts he develops (`prompts/`); the "no graded work" exclusion is replaced by "Brian's own work only" (2, 14); Change control is now section 18. Requested by Brian. |
| 1.2 | 2026-11-13 | The REACH site: `site/` added to the folder map, with a short description of what the site does and the conventions it relies on (2); optional `page_offset` property for source notes, so the site can open a cited printed page in the PDF (3.2). Approved in principle by Brian ("update the schema as needed"). |
| 1.3 | 2026-11-14 | Diagrams in `99-attachments/diagrams/`, named like their page and shown by the site (2). The internship exclusion no longer names the company, here or anywhere in the vault (14, 17). Requested by Brian. |
| 1.5 | 2026-11-18 | Source ratings follow [[Source Credibility Framework]]; older ratings are re-checked during lint (9, 12). Requested by Brian. Added the `design` meta type (3.3). The site saves what it makes to an outbox outside the vault (2). |
| 1.4 | 2026-11-18 | Term pages: a **More on this term** section at the bottom for cited material that does not fit the 1–3 sentence definition; sub-terms get their own page only when a source defines them (6). Requested and approved by Brian. |
| 1.6 | 2026-11-19 | Brian's worldview is applied to everything, including sources: a Worldview lens line in every source note's summary statement, and a Worldview lens section on frameworks, techniques, perspectives, outputs and pages about persons, ethics, purpose or truth claims (6, 8, 15). Ratings stay evidence-based; worldview conflicts are stated as a lens, and a worldview-based source filter is logged as an idea (9). Lint drafts the missing lens lines (12). Requested and decided by Brian. |
| 1.7 | 2026-11-24 | Phase 2 Report proposals approved by Brian: minor edits keep `verified`, and a warning before mass resets (4); no judgment labeled Brian's until he states or approves it (10); sampled verification for low-risk pages (11); independent scoring of gold questions (12); lint and page scripts kept in `site/tools/` (2). |
| 1.7.1 | 2026-11-24 | No AI judgment is labeled Brian's; the label is only for judgments he stated himself (10, 15). Decided by Brian. |
| 1.8 | 2026-11-25 | Brian's Verify and Return to draft buttons in the site and the REACH plugin for Obsidian, one page per click (2); `last_verified` (3.1, 4); pages on other worldviews and religions are for information, and only the Biblical Christian Worldview is Brian's (3.2, 15). Requested and decided by Brian. |
| 1.9 | 2026-11-25 | Short and full versions (option A2, to be reviewed); log, index and handoff split and given size limits kept by `context.py` (1, 3.3, 12, 18). Requested and approved by Brian. |
| 1.10 | 2026-11-25 | The YouTube tool as the one exception to offline (2); `video_url` (3.2); videos cited by time (8); transcripts never go to GitHub (14). Requested and approved by Brian. |
| 1.11 | 2026-11-25 | The schema read every time: session-start check, commit check and pointer files for other AI tools (18). Requested by Brian ("what you recommend would ensure the schema is read always"). |
| 1.12 | 2026-11-25 | The AI asks before opening REACH or Obsidian, including hidden test runs (2). Requested by Brian. |
| 1.13 | 2026-12-01 | Bias check on every source: a **Bias check** section and a `bias_check` date on each source note, following [[Bias Check]] (the source's slant, then our reading biases); written at ingest, confirmed in Brian's verification (check d), backfilled in batches, and reported by lint (3.2, 6, 9, 11, 12). Requested by Brian. |
| 1.14 | 2026-12-01 | The Verify and Return to draft clicks also set the status word on the page's row in `00-meta/index/`, so REACH no longer flags the index as out of sync after each verification (2). Requested by Brian. |
