---
title: Transformers and large language models
summary: >-
  How attention lets every token look at every other, what a transformer
  block does, how language models are pretrained and tuned, tokens and
  context windows, and why they sometimes state wrong things confidently.
status: published
updated: '2026-12-11'
level: intermediate
---

# Transformers and large language models

A developer asks a language model to count the letter "r" in "strawberry" and gets the wrong answer, then asks it to explain a 2,000-line legacy module and gets an excellent summary. Both behaviours come from the same design. The model never sees letters: it sees **tokens**, chunks of a few characters, and predicts the next one. It's built to model patterns in text, not to spell or count.

Knowing how a transformer turns tokens into predictions explains what language models are good at, where they fail, and why techniques like retrieval and tool use make them so much more reliable.

## Attention: each token looks at the others

![Flowchart: in "The cat sat because it was tired", the token "it" forms a query asking what it refers to; the attention weights give cat 0.71, sat 0.08 and tired 0.06; the new vector for "it" is mostly made of "cat"](/diagrams/ai-tf/attention.svg)

Text is split into tokens, and each token becomes a vector (an **embedding**). The key idea of the 2017 transformer paper is **self-attention**: for every token, the model computes a **query**, and for every other token a **key** and a **value**. The query's similarity to each key gives attention weights, and the token's new vector is the weighted sum of the values. So "it" can pull in meaning from "cat" several words away, in a single step.

Attention runs in parallel across many **heads**, each free to track different relationships, such as grammar, coreference or code structure. A **transformer block** is attention followed by a feed-forward network, each wrapped in a residual connection and normalisation. Models stack dozens of these blocks. Because all positions are processed in parallel, transformers train efficiently on GPUs, which is a large part of why they scaled so far.

## How a language model writes

![Flowchart: a prompt is split into tokens; it passes through a stack of transformer blocks of attention and feed-forward layers, repeated dozens of times; the output is next-token probabilities over a vocabulary of about 100k to 200k tokens; one token is sampled. The new token is appended and the whole step repeats, one token at a time](/diagrams/ai-tf/llm.svg)

A **large language model** is a transformer trained to predict the next token:

1. **Pretraining** on trillions of tokens of text and code teaches grammar, facts, reasoning patterns and programming. It's self-supervised and enormously expensive.
2. **Post-training** turns that into a useful assistant: **supervised fine-tuning** on example conversations, then **reinforcement learning** from human preferences and from automatically checkable tasks like maths and code. Newer **reasoning models** are trained to write out intermediate thinking before answering, which helps with multi-step problems.

When generating, the model outputs a probability for every token in its vocabulary. **Temperature** controls sampling: low is focused and repeatable, high is more varied. Generation repeats one token at a time, and a **KV cache** stores earlier tokens' keys and values so each step doesn't recompute them.

Practical facts that follow:

- **Context windows** (how many tokens the model can attend to at once) now run to hundreds of thousands of tokens or more, but cost and latency grow with length, and models use information in very long contexts unevenly.
- **Tokens are the unit of cost.** English averages about 3–4 characters per token. Code and other languages vary.
- **Hallucination**: the model produces fluent, plausible text, which isn't always true, especially for specifics it saw rarely, like exact citations, version numbers and API names. Ground it with retrieved documents and tools, and verify outputs that matter.
- **Open-weight models** (such as Llama, Qwen, Mistral, DeepSeek and Gemma families) can be run and fine-tuned yourself. Frontier hosted models from Anthropic, OpenAI and Google are typically the most capable.

## Questions interviewers ask

- **What problem does attention solve?** It lets each token directly use information from any other token, regardless of distance, in parallel.
- **What are queries, keys and values?** Learned projections: query-key similarity sets attention weights, which combine the values.
- **How is a language model trained?** Pretraining on next-token prediction, then fine-tuning and reinforcement learning to follow instructions.
- **What does temperature do?** It sharpens or flattens the next-token distribution, trading consistency for variety.
- **Why do LLMs hallucinate?** They generate probable text, not verified facts. Grounding and verification reduce it.
- **What is the KV cache?** Stored keys and values for earlier tokens, so generation doesn't recompute them at every step.
