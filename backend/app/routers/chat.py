import uuid
import json
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import List, Optional

from app.core.database import get_db
from app.models.database_models import ChatSession, ChatMessage, EscalationTicket
from app.services.agent_service import agent_service

router = APIRouter(prefix="/chat", tags=["chat"])

class MessageCreate(BaseModel):
    session_id: str
    message: str

class SessionResponse(BaseModel):
    session_id: str
    status: str

@router.post("/session", response_model=SessionResponse)
def create_session(db: Session = Depends(get_db)):
    """Creates a new unique chat session."""
    session_id = str(uuid.uuid4())
    session = ChatSession(id=session_id, status="active")
    db.add(session)
    db.commit()
    db.refresh(session)
    return {"session_id": session.id, "status": session.status}

@router.post("/message")
def send_message(payload: MessageCreate, db: Session = Depends(get_db)):
    """Sends a customer message to the RAG Agent and returns the response."""
    session = db.query(ChatSession).filter(ChatSession.id == payload.session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found.")
        
    if session.status == "escalated":
        # If already escalated, we still save the message, but do not invoke LLM.
        # This allows human testing takeover log updates.
        customer_msg = ChatMessage(
            session_id=payload.session_id,
            sender="customer",
            content=payload.message
        )
        db.add(customer_msg)
        db.commit()
        
        return {
            "answer": "A human agent has been notified. They will reply shortly.",
            "confidence_score": 1.0,
            "citations": [],
            "escalate_to_human": True,
            "reason": "already_escalated"
        }
        
    # Process through RAG Agent
    response = agent_service.answer_question(db, payload.session_id, payload.message)
    return response

@router.get("/history/{session_id}")
def get_chat_history(session_id: str, db: Session = Depends(get_db)):
    """Fetches full chat history for a session."""
    session = db.query(ChatSession).filter(ChatSession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found.")
        
    messages = (
        db.query(ChatMessage)
        .filter(ChatMessage.session_id == session_id)
        .order_by(ChatMessage.timestamp.asc())
        .all()
    )
    
    formatted_messages = []
    for msg in messages:
        content_parsed = msg.content
        citations_parsed = []
        confidence_parsed = msg.confidence_score
        
        if msg.sender == "ai":
            try:
                js = json.loads(msg.content)
                content_parsed = js.get("answer", msg.content)
                citations_parsed = js.get("citations", [])
                confidence_parsed = js.get("confidence_score", msg.confidence_score)
            except Exception:
                # Fallback if db stored raw string
                pass
                
        formatted_messages.append({
            "id": msg.id,
            "sender": msg.sender,
            "content": content_parsed,
            "timestamp": msg.timestamp,
            "confidence_score": confidence_parsed,
            "citations": citations_parsed
        })
        
    return {
        "session_id": session_id,
        "status": session.status,
        "messages": formatted_messages
    }

@router.post("/escalate/{session_id}")
def escalate_session(session_id: str, db: Session = Depends(get_db)):
    """Manually flags a chat session for human escalation."""
    session = db.query(ChatSession).filter(ChatSession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found.")
        
    session.status = "escalated"
    
    # Check if a pending ticket already exists
    existing_ticket = (
        db.query(EscalationTicket)
        .filter(EscalationTicket.session_id == session_id)
        .filter(EscalationTicket.status == "pending")
        .first()
    )
    if not existing_ticket:
        ticket = EscalationTicket(
            session_id=session_id,
            status="pending",
            reason="user_request"
        )
        db.add(ticket)
        
    db.commit()
    return {"detail": "Session successfully escalated to human agents."}
