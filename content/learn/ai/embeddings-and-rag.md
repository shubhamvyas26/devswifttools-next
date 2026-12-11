---
title: Embeddings, vector search and RAG
summary: >-
  Turning text into vectors that capture meaning, nearest-neighbour search
  with HNSW and pgvector, and building retrieval-augmented generation that
  answers from your documents: chunking, hybrid search, reranking and
  evaluation.
status: published
updated: '2026-12-11'
level: intermediate
---

# Embeddings, vector search and RAG

A company adds an AI assistant to its help centre. Asked "How do I reset 2FA?", it confidently describes a settings page that was removed last year. The model learned from an old snapshot of the web, and it has never seen the current help articles.

The fix isn't a bigger model. It's giving the model the right documents at question time and telling it to answer from them. That's **retrieval-augmented generation** (RAG), and the retrieval part runs on **embeddings**.

## Embeddings put meaning in space

![Flowchart: the text "reset my password" goes into an embedding model, which outputs a vector of about 1,024 numbers; its nearest neighbours, such as "forgot login" and "change password", are close by cosine similarity](/diagrams/ai-rag/embed.svg)

An **embedding model** maps text (or images, or code) to a vector of hundreds or thousands of numbers, trained so that similar meanings land close together. "Reset my password" and "forgot my login" share no keywords but have nearby vectors. Similarity is usually measured with **cosine similarity** or the dot product of normalised vectors.

Uses beyond RAG: semantic search, deduplication, clustering, recommendations and classification with very little labelled data.

## Vector search

Comparing a query with millions of vectors one by one is slow, so vector indexes use **approximate nearest neighbour** (ANN) search:

- **HNSW** (hierarchical navigable small-world graphs) is the most common: fast and accurate, memory-hungry.
- **IVF** and quantisation (storing compressed vectors) trade a little accuracy for much less memory.

Where to store them: **pgvector** in Postgres is the simplest choice and handles millions of vectors, alongside your other data and filters. Dedicated stores (Qdrant, Milvus, Weaviate, Pinecone, Turbopuffer) help at very large scale or with heavy filtering needs. Elasticsearch and OpenSearch offer vectors next to keyword search.

## Retrieval-augmented generation

![Flowchart: a user question goes to a retrieve step using hybrid search over vectors and keywords, then reranking; the top passages, with sources, are given to the LLM, which answers from the passages, citing them](/diagrams/ai-rag/rag.svg)

A RAG pipeline has two halves.

**Indexing**, done ahead of time:

1. Extract clean text from docs, PDFs, tickets and pages.
2. **Chunk** it into passages of a few hundred tokens, splitting on headings and paragraphs rather than fixed character counts, and keep the title and section path with each chunk.
3. Embed each chunk and store it with metadata (source URL, date, product, permissions).

**Answering**, per question:

1. **Retrieve** candidates with **hybrid search**: vector similarity for meaning plus keyword search (BM25) for exact terms like error codes and product names.
2. **Rerank** the top 50 or so with a cross-encoder reranker, which reads the question and passage together and is much more accurate than vectors alone.
3. Put the best few passages in the prompt and instruct the model to answer *only* from them, cite sources, and say when the answer isn't there.

## Making RAG good

Most RAG failures are retrieval failures: the right passage was never shown to the model. So:

- **Evaluate retrieval separately**: build a set of real questions with known source passages and measure whether they appear in the top results (recall@k).
- **Evaluate answers** for faithfulness to the sources and for correctness.
- **Filter by metadata and permissions** before ranking, so users never see documents they can't access.
- **Keep the index fresh** when documents change, and remove deleted ones.
- **Consider simpler options**: with long context windows, a small, stable document set can sometimes just be put in the prompt (with prompt caching to cut cost). Agents that search with tools and read files can beat a fixed pipeline for complex questions.

## Questions interviewers ask

- **What is an embedding?** A vector representation where similar meanings are close together.
- **Why use approximate nearest neighbour search?** Exact comparison with every vector is too slow at scale. ANN indexes like HNSW trade tiny accuracy losses for speed.
- **What is RAG?** Retrieving relevant documents at question time and having the model answer from them.
- **Why combine keyword and vector search?** Vectors capture meaning, keywords catch exact terms like codes and names.
- **What does a reranker do?** It scores question-passage pairs jointly to reorder candidates more accurately.
- **How do you evaluate a RAG system?** Retrieval recall on labelled questions, plus answer faithfulness and correctness.
