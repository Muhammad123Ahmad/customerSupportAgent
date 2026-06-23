import os
import re
from typing import List, Dict, Any
import chromadb
from chromadb.utils import embedding_functions
from pypdf import PdfReader
from app.core.config import settings

class RAGService:
    def __init__(self):
        # Initialize persistent ChromaDB client
        os.makedirs(settings.CHROMA_DB_PATH, exist_ok=True)
        self.chroma_client = chromadb.PersistentClient(path=settings.CHROMA_DB_PATH)
        
        # Initialize local SentenceTransformers embedding function
        self.embedding_function = embedding_functions.SentenceTransformerEmbeddingFunction(
            model_name=settings.EMBEDDING_MODEL_NAME
        )
        
        # Get or create the vector collection
        self.collection = self.chroma_client.get_or_create_collection(
            name="kb_collection",
            embedding_function=self.embedding_function
        )

    def extract_text_from_file(self, file_path: str) -> str:
        """Extracts text content from PDF or text/markdown files."""
        _, file_extension = os.path.splitext(file_path.lower())
        
        if file_extension == ".pdf":
            reader = PdfReader(file_path)
            text_parts = []
            for i, page in enumerate(reader.pages):
                page_text = page.extract_text()
                if page_text:
                    text_parts.append(f"--- Page {i + 1} ---\n{page_text}")
            return "\n".join(text_parts)
            
        elif file_extension in [".txt", ".md", ".csv", ".json"]:
            with open(file_path, "r", encoding="utf-8", errors="ignore") as f:
                return f.read()
        else:
            raise ValueError(f"Unsupported file type: {file_extension}")

    def chunk_text(self, text: str, chunk_size: int = 1000, chunk_overlap: int = 200) -> List[Dict[str, Any]]:
        """
        Chunks text while trying to preserve paragraphs and sentence boundaries.
        Returns a list of dictionaries with text and page metadata.
        """
        chunks = []
        
        # Track page numbers for PDFs
        page_pattern = re.compile(r"--- Page (\d+) ---")
        current_page = 1
        
        # Split text into paragraphs first
        paragraphs = text.split("\n\n")
        
        current_chunk = ""
        current_chunk_pages = set([current_page])
        
        for para in paragraphs:
            # Check if this paragraph contains page markers
            page_match = page_pattern.findall(para)
            if page_match:
                current_page = int(page_match[-1])
                
            # Clean paragraph
            para_clean = page_pattern.sub("", para).strip()
            if not para_clean:
                continue
                
            if len(current_chunk) + len(para_clean) < chunk_size:
                current_chunk += "\n\n" + para_clean if current_chunk else para_clean
                current_chunk_pages.add(current_page)
            else:
                if current_chunk:
                    chunks.append({
                        "text": current_chunk.strip(),
                        "pages": sorted(list(current_chunk_pages))
                    })
                
                # Start new chunk
                # Overlap: prepend a part of the paragraph if it's too large,
                # or just start fresh
                current_chunk = para_clean
                current_chunk_pages = {current_page}
                
        # Append remaining text
        if current_chunk:
            chunks.append({
                "text": current_chunk.strip(),
                "pages": sorted(list(current_chunk_pages))
            })
            
        return chunks

    def index_document(self, file_path: str, filename: str) -> int:
        """
        Extracts, chunks, and indexes a file into ChromaDB.
        Returns character count of the indexed document.
        """
        text = self.extract_text_from_file(file_path)
        char_count = len(text)
        chunks = self.chunk_text(text)
        
        if not chunks:
            return 0
            
        ids = []
        documents = []
        metadatas = []
        
        for idx, chunk in enumerate(chunks):
            chunk_id = f"{filename}_chunk_{idx}"
            ids.append(chunk_id)
            documents.append(chunk["text"])
            metadatas.append({
                "source": filename,
                "pages": ",".join(map(str, chunk["pages"])),
                "chunk_index": idx
            })
            
        # Index chunks in batches if there are many
        batch_size = 100
        for i in range(0, len(ids), batch_size):
            self.collection.add(
                ids=ids[i:i+batch_size],
                documents=documents[i:i+batch_size],
                metadatas=metadatas[i:i+batch_size]
            )
            
        return char_count

    def search_kb(self, query: str, n_results: int = None) -> List[Dict[str, Any]]:
        """
        Searches the knowledge base collection for relevant context chunks.
        """
        if n_results is None:
            n_results = settings.CHUNKS_TO_RETRIEVE
            
        # Query ChromaDB collection
        results = self.collection.query(
            query_texts=[query],
            n_results=n_results
        )
        
        formatted_results = []
        
        if not results or not results["documents"] or not results["documents"][0]:
            return formatted_results
            
        documents = results["documents"][0]
        metadatas = results["metadatas"][0]
        distances = results["distances"][0] if "distances" in results else [0.0] * len(documents)
        ids = results["ids"][0]
        
        for doc, meta, dist, doc_id in zip(documents, metadatas, distances, ids):
            # Convert vector distance to similarity score
            # Euclidean distance for normalized embeddings is typically 0 to 2
            # Similarity can be estimated as 1 - distance/2
            similarity = max(0.0, 1.0 - (dist / 2.0))
            
            formatted_results.append({
                "id": doc_id,
                "text": doc,
                "source": meta.get("source", "unknown"),
                "pages": meta.get("pages", ""),
                "similarity": similarity
            })
            
        return formatted_results

    def delete_document(self, filename: str):
        """Deletes all vector store entries for a specific filename."""
        self.collection.delete(
            where={"source": filename}
        )

# Instantiate single global service instance
rag_service = RAGService()
