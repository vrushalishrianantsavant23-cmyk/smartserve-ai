<div align="center">

# 🏧 SmartServe AI

### An AI-powered incident triage & support copilot for ATM and self-service terminals

**RAG with cited sources · NLP incident classifier · Human-approved ticketing · Microservice architecture**

![Python](https://img.shields.io/badge/Python-FastAPI-3776AB?logo=python&logoColor=white)
![Node](https://img.shields.io/badge/Node.js-Express-339933?logo=node.js&logoColor=white)
![React](https://img.shields.io/badge/React-Vite-61DAFB?logo=react&logoColor=black)
![ML](https://img.shields.io/badge/NLP-scikit--learn-F7931E?logo=scikitlearn&logoColor=white)
![DB](https://img.shields.io/badge/DB-SQLite-003B57?logo=sqlite&logoColor=white)
![Cost](https://img.shields.io/badge/Running%20cost-%240-brightgreen)

*Built as a one-day portfolio project, with fictional manuals and simulated incidents only. No real banking systems or ATM hardware are involved.*

</div>

---

## 🎯 The problem

A bank or retailer operating thousands of self-service terminals gets a constant stream of incidents: cash dispensing errors, receipt printer faults, terminals dropping offline, card reader failures. Today an operator has to:

1. work out *what kind* of problem it is,
2. dig through long maintenance manuals,
3. decide how urgent it is, and
4. manually raise a ticket.

That is slow, inconsistent, and easy to get wrong when a customer is waiting.

## 💡 The solution

SmartServe AI turns a plain-English description into a **classified, source-backed, ticketed incident**, and keeps a **human engineer in control** of every action.

```
"Our ATM has reported a receipt printing failure. Help me understand the issue and create a support ticket."
```

| Step | What SmartServe does |
|---|---|
| 1. Understand | NLP classifier labels the incident: **Receipt printing** (91.6% confidence) |
| 2. Retrieve | Searches the manuals and finds *Receipt Not Printing Error P-310* |
| 3. Answer | Returns operator steps **with the document and section cited** |
| 4. Prioritise | Assigns **Medium** priority (rule-based escalation for security or cash-loss keywords) |
| 5. Ticket | Opens **SS-1001** with status *Pending review* |
| 6. Human gate | A support engineer approves or rejects before anything moves forward |

If the knowledge base has no reliable answer (e.g. *"How do I bake a cake?"*), SmartServe **refuses to guess**, opens **no ticket**, and says so.

> 📸 **Screenshots / demo:** add `docs/demo.gif` and `docs/screenshot-*.png` here after running the app.

---

## 🏗️ Architecture

```mermaid
flowchart LR
    U[👤 Operator] --> F[React UI<br/>Chat · Tickets · Dashboard]
    CS[Copilot Studio agent<br/>low-code] -->|custom connector<br/>OpenAPI| N
    F -->|REST| N[Node.js / Express<br/>Ticket service + API gateway]
    N -->|POST /ask| P[Python / FastAPI<br/>AI service]
    N <--> DB[(SQLite<br/>tickets + audit trail)]
    P --> C[NLP classifier<br/>TF-IDF + Logistic Regression]
    P --> R[RAG retriever<br/>TF-IDF over manual sections]
    R --> K[(Fictional manuals<br/>5 documents · 20 sections)]
    P -.optional.-> L[LLM: Gemini free tier]
```

**Why two services?** The AI work (Python) and the business workflow (Node) scale, deploy and fail independently. This is the same split a real support platform would use, and it is what lets a low-code agent (Copilot Studio) call a clean REST surface.

### Technology map

| Layer | Technology | Responsibility |
|---|---|---|
| Frontend | **React 18 + Vite + Recharts** | Chat with cited sources, engineer review queue, live dashboard |
| API / workflow | **Node.js + Express + better-sqlite3** | REST tickets, validation, approval state machine, stats, AI gateway |
| AI service | **Python + FastAPI + scikit-learn** | Incident classification, retrieval, grounded answers, fallback |
| Persistence | **SQLite** | Tickets and an audit trail of every status change |
| Low-code | **Microsoft Copilot Studio** | Agent calling the ticket API via an OpenAPI custom connector |
| LLM *(optional)* | **Google Gemini free tier** | Fluent answers constrained to retrieved context |

---

## ✨ Features that go beyond "a chatbot"

- **📄 Source-grounded answers.** Every answer lists the manual and section it came from, with a match score.
- **🛑 Confidence threshold and safe fallback.** Below the retrieval threshold the system says *"I couldn't find reliable information"* instead of inventing something.
- **🧑‍⚖️ Human-in-the-loop.** AI creates tickets as *Pending review*. Only an engineer can approve. The API enforces a state machine, so a ticket **cannot skip approval** (covered by tests).
- **🎫 Ticket automation.** Auto-generated ID, category, description, priority, status and the relevant documentation, plus a full audit trail.
- **🚦 Hybrid priority engine.** ML category + keyword escalation (e.g. *skimming device* → **Critical**, *fewer notes than receipt* → **Critical**).
- **🧪 Measured, not claimed.** A reproducible evaluation harness with results below.
- **🔌 LLM optional.** Works fully offline with extractive answers. Add a free Gemini key and it generates fluent answers **restricted to retrieved context** (and replies `INSUFFICIENT_CONTEXT` if the context doesn't cover it).
- **🛡️ Engineering hygiene.** Input validation, structured JSON logging, error handling, keys via environment variables, automated API tests, OpenAPI spec.

---

## 📊 Evaluation results

Run it yourself: `cd ai-service && python evaluate.py`

| Metric | Result |
|---|---|
| Retrieval Hit@1 (correct section ranked first) | **100% (40/40)** |
| Retrieval Recall@3 (correct section in top 3) | **100% (40/40)** |
| Retrieval Precision@3 | 33.3% (the ceiling here: one relevant chunk per question) |
| Over-refusal rate (valid questions wrongly refused) | **0% (0/40)** |
| Unsupported-answer rate (out-of-scope questions answered) | **16.7% (1/6)** |
| Retrieval latency | **< 1 ms** average |
| Incident classifier accuracy (held-out phrasings) | **96% (24/25)** |

### 🔍 Honest reading of these numbers

I would rather you hear the caveats from me than discover them in the interview:

- **The test set is small and I wrote it myself**, the same person who wrote the manuals. A score of 100% Hit@1 on 40 questions is encouraging but **optimistic**. A fair test needs questions written by other people (a good next step: ask 5 friends for 10 questions each).
- **The 1 unsupported answer is a real, understood failure.** The question *"What is the best programming language for games?"* matched the section *"Display Shows Wrong Language…"* purely on the word **"language"**. This is the classic weakness of **lexical (TF-IDF) retrieval**: it matches words, not meaning. It is the main motivation for the roadmap item *"swap in semantic embeddings"*.
- **The confidence threshold (0.12) is tight.** The weakest correct match scored 0.126. I deliberately did **not** tune it against the test set, because that would be fitting the test.
- **The classifier miss** (*"machine cannot connect to the bank server"* → card reader) comes from limited, template-generated training data. Synthetic data is a known limitation.
- **Precision@3 is mathematically capped at 33.3%** here, since each question has exactly one correct section. It is reported for completeness, and Hit@1 / Recall@3 are the meaningful numbers.

---

## 🚀 Quick start (about 10 minutes)

**Prerequisites:** Python 3.10+, Node.js 18+ (20 or newer recommended), npm.

Open **three terminals** in the project folder.

**Terminal 1: Python AI service**
```bash
cd ai-service
python -m venv .venv
# Windows:   .venv\Scripts\activate
# Mac/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --port 8000
```

**Terminal 2: Node ticket service**
```bash
cd ticket-service
npm install
npm start          # runs on http://localhost:3001
```

**Terminal 3: React frontend**
```bash
cd frontend
npm install
npm run dev        # open http://localhost:5173
```

### Try the demo
1. Open **http://localhost:5173**
2. Click the first example chip (the receipt printer scenario) and watch SmartServe classify, cite sources and create **SS-1001**
3. Go to the **Tickets** tab and approve the ticket, then move it to *In progress* → *Resolved*
4. Open **Dashboard** to see categories and statuses update
5. Ask *"How do I bake a chocolate cake?"* and watch it **refuse to guess**

### Optional: enable the LLM (free)
Create a free API key in Google AI Studio, then before starting the Python service:
```bash
# Mac/Linux
export GEMINI_API_KEY="your-key"
# Windows (PowerShell)
$env:GEMINI_API_KEY="your-key"
```
Optionally set `GEMINI_MODEL` if the default model name has been retired (see Google's current model list). Never commit your key.

### Run the tests and evaluation
```bash
cd ticket-service && npm test            # API tests (validation, approval gate, state machine)
cd ai-service && python evaluate.py      # retrieval + classifier evaluation
```

---

## 🔌 API reference (Node ticket service, port 3001)

| Method | Endpoint | Purpose |
|---|---|---|
| `POST` | `/api/chat` | Send a problem description. Returns the answer, category, priority and sources, and optionally opens a ticket (`create_ticket: true`) |
| `POST` | `/api/tickets` | Create a ticket manually |
| `GET` | `/api/tickets?status=` | List tickets (filterable) |
| `GET` | `/api/tickets/:id` | Ticket details and audit trail |
| `PATCH` | `/api/tickets/:id` | Update status, priority or assignee (state machine enforced) |
| `POST` | `/api/tickets/:id/approve` | Human approval gate |
| `GET` | `/api/stats` | Dashboard statistics |

**Python AI service (port 8000):** `POST /ask`, `POST /classify`, `GET /health` (interactive docs at `/docs`).

**Ticket lifecycle:** `Pending review → Approved → In progress → Resolved` (or `Pending review → Rejected`). Illegal jumps return `400`.

---

## 🤖 Microsoft Copilot Studio agent (low-code layer)

The Node API ships with an **OpenAPI spec** (`ticket-service/openapi.yaml`) so a Copilot Studio agent can call it as a custom connector, using the **same** knowledge base and ticket workflow as the web app. The agent is a client of the platform, not a second duplicate chatbot.

👉 Step-by-step setup: [`docs/COPILOT_STUDIO.md`](docs/COPILOT_STUDIO.md)

> **Status note:** the REST API and OpenAPI contract are complete and tested. The Copilot Studio agent itself must be created in your own Microsoft tenant (it requires a Microsoft work/school account or trial), and the guide covers it end to end.

---

## 🧠 Key design decisions (and why)

| Decision | Reasoning |
|---|---|
| **RAG instead of fine-tuning** | Manuals change often. RAG updates by editing a file, gives citations, and needs no training cost. |
| **TF-IDF retrieval first** | Zero downloads, instant, explainable, and works anywhere. The `Retriever` interface is small so embeddings can be swapped in. |
| **Trained classifier instead of asking an LLM** | Fast, free, deterministic and measurable (96% on held-out phrasings). An LLM call per ticket would add cost and latency. |
| **Refuse below a confidence threshold** | In support, a confident wrong answer is worse than "I don't know". |
| **Human approval on tickets** | AI recommends, a person decides. This matters for anything touching cash or security. |
| **Section-level chunking** | Each manual section is a self-contained procedure, so chunks map cleanly to citations. |
| **Node for workflow, Python for AI** | Each ecosystem's strengths, and independent deployability. |

---

## ⚠️ Limitations (known and documented)

- Knowledge base is **5 fictional manuals / 20 sections**. It demonstrates the pipeline and does not cover real products.
- Retrieval is **lexical**, so it can be fooled by shared words (see the evaluation notes) and does not understand synonyms it hasn't seen.
- Classifier trained on **synthetic template data**, not real incident logs.
- No authentication or role-based access (the approver is a fixed placeholder). Not production-hardened.
- LLM answers (if enabled) are constrained by prompt, but not independently fact-checked.
- SQLite is fine for a demo, but a multi-instance deployment needs PostgreSQL or similar.

## 🗺️ Roadmap

- [ ] Swap TF-IDF for **sentence-transformers + ChromaDB** (semantic search) and re-run the same evaluation to quantify the gain
- [ ] Hybrid retrieval (BM25 + embeddings) with a re-ranker
- [ ] PDF manual upload and ingestion endpoint
- [ ] Authentication and roles (operator vs engineer)
- [ ] Power Automate flow: notify an engineer in Teams when a *Critical* ticket is created
- [ ] Larger evaluation set written by independent testers
- [ ] Docker Compose and cloud deployment (Render / Vercel)

---

## 📁 Project structure

```
smartserve-ai/
├── ai-service/            # Python · FastAPI
│   ├── main.py            # /ask /classify /health
│   ├── rag.py             # chunking + retrieval
│   ├── classifier.py      # TF-IDF + Logistic Regression, priority rules
│   ├── train_data.py      # synthetic incident data generator
│   ├── evaluate.py        # evaluation harness
│   └── eval/              # test questions + results
├── ticket-service/        # Node.js · Express · SQLite
│   ├── server.js          # REST API, approval workflow, gateway
│   ├── server.test.js     # automated API tests
│   └── openapi.yaml       # Copilot Studio custom connector contract
├── frontend/              # React · Vite · Recharts
├── data/manuals/          # fictional ATM / terminal manuals (markdown)
└── docs/COPILOT_STUDIO.md # low-code agent setup guide
```

## 🔒 Responsible use

All documents, incidents and tickets are **fictional**. The project never connects to real banking infrastructure or controls real ATM equipment. API keys are read from environment variables and are never committed.

---

<div align="center">

**Built by [Your Name]** · [LinkedIn](#) · [GitHub](#)

*Python · Node.js · React · NLP · RAG · REST APIs · Microservices · Low-code (Copilot Studio)*

</div>
