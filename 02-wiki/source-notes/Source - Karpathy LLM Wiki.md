---
type: source-note
title: Source - Karpathy LLM Wiki
aliases:
  - LLM Wiki gist
  - Karpathy 2026
status: draft
courses: []
sources: []
created: 2026-11-14
updated: 2026-12-01
verified_on:
source_type: post (GitHub gist)
author: Andrej Karpathy
originator: "GitHub gist llm-wiki.md (printed from the web, 14 November 2026)"
date_published: 2026-04
date_accessed: 2026-11-14
course:
original_file: 01-sources/external/Andrej Karpathy - LLM Wiki (2026).pdf
page_offset:
reliability: B
credibility: 2
rating_rationale: "The originator's own statement of the pattern, so authoritative on what it is; its claims about why it works are his experience, not tested."
bias_check: 2026-12-01
is_a: []
part_of: []
example_of: []
supports: []
contradicts: []
uses: []
precedes: []
defined_in: []
contrasts_with: []
applies_to: []
---

# Source - Karpathy LLM Wiki

## Summary

Andrej Karpathy's "idea file" describing the LLM Wiki pattern: an LLM builds and keeps current a linked set of markdown pages from a person's sources, instead of re-reading the raw documents for every question. It covers the three layers (raw sources, wiki, schema), three operations (ingest, query, lint), the index and log files, optional tools, and why the pattern works. The printout's pages 6–43 are reader comments, which are not used.

## Key points

- **What it is:** "A pattern for building personal knowledge bases using LLMs," written to be pasted into an LLM agent, which then builds the specifics with the user (p. 1).
- **The contrast with RAG:** in most systems "the LLM retrieves relevant chunks at query time" and rediscovers knowledge on every question; Karpathy names NotebookLM, ChatGPT file uploads and most RAG systems. Instead, the LLM "incrementally builds and maintains a persistent wiki" between the user and the raw sources, so knowledge "is compiled once and then kept current" (p. 1).
- **A compounding artifact:** cross-references and flagged contradictions are already there, and the wiki grows richer with every source and question (p. 2).
- **Division of labor:** the user rarely writes the wiki; the LLM writes and maintains it, while the user handles "sourcing, exploration, and asking the right questions." He works with the agent on one side and Obsidian on the other (p. 2).
- **Uses** include personal tracking, research, reading a book, a business or team wiki ("Possibly with humans in the loop reviewing updates"), and competitive analysis or due diligence (p. 2).
- **Three layers** (pp. 2–3): raw sources, which "are immutable" (the LLM reads but never modifies them); the wiki, which "The LLM owns ... entirely"; and the schema (e.g., CLAUDE.md or AGENTS.md), which makes the LLM "a disciplined wiki maintainer rather than a generic chatbot."
- **Three operations** (p. 3): ingest (one source may touch 10–15 pages; he prefers to ingest one at a time and stay involved); query ("good answers can be filed back into the wiki as new pages"); lint (contradictions, stale claims, orphan pages, missing cross-references, data gaps).
- **Index and log** (p. 4): index.md catalogs every page and is read first for a query, which "works surprisingly well at moderate scale (~100 sources, ~hundreds of pages)"; log.md is "an append-only record" with a parseable prefix. A search tool helps once the wiki grows (p. 4).
- **Why it works** (p. 5): "The tedious part of maintaining a knowledge base is not the reading or the thinking -- it's the bookkeeping." "Humans abandon wikis because the maintenance burden grows faster than the value"; LLMs make maintenance nearly free. "The human's job is to curate sources, direct the analysis, ask good questions, and think about what it all means."
- **Memex:** the idea is "related in spirit to Vannevar Bush's Memex (1945)"; the part Bush could not solve was who does the maintenance (p. 5).
- **A pattern, not an implementation:** "This document is intentionally abstract"; every part is optional and modular (p. 6).

## Original

- File: [[Andrej Karpathy - LLM Wiki (2026).pdf]] (the gist is [[Andrej Karpathy - LLM Wiki (2026).pdf#page=1|PDF pp. 1–6]])
- Read in full (2026-12-01, for the bias check), including the comments (pp. 6–43), which are used only in the bias check. A web printout with no printed page numbers, so locators are PDF pages.

## Bias check

By [[Bias Check]] (2026-12-01). Part A, the source's slant:

- **Source's slant:** an enthusiast for his own idea, giving the machine most of the work: "The human's job is to curate sources, direct the analysis, ask good questions, and think about what it all means. The LLM's job is everything else" (p. 5). Human review is optional in his account: a team wiki is "Possibly with humans in the loop reviewing updates" (p. 2), and "you could also batch-ingest many sources at once with less supervision" (p. 3). It offers no test of accuracy.
- **Manipulability:** low for the gist; the author's own post, shown with one revision (p. 1). The reader comments (pp. 6–43) are unvetted and mostly promote commenters' own tools, as one commenter asks: "Why is everyone shilling something here?" (p. 10).
- **Motive to mislead:** none found.

Part B, our reading:

- **Reading biases to watch:** [[Motivation Bias]] and [[Consistency Bias]]: REACH is built on this pattern, so we want it to be right; the comments hold the counter-evidence, one user finding that "the compiled wiki often lacks the details needed to answer a question" (p. 30) and another that a wiki's health check missed a changed fact that models then repeated (p. 18). [[Automation Bias]]: "LLMs don't get bored, don't forget to update a cross-reference" (p. 5) invites trust that REACH's verification step exists to check. **Worldview question:** nothing in it is being made to fit the framework; the framework keeps judgment with the person, which REACH adds to the pattern as Brian's verification.

## Source summary statement

- **Strengths:** the primary statement of the pattern REACH follows, by its originator; short, concrete and clear about its own limits ("intentionally abstract").
- **Weaknesses:** a personal post, not peer reviewed or tested; it does not discuss accuracy, error checking beyond lint, or intelligence uses. Its date is given only as "Created 8 months ago" on a page printed 14 November 2026, which places it around April 2026.
- **Corroborates:** [[Source - Lewis Retrieval-Augmented Generation]] on what RAG is (a retriever over a document index feeding a generator). Nothing in the vault conflicts with it.
- **Worldview lens:** it keeps a person curating what an AI writes, which agrees with the framework's rule never to attribute "moral agency to an AI system". It measures the wiki by usefulness; the framework adds truthfulness. This is Brian's lens applied by the AI for his review, not a claim of the source.
- **Rating: B2.**
