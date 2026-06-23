import os
import shutil
from sqlalchemy.orm import Session

from app.core.database import SessionLocal, engine, Base
from app.services.rag_service import rag_service
from app.services.agent_service import agent_service
from app.models.database_models import DocumentMetadata, ChatSession

# Create database tables if not exist
Base.metadata.create_all(bind=engine)

def main():
    print("=== AI Customer Support RAG Verification ===")
    
    # 1. Create a dummy test policy file
    test_filename = "test_store_policy.txt"
    test_filepath = os.path.join(".", test_filename)
    
    dummy_content = """
    Zenith Store Policies:
    
    1. Shipping Rates and Delivery Times
    Standard shipping takes 3 to 5 business days and costs $5.99.
    Express shipping takes 1 to 2 business days and costs $14.99.
    Free standard shipping is available for all orders over $75.00.
    
    2. Easy Returns and Exchange Policy
    Customers can return any purchase within 30 days of the order delivery date for a full refund.
    Products must be returned in their original packaging and unused condition.
    Return shipping is free if you use our pre-printed return label. Refund processing takes 5-7 business days.
    
    3. Custom Order Inquiries
    Custom engraved products or tailormade items are non-refundable and cannot be exchanged.
    """
    
    with open(test_filepath, "w", encoding="utf-8") as f:
        f.write(dummy_content)
    print(f"Created temporary mock policy file: {test_filename}")

    # Initialize DB session
    db = SessionLocal()
    
    try:
        # 2. Upload/Index document via RAG service
        print("\n--- Step 1: Chunking & Indexing in ChromaDB ---")
        
        # Clean up any existing metadata for this file to avoid conflicts
        existing_doc = db.query(DocumentMetadata).filter(DocumentMetadata.filename == test_filename).first()
        if existing_doc:
            db.delete(existing_doc)
            db.commit()
            rag_service.delete_document(test_filename)
            print("Cleared previous test document records.")
            
        doc_record = DocumentMetadata(
            filename=test_filename,
            file_path=test_filepath,
            file_type=".txt",
            status="processing"
        )
        db.add(doc_record)
        db.commit()
        
        char_count = rag_service.index_document(test_filepath, test_filename)
        doc_record.status = "ready"
        doc_record.char_count = char_count
        db.commit()
        print(f"Successfully indexed document! Size: {char_count} characters.")

        # 3. Test Vector Search
        print("\n--- Step 2: Testing Vector Search Retrieval ---")
        query = "how much does express shipping cost?"
        print(f"Query: '{query}'")
        search_results = rag_service.search_kb(query, n_results=2)
        
        for idx, res in enumerate(search_results):
            print(f"  Result #{idx + 1} (Score: {res['similarity']:.2f}) from {res['source']}:")
            print(f"  Content: {res['text'].strip()}")
            print("  ---")

        # 4. Test Agent Answering (RAG Flow)
        print("\n--- Step 3: Testing Agent Answer Generator ---")
        test_session_id = "test-verification-session"
        
        # Clean up existing test session if any
        existing_session = db.query(ChatSession).filter(ChatSession.id == test_session_id).first()
        if existing_session:
            db.delete(existing_session)
            db.commit()
            
        # Question that exists
        q_valid = "Is return shipping free?"
        print(f"Valid Question: '{q_valid}'")
        res_valid = agent_service.answer_question(db, test_session_id, q_valid)
        print("Agent Response JSON:")
        import pprint
        pprint.pprint(res_valid)
        
        # Question that is out of bounds (should trigger escalation)
        print("\n--- Step 4: Testing Out-of-Scope Answer Refusal & Escalation ---")
        q_invalid = "Do you have any jobs open in marketing?"
        print(f"Out-of-Scope Question: '{q_invalid}'")
        res_invalid = agent_service.answer_question(db, test_session_id, q_invalid)
        print("Agent Response JSON:")
        pprint.pprint(res_invalid)
        
    finally:
        # Clean up database records and files
        print("\n--- Step 5: Clean Up Test Records ---")
        doc = db.query(DocumentMetadata).filter(DocumentMetadata.filename == test_filename).first()
        if doc:
            db.delete(doc)
        sess = db.query(ChatSession).filter(ChatSession.id == test_session_id).first()
        if sess:
            db.delete(sess)
        db.commit()
        
        db.close()
        
        # Delete files
        try:
            rag_service.delete_document(test_filename)
            if os.path.exists(test_filepath):
                os.remove(test_filepath)
            print("Successfully cleaned up test files and DB entries.")
        except Exception as e:
            print(f"Error cleaning up files: {str(e)}")

if __name__ == "__main__":
    main()
