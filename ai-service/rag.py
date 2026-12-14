"""RAG knowledge base: load manuals -> chunk by section -> TF-IDF index -> retrieve.

Why TF-IDF and not neural embeddings? It needs no model download, runs instantly on
any laptop, and is fully explainable. The Retriever interface is deliberately small so
it can be swapped for sentence-transformers + ChromaDB later (see README roadmap).
"""
import logging
import re
from dataclasses import dataclass
from pathlib import Path

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

log = logging.getLogger("smartserve.rag")
MANUAL_DIR = Path(__file__).resolve().parent.parent / "data" / "manuals"


@dataclass
class Chunk:
    chunk_id: str
    doc: str
    section: str
    text: str


def load_chunks(manual_dir: Path = MANUAL_DIR):
    """Split every markdown manual into one chunk per '## ' section."""
    chunks = []
    for path in sorted(Path(manual_dir).glob("*.md")):
        raw = path.read_text(encoding="utf-8")
        title_match = re.search(r"^# (.+)$", raw, re.M)
        doc_title = title_match.group(1).strip() if title_match else path.stem
        doc_title = re.sub(r"\s*\(Fictional.*?\)", "", doc_title)
        parts = re.split(r"^## ", raw, flags=re.M)[1:]
        for i, part in enumerate(parts):
            heading, _, body = part.partition("\n")
            chunks.append(Chunk(
                chunk_id=f"{path.stem}#{i}",
                doc=doc_title,
                section=heading.strip(),
                text=body.strip(),
            ))
    log.info("Loaded %d chunks from %s", len(chunks), manual_dir)
    return chunks


class Retriever:
    def __init__(self, chunks=None):
        self.chunks = chunks or load_chunks()
        # heading is repeated so section titles carry extra weight in matching
        corpus = [f"{c.section} {c.section} {c.text}" for c in self.chunks]
        self.vectorizer = TfidfVectorizer(
            ngram_range=(1, 2), stop_words="english", sublinear_tf=True
        )
        self.matrix = self.vectorizer.fit_transform(corpus)

    def search(self, query: str, k: int = 3):
        qv = self.vectorizer.transform([query])
        scores = cosine_similarity(qv, self.matrix)[0]
        order = scores.argsort()[::-1][:k]
        return [(self.chunks[i], float(scores[i])) for i in order]
