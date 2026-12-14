"""Evaluation harness: measures retrieval quality, refusal behaviour, classifier accuracy and latency.

Run:  python evaluate.py
Writes: eval/results.json and eval/RESULTS.md (paste the table into the README).
"""
import json
import statistics
import time
from pathlib import Path

from classifier import IncidentClassifier, evaluate_on
from rag import Retriever

HERE = Path(__file__).parent
MIN_SCORE = 0.12


def main():
    questions = json.load(open(HERE / "eval" / "questions.json", encoding="utf-8"))
    retriever = Retriever()
    answerable = [x for x in questions if x["section"]]
    unanswerable = [x for x in questions if not x["section"]]

    top1 = top3 = 0
    latencies = []
    misses = []
    for item in answerable:
        t0 = time.perf_counter()
        hits = retriever.search(item["q"], k=3)
        latencies.append((time.perf_counter() - t0) * 1000)
        sections = [c.section for c, _ in hits]
        if sections[0] == item["section"]:
            top1 += 1
        if item["section"] in sections:
            top3 += 1
        else:
            misses.append({"q": item["q"], "expected": item["section"], "got": sections})

    # Unsupported-answer (hallucination-risk) rate: out-of-scope questions that we wrongly answered
    wrongly_answered = 0
    for item in unanswerable:
        hits = retriever.search(item["q"], k=1)
        if hits[0][1] >= MIN_SCORE:
            wrongly_answered += 1
    # Refusal of answerable questions (over-refusal)
    over_refused = sum(1 for item in answerable if retriever.search(item["q"], k=1)[0][1] < MIN_SCORE)

    # Precision@3 : fraction of the 3 retrieved chunks that are the right one (single relevant chunk -> max 1/3)
    precision_at_3 = round(top3 / (3 * len(answerable)), 3)

    cls = evaluate_on(str(HERE / "eval" / "classifier_test.json"))

    results = {
        "n_answerable": len(answerable),
        "n_out_of_scope": len(unanswerable),
        "retrieval_hit_at_1": round(top1 / len(answerable), 3),
        "retrieval_recall_at_3": round(top3 / len(answerable), 3),
        "retrieval_precision_at_3": precision_at_3,
        "unsupported_answer_rate": round(wrongly_answered / len(unanswerable), 3),
        "over_refusal_rate": round(over_refused / len(answerable), 3),
        "avg_retrieval_latency_ms": round(statistics.mean(latencies), 2),
        "p95_retrieval_latency_ms": round(sorted(latencies)[int(0.95 * len(latencies)) - 1], 2),
        "classifier_accuracy": cls["accuracy"],
        "classifier_test_size": cls["n"],
        "retrieval_misses": misses,
        "classifier_errors": cls["errors"],
    }
    json.dump(results, open(HERE / "eval" / "results.json", "w"), indent=2)

    md = f"""| Metric | Result |
|---|---|
| Retrieval Hit@1 (correct section ranked first) | {results['retrieval_hit_at_1']*100:.1f}% ({top1}/{len(answerable)}) |
| Retrieval Recall@3 (correct section in top 3) | {results['retrieval_recall_at_3']*100:.1f}% ({top3}/{len(answerable)}) |
| Retrieval Precision@3 | {precision_at_3*100:.1f}% (max 33.3% - one relevant chunk per question) |
| Unsupported-answer rate (out-of-scope questions answered) | {results['unsupported_answer_rate']*100:.1f}% ({wrongly_answered}/{len(unanswerable)}) |
| Over-refusal rate (valid questions refused) | {results['over_refusal_rate']*100:.1f}% ({over_refused}/{len(answerable)}) |
| Avg retrieval latency | {results['avg_retrieval_latency_ms']} ms (p95 {results['p95_retrieval_latency_ms']} ms) |
| Incident classifier accuracy (held-out phrasings) | {results['classifier_accuracy']*100:.1f}% ({cls['n']} samples) |
"""
    (HERE / "eval" / "RESULTS.md").write_text(md, encoding="utf-8")
    print(md)
    if misses:
        print("Retrieval misses:")
        for m in misses:
            print(" -", m["q"], "| expected:", m["expected"], "| got:", m["got"])
    if cls["errors"]:
        print("Classifier errors:")
        for e in cls["errors"]:
            print(" -", e)


if __name__ == "__main__":
    main()
