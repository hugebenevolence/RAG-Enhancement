# Legacy notebooks

These notebooks are preserved as the original source of truth for the ablation study and are no longer the execution surface for the application.

## Notebook mapping

- `[Solution]_RAG_Ablation_BM25.ipynb` maps to shared text cleaning, PDF loading, recursive chunking, BM25 retrieval, and batch answering modules.
- `[Solution]_RAG_Ablation_Hydrid.ipynb` maps to shared vector store utilities and hybrid retrieval behavior.
- `[Solution]_RAG_Ablation_Hydrid_RRF.ipynb` maps to hybrid fusion logic and RRF behavior.
- `[Solution]_RAG_Ablation_QueryTransform_HyDE.ipynb` maps to HyDE query transformation and vector retrieval behavior.
- `[Solution]_RAG_Ablation_Reranker_CrossEncoder.ipynb` maps to cross encoder reranking behavior.
- `[Solution]_RAG_Ablation_Reranker_MMR.ipynb` maps to MMR retriever configuration.
- `[Solution]_RAG_Ablation_Semantic.ipynb` maps to semantic chunking and semantic profile behavior.

## Core modules extracted in phase 2

- `raglab.settings` for environment driven configuration
- `raglab.seed` for reproducible execution
- `raglab.text` for Vietnamese text cleaning
- `raglab.loaders` for PDF directory loading
- `raglab.chunking` for recursive and semantic chunking
- `raglab.embeddings` and `raglab.llm` for model factories
- `raglab.prompts` and `raglab.parsers` for answer generation
- `raglab.vectorstore` for Chroma helpers
- `raglab.batch` for batch answer generation flow
- `raglab.registry` and `raglab.domain` for typed strategy registration
