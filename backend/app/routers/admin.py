from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import List

from app.core.database import get_db
from app.models.database_models import ChatSession, ChatMessage, DocumentMetadata, EscalationTicket

router = APIRouter(prefix="/admin", tags=["admin"])

class HumanMessageCreate(BaseModel):
    content: str

@router.get("/stats")
def get_stats(db: Session = Depends(get_db)):
    """Fetches high-level metrics for the Admin Dashboard."""
    total_docs = db.query(DocumentMetadata).count()
    total_sessions = db.query(ChatSession).count()
    active_sessions = db.query(ChatSession).filter(ChatSession.status == "active").count()
    escalated_sessions = db.query(ChatSession).filter(ChatSession.status == "escalated").count()
    total_msgs = db.query(ChatMessage).count()
    
    return {
        "total_documents": total_docs,
        "total_sessions": total_sessions,
        "active_sessions": active_sessions,
        "escalated_sessions": escalated_sessions,
        "total_messages": total_msgs
    }

@router.get("/tickets")
def list_escalations(db: Session = Depends(get_db)):
    """Lists all pending escalation tickets."""
    tickets = (
        db.query(EscalationTicket)
        .filter(EscalationTicket.status == "pending")
        .order_by(EscalationTicket.created_at.desc())
        .all()
    )
    
    formatted_tickets = []
    for ticket in tickets:
        # Get last user message in the session for preview
        last_msg = (
            db.query(ChatMessage)
            .filter(ChatMessage.session_id == ticket.session_id)
            .filter(ChatMessage.sender == "customer")
            .order_by(ChatMessage.timestamp.desc())
            .first()
        )
        preview_text = last_msg.content if last_msg else "No customer message yet"
        
        formatted_tickets.append({
            "id": ticket.id,
            "session_id": ticket.session_id,
            "created_at": ticket.created_at,
            "status": ticket.status,
            "reason": ticket.reason,
            "preview": preview_text,
            "summary": ticket.summary
        })
        
    return formatted_tickets

@router.post("/tickets/{ticket_id}/resolve")
def resolve_ticket(ticket_id: int, db: Session = Depends(get_db)):
    """Resolves an escalation ticket and resets the session status to active."""
    ticket = db.query(EscalationTicket).filter(EscalationTicket.id == ticket_id).first()
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found.")
        
    ticket.status = "resolved"
    
    # Set the associated session back to active
    session = db.query(ChatSession).filter(ChatSession.id == ticket.session_id).first()
    if session:
        session.status = "active"
        
    db.commit()
    return {"detail": f"Ticket #{ticket_id} resolved successfully."}

@router.post("/takeover/{session_id}/message")
def takeover_send_message(session_id: str, payload: HumanMessageCreate, db: Session = Depends(get_db)):
    """Allows a human administrator to send a message to the chat session."""
    session = db.query(ChatSession).filter(ChatSession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found.")
        
    # Create and save human agent's message
    human_msg = ChatMessage(
        session_id=session_id,
        sender="human",
        content=payload.content
    )
    db.add(human_msg)
    db.commit()
    
    return {
        "id": human_msg.id,
        "sender": "human",
        "content": human_msg.content,
        "timestamp": human_msg.timestamp
    }
