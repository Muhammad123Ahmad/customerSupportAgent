import json
from typing import List, Dict, Any, Tuple
from groq import Groq
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.database_models import ChatMessage, ChatSession, EscalationTicket
from app.services.rag_service import rag_service

class AgentService:
    def __init__(self):
        # Initialize Groq client
        # It will throw an error if GROQ_API_KEY is empty, but we catch it gracefully on calls
        self.groq_api_key = settings.GROQ_API_KEY
        self.client = Groq(api_key=self.groq_api_key) if self.groq_api_key else None

    def _get_history(self, db: Session, session_id: str, limit: int = 6) -> List[Dict[str, str]]:
        """Retrieves conversation history from the database in LLM message format."""
        messages = (
            db.query(ChatMessage)
            .filter(ChatMessage.session_id == session_id)
            .order_by(ChatMessage.timestamp.asc())
            .limit(limit)
            .all()
        )
        
        formatted_history = []
        for msg in messages:
            role = "user" if msg.sender == "customer" else "assistant"
            # If assistant response was JSON, we only want the text answer for context
            content = msg.content
            if msg.sender == "ai":
                try:
                    js = json.loads(msg.content)
                    content = js.get("answer", msg.content)
                except Exception:
                    pass
            formatted_history.append({"role": role, "content": content})
        return formatted_history

    def answer_question(self, db: Session, session_id: str, question: str) -> Dict[str, Any]:
        """
        Retrieves context, constructs system prompt, calls Groq,
        evaluates confidence, parses sources, and returns a structured response.
        """
        # 1. Fetch Session from DB
        session = db.query(ChatSession).filter(ChatSession.id == session_id).first()
        if not session:
            # Auto create session
            session = ChatSession(id=session_id)
            db.add(session)
            db.commit()
            db.refresh(session)
            
        # 2. Retrieve context from Vector DB (RAG)
        context_chunks = rag_service.search_kb(question, n_results=settings.CHUNKS_TO_RETRIEVE)
        
        # Format context for prompt
        context_str = ""
        for i, chunk in enumerate(context_chunks):
            context_str += f"[Source document: {chunk['source']} | Pages: {chunk['pages']}]\n"
            context_str += f"Content: {chunk['text']}\n"
            context_str += f"Similarity Score: {chunk['similarity']:.2f}\n"
            context_str += "----------------------------------------\n"

        # 3. Create System Instructions
        system_instruction = f"""You are a professional, helpful, and highly accurate AI Customer Support Agent.
Your primary directive is to answer the customer's question based ONLY on the provided retrieved context.

--- RETRIEVED CONTEXT ---
{context_str or "No relevant document files have been uploaded yet."}
-------------------------

RULES FOR RESPONDING:
1. Groundedness: You must answer the customer's question using ONLY the retrieved context. Do NOT make up facts.
2. Refusal & Honesty: If the retrieved context does not contain the answer or is missing, set "confidence_score" < 0.5, "escalate_to_human" to true, and explain you cannot find the information.
3. Chain of Thought: Before answering, use the "thought" field to analyze the retrieved context and determine if it contains the answer.
4. Citations: List source documents and pages under "citations".
5. Output Format: You MUST reply in JSON format with the following schema:
{{
  "thought": "Analyze the context here to find the answer. Mention specifically which parts support your answer.",
  "answer": "Friendly markdown response.",
  "confidence_score": 0.95,
  "citations": ["filename (page X)"],
  "escalate_to_human": false,
  "reason": "Explain if escalating."
}}
"""

        # 4. Compile conversation history
        history = self._get_history(db, session_id)
        
        messages = [{"role": "system", "content": system_instruction}]
        messages.extend(history)
        messages.append({"role": "user", "content": question})

        # 5. Call LLM
        if not self.groq_api_key or not self.client:
            # Fallback if no API key is configured
            fallback_res = {
                "answer": "Welcome to our support! I cannot process your request because the Groq API key is not configured in the backend environment. Let me connect you with a human representative.",
                "confidence_score": 0.0,
                "citations": [],
                "escalate_to_human": True,
                "reason": "Groq API key missing"
            }
            self._handle_escalation_and_save(db, session_id, question, fallback_res)
            return fallback_res

        try:
            response = self.client.chat.completions.create(
                messages=messages,
                model=settings.GROQ_MODEL,
                response_format={"type": "json_object"},
                temperature=0.1,  # Low temperature for high precision/consistency
            )
            
            result_content = response.choices[0].message.content
            result_json = json.loads(result_content)
            
            # Post-process response to double check confidence score and escalation logic
            if result_json.get("confidence_score", 1.0) < settings.CONFIDENCE_THRESHOLD:
                result_json["escalate_to_human"] = True
                
            self._handle_escalation_and_save(db, session_id, question, result_json)
            return result_json
            
        except Exception as e:
            # Robust fallback on error
            error_res = {
                "answer": "I'm having trouble answering your question right now. Let me connect you to a human agent.",
                "confidence_score": 0.0,
                "citations": [],
                "escalate_to_human": True,
                "reason": f"System error: {str(e)}"
            }
            self._handle_escalation_and_save(db, session_id, question, error_res)
            return error_res

    def _generate_escalation_summary(self, db: Session, session_id: str) -> str:
        """Generates a concise summary of the conversation for the human agent."""
        if not self.client:
            return "Summary unavailable (AI client not configured)."
            
        history = self._get_history(db, session_id, limit=20)
        if not history:
            return "New session, no history yet."
            
        prompt = "Summarize the following customer support conversation in 2-3 sentences so a human agent can take over efficiently:\n\n"
        for msg in history:
            role = "USER" if msg['role'] == "user" else "AGENT"
            prompt += f"{role}: {msg['content'][:200]}...\n"
            
        try:
            response = self.client.chat.completions.create(
                messages=[{"role": "user", "content": prompt}],
                model=settings.GROQ_MODEL,
                temperature=0.3,
            )
            return response.choices[0].message.content
        except Exception as e:
            return f"Failed to generate summary: {str(e)}"

    def _handle_escalation_and_save(self, db: Session, session_id: str, question: str, response_json: Dict[str, Any]):
        """Saves messages and logs escalation tickets if triggered."""
        # Save customer message
        customer_msg = ChatMessage(
            session_id=session_id,
            sender="customer",
            content=question
        )
        db.add(customer_msg)
        
        # Save AI message (store the full JSON response in DB)
        ai_msg = ChatMessage(
            session_id=session_id,
            sender="ai",
            content=json.dumps(response_json),
            confidence_score=response_json.get("confidence_score", 1.0),
            citations="; ".join(response_json.get("citations", []))
        )
        db.add(ai_msg)
        
        # Flush here to make sure messages are available for history query in summary generator
        db.flush()
        
        # Trigger Escalation if flagged
        if response_json.get("escalate_to_human"):
            # Mark session status
            session = db.query(ChatSession).filter(ChatSession.id == session_id).first()
            if session:
                session.status = "escalated"
                
            # Create Escalation Ticket if none exists for this session
            existing_ticket = (
                db.query(EscalationTicket)
                .filter(EscalationTicket.session_id == session_id)
                .filter(EscalationTicket.status == "pending")
                .first()
            )
            if not existing_ticket:
                # Generate summary
                summary = self._generate_escalation_summary(db, session_id)
                
                ticket = EscalationTicket(
                    session_id=session_id,
                    status="pending",
                    reason=response_json.get("reason", "low_confidence"),
                    summary=summary
                )
                db.add(ticket)
                
        db.commit()

# Instantiate single global service instance
agent_service = AgentService()
