"""NLP incident classifier: TF-IDF + Logistic Regression.

Trained on synthetic incident texts. The held-out test set uses DIFFERENT phrasings
(see eval/classifier_test.json) so the reported accuracy is not just memorisation.
"""
import json
import logging
import os
from pathlib import Path

import joblib
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import Pipeline

from train_data import build_dataset, CATEGORY_LABELS

log = logging.getLogger("smartserve.classifier")
MODEL_PATH = Path(__file__).parent / "model.joblib"

# Priority rules: keyword escalation on top of the predicted category.
CRITICAL_KEYWORDS = ["skimming", "fewer notes", "debited", "suspicious", "security"]
HIGH_KEYWORDS = ["jam", "all atms", "vpn", "certificate", "stuck", "swallowed", "captured", "update failed"]
DEFAULT_PRIORITY = {
    "cash_dispensing": "High",
    "receipt_printing": "Medium",
    "network_connectivity": "High",
    "card_reader": "Medium",
    "software_display": "Medium",
}


def train():
    texts, labels = build_dataset()
    pipe = Pipeline([
        ("tfidf", TfidfVectorizer(ngram_range=(1, 2), lowercase=True, sublinear_tf=True)),
        ("clf", LogisticRegression(max_iter=1000, C=5.0)),
    ])
    pipe.fit(texts, labels)
    joblib.dump(pipe, MODEL_PATH)
    log.info("Classifier trained on %d samples", len(texts))
    return pipe


def load():
    if MODEL_PATH.exists():
        return joblib.load(MODEL_PATH)
    return train()


class IncidentClassifier:
    def __init__(self):
        self.pipe = load()

    def classify(self, text: str) -> dict:
        probs = self.pipe.predict_proba([text])[0]
        classes = list(self.pipe.classes_)
        best = int(probs.argmax())
        category = str(classes[best])
        confidence = float(probs[best])
        return {
            "category": category,
            "category_label": CATEGORY_LABELS[category],
            "confidence": round(confidence, 3),
            "priority": self.priority(category, text),
        }

    @staticmethod
    def priority(category: str, text: str) -> str:
        t = text.lower()
        if any(k in t for k in CRITICAL_KEYWORDS):
            return "Critical"
        if any(k in t for k in HIGH_KEYWORDS):
            return "High"
        return DEFAULT_PRIORITY.get(category, "Medium")


def evaluate_on(path: str) -> dict:
    data = json.load(open(path, encoding="utf-8"))
    clf = IncidentClassifier()
    correct = 0
    wrong = []
    for item in data:
        pred = clf.classify(item["text"])["category"]
        if pred == item["label"]:
            correct += 1
        else:
            wrong.append({"text": item["text"], "expected": item["label"], "got": pred})
    return {"accuracy": round(correct / len(data), 3), "n": len(data), "errors": wrong}


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    train()
    print("Model saved to", MODEL_PATH)
