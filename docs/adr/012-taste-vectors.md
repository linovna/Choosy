# ADR-012: Tastes as vectors, inside PostgreSQL

2026-12-17 · Accepted. The method and the measures are in [`ranking/vectors.md`](../ranking/vectors.md).

**Problem.** Finding the closest taste among everyone compared the people with the most music in common, whatever they thought of it.
Lino also wants to learn how such a system scales, and to show everyone on a map: the present size of the app does not require it.

**Decision.** A vector per person, learned from the rankings with NumPy, kept and searched in PostgreSQL by pgvector, which Neon offers
too. The existing score still has the last word. The vectors are a cache: all of them can be computed again from the rankings.

**Price.** PostgreSQL needs an extension, so its Docker image changes. NumPy makes the backend heavier. The tests of the search need
PostgreSQL. Learning has no scheduler yet, hence a limit of people.

**Rejected.** A vector database (Qdrant, Pinecone): one more service to host, and to keep in step with who hides what. Vectors made by a
language model from titles and artists: they know the music, not what this person thinks of it. scikit-learn and umap-learn: hundreds of
megabytes for two short functions.
