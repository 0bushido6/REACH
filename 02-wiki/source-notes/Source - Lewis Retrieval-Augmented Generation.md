---
type: source-note
title: Source - Lewis Retrieval-Augmented Generation
aliases:
  - RAG paper
  - Lewis et al. 2020
status: draft
courses: []
sources: []
created: 2026-11-14
updated: 2026-12-01
verified_on:
source_type: article (conference paper)
author: "Patrick Lewis, Ethan Perez, Aleksandra Piktus, Fabio Petroni, Vladimir Karpukhin, Naman Goyal, Heinrich Küttler, Mike Lewis, Wen-tau Yih, Tim Rocktäschel, Sebastian Riedel and Douwe Kiela"
originator: "Facebook AI Research, University College London and New York University; 34th Conference on Neural Information Processing Systems (NeurIPS 2020)"
date_published: 2020
date_accessed: 2026-11-14
course:
original_file: 01-sources/external/Patrick Lewis et al. - Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks (2020).pdf
page_offset:
reliability: B
credibility: 2
rating_rationale: "A peer-reviewed conference paper by the researchers who named retrieval-augmented generation; reliable on its own method and results, which are from 2020 models."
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

# Source - Lewis Retrieval-Augmented Generation

## Summary

Patrick Lewis and colleagues, "Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks," NeurIPS 2020. The paper introduces retrieval-augmented generation (RAG): a language model that, for each question, retrieves passages from a document index and conditions its answer on them. It tests RAG on question answering, fact verification and question generation.

## Key points

- **What RAG is:** models "which combine pre-trained parametric and non-parametric memory for language generation"; the parametric memory is a pre-trained sequence-to-sequence model, and the non-parametric memory is "a dense vector index of Wikipedia, accessed with a pre-trained neural retriever" (abstract, p. 1).
- **The problem it addresses:** language models store knowledge in their parameters, but they "cannot easily expand or revise their memory, can't straightforwardly provide insight into their predictions, and may produce 'hallucinations'." Retrieval-based memory can be revised, expanded and inspected (p. 1). Providing provenance for decisions is an open problem (abstract, p. 1).
- **Results:** RAG models "hallucinate less and generate factually correct text more often" than the model without retrieval (p. 6).
- **Updating knowledge:** knowledge can be updated by replacing the document index ("index hot-swapping"), without retraining; a 2016 index answered 2016 questions far better than a 2018 index, and the reverse (pp. 7–8).
- **Broader impact:** being grounded in real factual knowledge makes it "'hallucinate' less" and offers more control and interpretability (p. 10).

## Original

- File: [[Patrick Lewis et al. - Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks (2020).pdf]]
- Read in full (2026-12-01, for the bias check). Printed and PDF pages match.

## Bias check

By [[Bias Check]] (2026-12-01). Part A, the source's slant:

- **Source's slant:** the authors present their own method, from Facebook AI Research and two universities (p. 1). Its claim that RAG models "hallucinate less" is introduced with "Qualitatively, we find" (p. 6), with a human evaluation of 452 pairs on one task (p. 6). It names limits: Wikipedia "will probably never be entirely factual and completely devoid of bias" (p. 10), and retrieval can "collapse" so that the model ignores the documents (p. 19).
- **Manipulability:** low; a peer-reviewed paper with its tables and code release (p. 2).
- **Motive to mislead:** none found.

Part B, our reading:

- **Reading biases to watch:** [[Motivation Bias]]: its case for grounding answers in documents supports REACH's own design, which makes it welcome. Note that RAG also answers from its trained memory, "even when the correct answer is not in any retrieved document" (p. 6), so retrieval alone does not make answers closed-world. [[Persistent Impression Bias]]: the results are for 2020 models. **Worldview question:** nothing in it is being made to fit the framework; no conflict found.

## Source summary statement

- **Strengths:** the original, peer-reviewed description of RAG, with measured results.
- **Weaknesses:** a technical paper about 2020-era models tested on Wikipedia; it does not discuss wikis maintained by LLMs or intelligence uses.
- **Corroborates:** [[Source - Karpathy LLM Wiki]], whose description of RAG (retrieving relevant chunks at query time) matches this paper's design; [[Source - NIST AI 600-1 Generative AI Profile]] on hallucination.
- **Worldview lens:** grounding a model's answers in documents serves the framework's commitment to "truthfulness". "Knowledge" in the paper is stored text; the framework reserves knowing to persons. This is Brian's lens applied by the AI for his review, not a claim of the source.
- **Rating: B2.**
