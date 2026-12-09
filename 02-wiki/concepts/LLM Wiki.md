---
type: concept
title: LLM Wiki
aliases:
  - LLM Wiki Pattern
  - LLM-maintained wiki
status: verified
courses: []
sources:
  - "[[Source - Karpathy LLM Wiki]]"
  - "[[Source - Lewis Retrieval-Augmented Generation]]"
  - "[[Source - Andrus The Wiki and the Blog]]"
  - "[[Source - ICD 505 Artificial Intelligence]]"
  - "[[Source - NIST AI 600-1 Generative AI Profile]]"
created: 2026-11-14
updated: 2026-11-14
verified_on: 2026-12-01
is_a: []
part_of: []
example_of: []
supports: []
contradicts: []
uses: []
precedes: []
defined_in:
  - "[[Source - Karpathy LLM Wiki]]"
contrasts_with: []
applies_to: []
---
# LLM Wiki

## In plain words

An LLM wiki is a set of linked markdown pages that a large language model writes and keeps current from sources a person collects. The sources themselves never change. Instead of searching the raw documents again for every question, the model reads each source once and works it into the pages, so what has been learned builds up over time. The person chooses the sources and asks the questions; the model does the summarizing, cross-referencing and filing. REACH is one.

## The pattern

Andrej Karpathy describes the LLM wiki as "A pattern for building personal knowledge bases using LLMs," written to be handed to an LLM agent, which then builds the details with its user.[^1] He sets it against the usual way of using LLMs with documents, where "the LLM retrieves relevant chunks at query time" and rediscovers the knowledge on every question.[^1] In an LLM wiki the model "incrementally builds and maintains a persistent wiki" between the user and the raw sources, so the knowledge "is compiled once and then kept current."[^1] Cross-references and flagged contradictions are already in place, and the wiki grows richer with each source and question.[^2]

## Three layers

| Layer | What it is |
| --- | --- |
| **Raw sources** | The documents the person collects. They "are immutable": the model reads them but never changes them.[^3] |
| **The wiki** | Markdown pages the model writes. "The LLM owns this layer entirely": it creates pages, updates them and keeps them consistent.[^4] |
| **The schema** | A document such as CLAUDE.md or AGENTS.md that sets the wiki's structure, conventions and workflows. It is what makes the model "a disciplined wiki maintainer rather than a generic chatbot."[^4] |

## Three operations

- **Ingest:** the person adds a source; the model reads it, discusses it, writes a summary page, and updates the index, related pages and the log. One source may touch 10–15 pages. Karpathy prefers to ingest one source at a time and stay involved.[^4]
- **Query:** the model answers from the wiki with citations, and "good answers can be filed back into the wiki as new pages."[^4]
- **Lint:** a periodic health check for contradictions, stale claims, orphan pages, missing cross-references and data gaps.[^4]

Two files help the model find its way. An **index** lists every page and is read first for each question, which "works surprisingly well at moderate scale (~100 sources, ~hundreds of pages)." A **log** is "an append-only record" of what was done and when.[^5]

## Why it works, according to Karpathy

"The tedious part of maintaining a knowledge base is not the reading or the thinking -- it's the bookkeeping." People abandon wikis because the upkeep grows faster than the value, and an LLM makes the upkeep nearly free.[^6] The division of labor follows: "The human's job is to curate sources, direct the analysis, ask good questions, and think about what it all means."[^6] He links the idea to Vannevar Bush's Memex (1945), and says the part Bush could not solve was who does the maintenance.[^6]

## How it differs from retrieval-augmented generation

Retrieval-augmented generation (RAG), as Lewis and colleagues introduced it, pairs a language model with "a dense vector index of Wikipedia, accessed with a pre-trained neural retriever": for each question, the model retrieves passages and conditions its answer on them.[^7] RAG answers contain fewer hallucinations than a model without retrieval, and its knowledge can be updated by swapping the document index.[^8] Karpathy's contrast is about what is kept between questions: RAG retrieves from the raw documents each time, while an LLM wiki keeps a compiled, linked layer that is updated as sources arrive.[^1]

| | RAG | LLM wiki |
| --- | --- | --- |
| What the model reads for a question | Passages retrieved from a document index[^7] | Pages already compiled from the sources, found through the index[^5] |
| What builds up over time | Nothing between questions; knowledge is rediscovered each time[^1] | A persistent, linked set of pages[^2] |
| How knowledge is updated | Replace the document index[^8] | Ingest a new source and update every related page[^4] |

## Earlier wiki ideas in the IC

In 2005, D. Calvin Andrus argued in *Studies in Intelligence* that the IC needed "a secure space that can host a corporate knowledge repository," with tools for self-organizing (wikis), sharing (blogs), searching and feedback.[^9] He also noted a weakness of the encyclopedia model: "explicit or implicit points of view are out of bounds," and they are edited out quickly.[^10]

## Limits

- **A pattern, not a product.** "This document is intentionally abstract"; every part is optional.[^11]
- **Scale.** The index alone works at moderate scale; a search tool helps as the wiki grows.[^5]
- **Errors.** Generative AI can produce confabulation: "confidently stated but erroneous or false content (known colloquially as 'hallucinations' or 'fabrications')."[^12] In an LLM wiki, the model writes every page.[^4]
- **Accountability in the IC.** IC personnel stay "responsible and accountable" for analysis and decisions derived from AI, and must be able to "review, challenge, and reject or replace" AI-derived findings.[^13]

> [!judgment]
> The wiki assesses with medium confidence that an LLM wiki suits intelligence work only when a person verifies its pages against the sources. The model writes every page, generative AI can state false content with confidence, and IC policy keeps analysts accountable for AI-supported analysis. No source in the vault tests how often errors spread through an LLM wiki, which keeps the confidence at medium.[^4][^12][^13]

## In REACH

REACH follows this pattern, with Brian verifying each page before it counts: see [[How This Wiki Runs]] and [[Using REACH with an LLM]].

## Related

- [[GenAI as an Analytic Tool]]
- [[Knowledge Management]]
- [[Data, Information and Knowledge]]

[^1]: [[Source - Karpathy LLM Wiki]], PDF p. 1 (B2).
[^2]: [[Source - Karpathy LLM Wiki]], PDF p. 2 (B2).
[^3]: [[Source - Karpathy LLM Wiki]], "Architecture," PDF p. 2 (B2).
[^4]: [[Source - Karpathy LLM Wiki]], "Architecture" and "Operations," PDF p. 3 (B2).
[^5]: [[Source - Karpathy LLM Wiki]], "Indexing and logging" and "Optional: CLI tools," PDF p. 4 (B2).
[^6]: [[Source - Karpathy LLM Wiki]], "Why this works," PDF p. 5 (B2).
[^7]: [[Source - Lewis Retrieval-Augmented Generation]], abstract, p. 1 (B2).
[^8]: [[Source - Lewis Retrieval-Augmented Generation]], pp. 6–8 (B2).
[^9]: [[Source - Andrus The Wiki and the Blog]], PDF p. 6 (B3).
[^10]: [[Source - Andrus The Wiki and the Blog]], PDF p. 5 (B3).
[^11]: [[Source - Karpathy LLM Wiki]], "Note," PDF p. 6 (B2).
[^12]: [[Source - NIST AI 600-1 Generative AI Profile]], risk 2, p. 4 (A2).
[^13]: [[Source - ICD 505 Artificial Intelligence]], D.6.a and D.6.b(2), p. 8 (A1).
