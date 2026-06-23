# AI Customer Support Agent - Project Documentation

## 🚀 Overview
The **AI Customer Support Agent** is a professional-grade Proof of Concept (POC) designed for businesses to automate customer interactions using **Retrieval Augmented Generation (RAG)**. It allows companies to upload their proprietary documents (PDFs, FAQs, policies) and have an AI agent provide 100% grounded answers to customer queries, with an automated human escalation path.

---

## 💻 Frontend UI Deep Dive

### 1. Storefront Landing Page (`/`)
The primary entry point for customers. It features:
- **Zenith.SaaS Branding**: A modern, premium landing page design.
- **Interactive Testing Guide**: A step-by-step guide for evaluators to test the POC features.
- **Floating Chat Widget**: A smart, persistent chat bubble that provides instant AI support. It features a collapsible "AI Reasoning" section and clickable citation pills.

### 2. Admin Dashboard Layout (`/admin`)
A secure administrative area for managing the AI's knowledge and monitoring support sessions.

#### 📂 Knowledge Base Manager (`/admin/documents`)
- **Drag-and-Drop Indexing**: Easily upload documents to the AI's memory.
- **Document Management**: List, monitor, and delete indexed files.
- **Process Tracking**: Real-time feedback on document chunking and embedding.

#### 💬 Live Takeover Chat (`/admin/chats`)
- **Real-time Monitoring**: View all active and escalated chat sessions.
- **AI-Generated Summaries**: When a chat is escalated, the AI provides a 2-3 sentence summary of the entire conversation history to help the human agent take over quickly.
- **Direct Intervention**: Send manual human replies that appear instantly in the customer's chat widget.

---

## 🛠️ Technical Stack

### Frontend
- **Framework**: [Next.js](https://nextjs.org/) (React 18+)
- **Styling**: Vanilla CSS with modern Design Tokens (CSS Variables).
- **Icons**: Custom SVG icons and Lucide-inspired glyphs.
- **State Management**: React Hooks (useState, useEffect, useRef).

### Backend
- **Framework**: [FastAPI](https://fastapi.tiangolo.com/) (Python 3.10+)
- **Database**: [SQLAlchemy](https://www.sqlalchemy.org/) with SQLite (Session & Ticket storage).
- **Vector Store**: [ChromaDB](https://www.trychroma.com/) (Local persistent vector database).
- **Asynchronous Processing**: Python's `asyncio` for non-blocking API operations.

### AI & RAG Infrastructure
- **LLM Engine**: [Groq](https://groq.com/) with **Llama 3.1 8b/70b** (Ultra-fast inference).
- **Embeddings**: [SentenceTransformers](https://sbert.net/) (`all-MiniLM-L6-v2`) for local, high-speed vector generation.
- **Retrieval Logic**: Multi-stage RAG with:
    - Semantic Similarity Search.
    - Contextual Grounding (Chain of Thought).
    - Confidence Score Evaluation.

---

## 🏃 How to Run the Project

### Prerequisites
- Python 3.10 or higher
- Node.js 18 or higher
- Groq API Key (Set in `backend/.env`)

### 1. Start the Backend API
Navigate to the `backend` directory and run:
```bash
cd backend
# Install dependencies
pip install -r requirements.txt
# Launch server
uvicorn app.main:app --reload --port 8000
```

### 2. Start the Frontend App
Navigate to the `frontend` directory and run:
```bash
cd frontend
# Install dependencies
npm install
# Launch dev server
npm run dev
```

### 3. Access the Application
- **Customer Storefront**: [http://localhost:3000](http://localhost:3000)
- **Admin Dashboard**: [http://localhost:3000/admin](http://localhost:3000/admin)
- **API Documentation**: [http://localhost:8000/docs](http://localhost:8000/docs)
