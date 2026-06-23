# AI Customer Support Agent

A professional-grade Proof of Concept (POC) for businesses to automate customer interactions using **Retrieval Augmented Generation (RAG)**.

## 🚀 Overview
The **AI Customer Support Agent** allows companies to upload proprietary documents (PDFs, FAQs, policies) and receive 100% grounded answers to customer queries, with an automated human escalation path.

## ✨ Key Features
- **Smart Chat Widget**: Persistent bubble with "AI Reasoning" transparency and clickable citations.
- **Knowledge Base Manager**: Admin tools for drag-and-drop document indexing and process tracking.
- **Live Takeover**: Real-time monitoring of sessions with AI-generated conversation summaries for human handoff.
- **High Performance**: Ultra-fast inference using Groq Llama 3.1.

## 🛠️ Tech Stack
- **Frontend**: Next.js (React), Vanilla CSS.
- **Backend**: FastAPI (Python), SQLAlchemy, SQLite.
- **AI Infrastructure**: ChromaDB (Vector Store), Groq (LLM Engine), SentenceTransformers (Embeddings).

## 🏃 Getting Started

### Prerequisites
- Python 3.10+
- Node.js 18+
- Groq API Key

### 1. Backend Setup
```bash
cd backend
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
# Create .env and add GROQ_API_KEY
uvicorn app.main:app --reload --port 8000
```

### 2. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```

### 3. Usage
- **Customer View**: [http://localhost:3000](http://localhost:3000)
- **Admin Dashboard**: [http://localhost:3000/admin](http://localhost:3000/admin)
- **API Docs**: [http://localhost:8000/docs](http://localhost:8000/docs)

## 📄 License
MIT
