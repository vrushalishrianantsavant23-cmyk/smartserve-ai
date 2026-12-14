"""SmartServe AI - Python microservice (FastAPI).

Endpoints
  GET  /health     liveness check
  POST /classify   NLP incident classification
  POST /ask        full pipeline: classify -> retrieve -> answer (with sources + fallback)
"""
import json
import logging
import os
import time
import urllib.error
import urllib.request
from typing import List, Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from classifier import IncidentClassifier
from rag import Retriever

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("smartserve.api")

# Retrieval confidence below this -> refuse to answer instead of guessing.
MIN_SCORE = float(os.getenv("MIN_RETRIEVAL_SCORE", "0.12"))
GEMINI_KEY = os.getenv("GEMINI_API_KEY", "")  # optional; never hard-code keys
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.0-flash")

app = FastAPI(title="SmartServe AI Service", version="1.0.0")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

classifier = IncidentClassifier()
retriever = Retriever()


class Question(BaseModel):
    text: str = Field(..., min_length=3, max_length=1000)


class Source(BaseModel):
    document: str
    section: str
    score: float
    excerpt: str


class Answer(BaseModel):
    answer: str
    answered: bool
    mode: str  # "llm" | "extractive" | "fallback"
    category: str
    category_label: str
    category_confidence: float
    priority: str
    retrieval_confidence: float
    sources: List[Source]
    latency_ms: int


def call_gemini(question: str, context: str) -> Optional[str]:
    """Optional LLM step. Returns None on any failure so we fall back gracefully."""
    if not GEMINI_KEY:
        return None
    prompt = (
        "You are a technical support assistant for ATM and banking terminals. "
        "Answer ONLY using the CONTEXT below. If the context does not contain the answer, "
        "reply exactly: INSUFFICIENT_CONTEXT. Be concise and use numbered steps.\n\n"
        f"CONTEXT:\n{context}\n\nQUESTION: {question}"
    )
    url = (
        f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}"
        f":generateContent?key={GEMINI_KEY}"
    )
    body = json.dumps({"contents": [{"parts": [{"text": prompt}]}]}).encode()
    req = urllib.request.Request(url, data=body, headers={"Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            data = json.load(r)
        text = data["candidates"][0]["content"]["parts"][0]["text"].strip()
        return None if "INSUFFICIENT_CONTEXT" in text else text
    except (urllib.error.URLError, KeyError, IndexError, TimeoutError, json.JSONDecodeError) as e:
        log.warning("Gemini call failed (%s); using extractive answer", type(e).__name__)
        return None


@app.get("/health")
def health():
    return {"status": "ok", "chunks": len(retriever.chunks), "llm_enabled": bool(GEMINI_KEY)}


@app.post("/classify")
def classify(q: Question):
    return classifier.classify(q.text)


@app.post("/ask", response_model=Answer)
def ask(q: Question):
    start = time.perf_counter()
    cls = classifier.classify(q.text)
    hits = retriever.search(q.text, k=3)
    top_score = hits[0][1] if hits else 0.0
    sources = [
        Source(document=c.doc, section=c.section, score=round(s, 3), excerpt=c.text[:220])
        for c, s in hits if s >= MIN_SCORE
    ]

    if top_score < MIN_SCORE:
        answer = (
            "I couldn't find reliable information about this in the knowledge base. "
            "I won't guess. Please escalate this to a support engineer."
        )
        mode, answered, sources = "fallback", False, []
    else:
        context = "\n\n".join(f"[{c.doc} - {c.section}]\n{c.text}" for c, s in hits if s >= MIN_SCORE)
        llm_text = call_gemini(q.text, context)
        if llm_text:
            answer, mode = llm_text, "llm"
        else:
            best = hits[0][0]
            answer = f"Based on '{best.section}' in the {best.doc}:\n\n{best.text}"
            mode = "extractive"
        answered = True

    latency = int((time.perf_counter() - start) * 1000)
    log.info("ask category=%s score=%.2f mode=%s latency=%dms", cls["category"], top_score, mode, latency)
    return Answer(
        answer=answer, answered=answered, mode=mode,
        category=cls["category"], category_label=cls["category_label"],
        category_confidence=cls["confidence"], priority=cls["priority"],
        retrieval_confidence=round(top_score, 3), sources=sources, latency_ms=latency,
    )
