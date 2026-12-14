<div align="center">

# 🏧 SmartServe AI

### Intelligent incident triage & support copilot for ATM and self-service terminals

**RAG with cited sources &nbsp;·&nbsp; NLP incident classifier &nbsp;·&nbsp; Human-approved ticketing &nbsp;·&nbsp; Microservice architecture**

![Python](https://img.shields.io/badge/Python-FastAPI-3776AB?style=for-the-badge&logo=python&logoColor=white)
![Node](https://img.shields.io/badge/Node.js-Express-339933?style=for-the-badge&logo=node.js&logoColor=white)
![React](https://img.shields.io/badge/React-Vite-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![NLP](https://img.shields.io/badge/NLP-scikit--learn-F7931E?style=for-the-badge&logo=scikitlearn&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-003B57?style=for-the-badge&logo=sqlite&logoColor=white)
![OpenAPI](https://img.shields.io/badge/OpenAPI-Copilot%20Studio%20ready-85EA2D?style=for-the-badge&logo=swagger&logoColor=black)

[Overview](#-overview) · [Architecture](#-architecture) · [How it works](#-how-it-works) · [Evaluation](#-evaluation) · [API](#-api-reference) · [Get started](#-getting-started) · [Copilot Studio](#-copilot-studio-integration)

</div>

---

## 🎯 Overview

Operators handling terminal incidents (cash dispensing faults, receipt printer errors, connectivity loss, card reader failures) must identify the incident type, find the right procedure in a maintenance manual, judge urgency, and raise a ticket. **SmartServe AI automates the first three steps and prepares the fourth for human approval.**

From one plain-English message, the platform:

| | Step | What happens |
|---|---|---|
| 🧠 | **Understand** | A trained NLP classifier labels the incident across 5 categories |
| 🔎 | **Retrieve** | TF-IDF cosine similarity finds the most relevant manual sections |
| 📄 | **Answer with sources** | Returns the procedure plus the exact document and section it came from |
| 🛑 | **Refuse when unsure** | Below the confidence threshold it declines instead of guessing |
| 🚦 | **Prioritise** | Category defaults plus keyword escalation (Low → Critical) |
| 🎫 | **Ticket** | Creates a ticket in `Pending review`; an engineer must approve it |

The knowledge base is synthetic (5 manuals, 20 sections) and incidents are simulated. There is no integration with real terminals or banking systems.

### ▶️ Example

> **Input:** *"Our ATM has reported a receipt printing failure. Help me understand the issue and create a support ticket."*

| Field | Value |
|---|---|
| Category | Receipt printing (classifier confidence 0.92) |
| Source | Receipt Printer Support Manual › *Receipt Not Printing Error P-310* |
| Retrieval score | 0.23 (threshold 0.12) |
| Priority | Medium |
| Ticket | `SS-1001` · status `Pending review` |

An out-of-scope input such as *"How do I bake a chocolate cake?"* scores below the threshold: the system returns a fallback message, cites nothing, and creates no ticket.

<!-- Screenshots: add docs/chat.png, docs/tickets.png, docs/dashboard.png then replace this line with:
<p align="center">
  <img src="docs/chat.png" width="32%"/> <img src="docs/tickets.png" width="32%"/> <img src="docs/dashboard.png" width="32%"/>
</p>
-->

---

## ✨ Key features

- 📄 **Source-grounded answers.** Every answer lists its manual, section and match score.
- 🛑 **Confidence threshold with safe fallback.** Out-of-scope questions are refused, not hallucinated.
- 🧑‍⚖️ **Human-in-the-loop approval.** Tickets start as `Pending review`; the API enforces a state machine so approval cannot be skipped.
- 🚦 **Hybrid priority engine.** ML category combined with keyword escalation (for example, a skimming device is `Critical`).
- 🧾 **Audit trail.** Every status and priority change is recorded with a timestamp.
- 🔌 **Pluggable LLM.** Works offline with extractive answers; optionally generates fluent answers with Gemini, restricted to retrieved context.
- 🧪 **Reproducible evaluation.** Retrieval, refusal and classifier metrics from a single command.
- 🛡️ **Engineering hygiene.** Input validation on both services, structured JSON logging, consistent error responses, environment-based secrets, automated API tests.
- 🤖 **Low-code ready.** An OpenAPI definition lets a Copilot Studio agent call the same workflow.

---

## 🏗️ Architecture

```mermaid
flowchart LR
    U[Operator] --> F[React UI<br/>Chat, Tickets, Dashboard]
    CS[Copilot Studio agent] -->|OpenAPI custom connector| N
    F -->|REST| N[Node.js / Express<br/>Ticket service + API gateway]
    N -->|POST /ask| P[Python / FastAPI<br/>AI service]
    N <--> DB[(SQLite<br/>tickets + audit events)]
    P --> C[Incident classifier<br/>TF-IDF + Logistic Regression]
    P --> R[Retriever<br/>TF-IDF + cosine similarity]
    R --> K[(Knowledge base<br/>5 manuals, 20 sections)]
    P -.optional.-> L[LLM: Gemini API]
```

| Service | Stack | Responsibility |
|---|---|---|
| 🖥️ `frontend` | React 18, Vite, Recharts | Chat with cited sources, engineer review queue, statistics dashboard |
| 🎫 `ticket-service` | Node.js, Express, better-sqlite3 | REST API, validation, ticket state machine, audit trail, stats, gateway to the AI service |
| 🧠 `ai-service` | Python, FastAPI, scikit-learn | Classification, retrieval, grounded answers, confidence fallback |

The two backend services are separate processes that communicate over HTTP, so each can be changed, deployed or scaled independently. The Node service is the only public API surface.

---

## ⚙️ How it works

### 📚 Knowledge base and chunking
Manuals are Markdown files in `data/manuals/`. Each file is split on `##` headings, so one chunk is one self-contained procedure carrying its document title, section heading and body. This makes citations exact.

### 🔎 Retrieval
`rag.py` builds a `TfidfVectorizer` index (unigrams and bigrams, English stop words removed, sublinear term frequency). Section headings are repeated in the indexed text so titles carry extra weight. Queries are vectorised identically and ranked by cosine similarity. The `Retriever` exposes one method, `search(query, k)`, so the backend can be swapped for dense embeddings without changing callers.

### 🛑 Grounding and fallback
If the top retrieval score is below `MIN_RETRIEVAL_SCORE` (default `0.12`), the service returns `answered: false`, no sources and a refusal message. Only sources above the threshold are ever returned.

### 💬 Answer generation
- **Extractive (default):** returns the best-matching section with its citation. No external dependency.
- **LLM (optional):** with `GEMINI_API_KEY` set, retrieved sections are sent to Gemini with an instruction to answer only from the supplied context, or reply `INSUFFICIENT_CONTEXT`. Any API failure falls back to the extractive answer.

### 🧠 Incident classification
`classifier.py` trains a scikit-learn pipeline (`TfidfVectorizer` with 1 to 2-grams, then `LogisticRegression`) on 400 synthetic incident texts generated from templates in `train_data.py` (80 per class). Classes: `cash_dispensing`, `receipt_printing`, `network_connectivity`, `card_reader`, `software_display`. The model is trained on first start and cached as `model.joblib`.

### 🚦 Priority engine

| Rule | Priority |
|---|---|
| Text contains `skimming`, `fewer notes`, `debited`, `suspicious`, `security` | 🔴 Critical |
| Text contains `jam`, `all atms`, `vpn`, `certificate`, `stuck`, `swallowed`, `captured`, `update failed` | 🟠 High |
| Otherwise | Category default (cash and network: High; others: Medium) |

### 🎫 Ticket workflow
The ticket service enforces a state machine. Invalid transitions return `400`; approving a non-pending ticket returns `409`.

```mermaid
stateDiagram-v2
    [*] --> PendingReview: ticket created
    PendingReview --> Approved: engineer approves
    PendingReview --> Rejected: engineer rejects
    Approved --> InProgress
    Approved --> Resolved
    InProgress --> Resolved
    Resolved --> [*]
    Rejected --> [*]
```

Each change is written to a `ticket_events` table. Ticket IDs are sequential (`SS-1001`, `SS-1002`, …).

---

## 🧠 Key design decisions

| Decision | Rationale |
|---|---|
| **RAG instead of fine-tuning** | Manuals change often. RAG updates by editing a file, produces citations, and needs no training run. |
| **TF-IDF retrieval first** | No model download, millisecond latency, fully explainable scores. The `Retriever` interface is small so dense embeddings can replace it. |
| **Trained classifier instead of an LLM call** | Fast, deterministic, measurable (96% on held-out phrasings) and free per request. |
| **Refuse below a confidence threshold** | In support, a confident wrong answer is worse than no answer. |
| **Human approval on tickets** | The AI recommends and a person decides, which matters for anything involving cash or security. |
| **Section-level chunking** | Each manual section is one self-contained procedure, so chunks map directly to citations. |
| **Node for workflow, Python for AI** | Each runtime does what it is best at, and the services deploy independently. |

---

## 📊 Evaluation

Reproduce with `cd ai-service && python evaluate.py`.

**Datasets:** 40 answerable questions (2 per manual section, all 20 sections) and 6 out-of-scope questions in `eval/questions.json`; 25 held-out incident phrasings, not present in the training templates, in `eval/classifier_test.json`.

| Metric | Result |
|---|---|
| 🎯 Retrieval Hit@1 (correct section ranked first) | **100%** (40/40) |
| 🎯 Retrieval Recall@3 (correct section in top 3) | **100%** (40/40) |
| Retrieval Precision@3 | 33.3% (the maximum possible: one relevant section per question) |
| ✅ Over-refusal rate (valid questions refused) | **0%** (0/40) |
| 🛑 Unsupported-answer rate (out-of-scope answered) | **16.7%** (1/6) |
| ⚡ Retrieval latency (average, p95) | **0.6 ms**, 0.8 ms |
| 🧠 Incident classifier accuracy (held-out) | **96%** (24/25) |

**Findings and limitations**
- Questions and manuals share an author, so retrieval scores are likely optimistic; independently written questions would give a more reliable estimate.
- The single unsupported answer is a lexical false positive: *"What is the best programming language for games?"* matched *"Display Shows Wrong Language or Blank Screen"* on the word "language". TF-IDF matches words, not meaning, which is the main motivation for the embedding-based retriever on the roadmap.
- The weakest correct match scored 0.126, close to the 0.12 threshold. The threshold was fixed before evaluation and not tuned on the test set.
- The one classifier error (*"machine cannot connect to the bank server"* → `card_reader`) reflects the limited vocabulary of template-generated training data.

---

## 🔌 API reference

<details open>
<summary><b>Ticket service</b> · port 3001</summary>

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/chat` | Body `{ "text": string, "create_ticket": boolean }`. Returns answer, category, priority, sources and optionally a ticket |
| `POST` | `/api/tickets` | Create a ticket (`category`, `description`, optional `priority`) |
| `GET` | `/api/tickets` | List tickets, filter with `?status=` and `?category=` |
| `GET` | `/api/tickets/:id` | Ticket details with event history |
| `PATCH` | `/api/tickets/:id` | Update status, priority or assignee (transition rules enforced) |
| `POST` | `/api/tickets/:id/approve` | Approval gate: `Pending review` → `Approved` |
| `GET` | `/api/stats` | Totals, counts by category, status and priority, average resolution time |
| `GET` | `/health` | Liveness check |

</details>

<details>
<summary><b>AI service</b> · port 8000</summary>

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/ask` | Full pipeline: classify, retrieve, answer. Interactive docs at `/docs` |
| `POST` | `/classify` | Incident classification only |
| `GET` | `/health` | Liveness, chunk count, LLM status |

</details>

Errors share one JSON shape: `{ "error": string, "details"?: string[] }`. Inputs are validated on both services, and the gateway returns `502` when the AI service is unreachable.

---

## 🚀 Getting started

**Requirements:** Python 3.10+, Node.js 18+, npm. Run each service in its own terminal.

```bash
# 1️⃣ AI service → http://localhost:8000
cd ai-service
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --port 8000
```

```bash
# 2️⃣ Ticket service → http://localhost:3001
cd ticket-service
npm install
npm start
```

```bash
# 3️⃣ Frontend → http://localhost:5173
cd frontend
npm install
npm run dev
```

The frontend dev server proxies `/api` to `http://localhost:3001`.

**Tests**
```bash
cd ticket-service && npm test        # validation, approval gate, state machine, stats
cd ai-service && python evaluate.py  # retrieval and classifier evaluation
```

<details>
<summary><b>Configuration</b></summary>

| Variable | Service | Default | Purpose |
|---|---|---|---|
| `GEMINI_API_KEY` | ai-service | unset | Enables LLM answer generation |
| `GEMINI_MODEL` | ai-service | `gemini-2.0-flash` | Model used for generation |
| `MIN_RETRIEVAL_SCORE` | ai-service | `0.12` | Confidence threshold for fallback |
| `AI_SERVICE_URL` | ticket-service | `http://localhost:8000` | Location of the AI service |
| `DB_PATH` | ticket-service | `./tickets.db` | SQLite file (`:memory:` for tests) |
| `PORT` | ticket-service | `3001` | HTTP port |
| `VITE_API_URL` | frontend | empty | API base URL for production builds |

</details>

---

## 🤖 Copilot Studio integration

`ticket-service/openapi.yaml` is an OpenAPI 2.0 definition of the API (`AskSupportAssistant`, `CreateTicket`, `GetTicket`, `ListTickets`). Import it as a Power Platform custom connector and a Copilot Studio agent uses the same knowledge base and ticket workflow as the web app, rather than a separate chatbot. Setup steps, agent instructions and test prompts: [`docs/COPILOT_STUDIO.md`](docs/COPILOT_STUDIO.md).

---

## 📁 Project structure

```
smartserve-ai/
├── ai-service/
│   ├── main.py              # FastAPI app: /ask, /classify, /health
│   ├── rag.py               # chunking and TF-IDF retrieval
│   ├── classifier.py        # incident classifier and priority rules
│   ├── train_data.py        # synthetic training data generator
│   ├── evaluate.py          # evaluation harness
│   └── eval/                # question sets and results
├── ticket-service/
│   ├── server.js            # REST API, state machine, gateway
│   ├── server.test.js       # API tests (node:test)
│   └── openapi.yaml         # connector definition
├── frontend/                # React + Vite + Recharts
├── data/manuals/            # knowledge base (Markdown)
└── docs/COPILOT_STUDIO.md
```

---

## ⚠️ Known limitations

- The knowledge base is 5 synthetic manuals (20 sections); it demonstrates the pipeline and does not cover real products.
- Retrieval is lexical, so it can be misled by shared words and does not recognise unseen synonyms.
- The classifier is trained on template-generated data, not real incident logs.
- No authentication or role-based access; the approver is a fixed placeholder, so the service is not production-hardened.
- LLM answers, when enabled, are constrained by prompt but not independently fact-checked.
- SQLite suits a single instance; a multi-instance deployment needs PostgreSQL or similar.

---

## 🗺️ Roadmap

- [ ] Sentence embeddings + ChromaDB, re-running the same evaluation to measure the gain
- [ ] Hybrid retrieval (BM25 + dense) with a re-ranker
- [ ] PDF ingestion endpoint for new manuals
- [ ] Authentication and role-based access (operator vs engineer)
- [ ] Larger, independently written evaluation set
- [ ] Docker Compose and cloud deployment

---

<div align="center">

**Author:** Vrushali &nbsp;·&nbsp; [LinkedIn](https://www.linkedin.com/in/your-profile) &nbsp;·&nbsp; [GitHub](https://github.com/your-username)

*Python · Node.js · React · NLP · RAG · REST APIs · Microservices · Low-code (Copilot Studio)*

</div>
