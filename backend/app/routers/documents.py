import os
import shutil
from fastapi import APIRouter, Depends, UploadFile, File, HTTPException
from sqlalchemy.orm import Session
from typing import List

from app.core.database import get_db
from app.models.database_models import DocumentMetadata
from app.services.rag_service import rag_service

router = APIRouter(prefix="/documents", tags=["documents"])

UPLOAD_DIR = "./uploads"
os.makedirs(UPLOAD_DIR, exist_ok=True)

@router.post("/upload")
async def upload_document(file: UploadFile = File(...), db: Session = Depends(get_db)):
    """Uploads a PDF or text file, chunks it, embeds it, and stores metadata."""
    file_extension = os.path.splitext(file.filename)[1].lower()
    if file_extension not in [".pdf", ".txt", ".md"]:
        raise HTTPException(
            status_code=400, 
            detail="Only PDF, TXT, or MD files are supported."
        )

    # Check if file with same name already exists
    existing_doc = db.query(DocumentMetadata).filter(DocumentMetadata.filename == file.filename).first()
    if existing_doc:
        raise HTTPException(
            status_code=400,
            detail="A document with this filename already exists. Please delete it first."
        )

    # Save file to disk
    file_path = os.path.join(UPLOAD_DIR, file.filename)
    try:
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to save file to disk: {str(e)}"
        )

    # Create DB Record in processing state
    doc_record = DocumentMetadata(
        filename=file.filename,
        file_path=file_path,
        file_type=file_extension,
        status="processing"
    )
    db.add(doc_record)
    db.commit()
    db.refresh(doc_record)

    try:
        # Index document in ChromaDB
        char_count = rag_service.index_document(file_path, file.filename)
        
        # Update metadata
        doc_record.status = "ready"
        doc_record.char_count = char_count
        db.commit()
        
        return {
            "id": doc_record.id,
            "filename": doc_record.filename,
            "char_count": char_count,
            "status": "ready"
        }
    except Exception as e:
        # Update metadata to error state
        doc_record.status = "error"
        db.commit()
        # Clean up file on failure
        if os.path.exists(file_path):
            os.remove(file_path)
            
        raise HTTPException(
            status_code=500,
            detail=f"Failed to parse and index document: {str(e)}"
        )

@router.get("/")
def list_documents(db: Session = Depends(get_db)):
    """Lists all uploaded documents and their statuses."""
    docs = db.query(DocumentMetadata).order_by(DocumentMetadata.uploaded_at.desc()).all()
    return [
        {
            "id": doc.id,
            "filename": doc.filename,
            "file_type": doc.file_type,
            "uploaded_at": doc.uploaded_at,
            "status": doc.status,
            "char_count": doc.char_count
        }
        for doc in docs
    ]

@router.delete("/{doc_id}")
def delete_document(doc_id: int, db: Session = Depends(get_db)):
    """Deletes a document from vector store, SQLite, and disk."""
    doc = db.query(DocumentMetadata).filter(DocumentMetadata.id == doc_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")

    # Remove from ChromaDB
    try:
        rag_service.delete_document(doc.filename)
    except Exception as e:
        # ChromaDB delete might fail or file was never indexed properly; log it and proceed
        print(f"Error removing from vector DB: {str(e)}")

    # Remove from disk
    if os.path.exists(doc.file_path):
        try:
            os.remove(doc.file_path)
        except Exception as e:
            print(f"Error removing file from disk: {str(e)}")

    # Delete SQLite metadata record
    db.delete(doc)
    db.commit()

    return {"detail": f"Document '{doc.filename}' deleted successfully."}
