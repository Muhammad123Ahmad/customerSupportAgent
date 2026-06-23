"use client";

import React, { useState, useEffect, useRef, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import "../../../styles/admin.css";
import "../../../styles/widget.css"; // for chat bubble styling

interface ChatSessionItem {
  id: string;
  status: string;
  last_message_preview: string;
  timestamp: string;
}

interface Message {
  id: number;
  sender: "customer" | "ai" | "human";
  content: string;
  timestamp: string;
  citations?: string[];
}

interface Ticket {
  id: number;
  session_id: string;
  status: string;
  reason: string;
  summary?: string;
}

// Separate component to handle search parameters using useSearchParams()
function ChatsContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  
  const [sessions, setSessions] = useState<ChatSessionItem[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [activeTickets, setActiveTickets] = useState<Ticket[]>([]);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const backendUrl = "http://localhost:8000/api/v1";

  // Check URL query parameters for session redirection
  useEffect(() => {
    const sessionParam = searchParams.get("session");
    if (sessionParam) {
      setSelectedSessionId(sessionParam);
    }
  }, [searchParams]);

  // Scroll to bottom when messages list updates
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const loadSessionsAndTickets = async () => {
    try {
      // 1. Fetch tickets to know who is escalated
      const ticketsRes = await fetch(`${backendUrl}/admin/tickets`);
      const ticketsData: Ticket[] = ticketsRes.ok ? await ticketsRes.json() : [];
      setActiveTickets(ticketsData);

      // 2. Fetch stats and active logs
      // For POC, we construct the session list based on active tickets first,
      // and then add any other known sessions, or fetch all sessions.
      // Let's call endpoint admin/stats or chat/history.
      // Wait, we can fetch all tickets and map them, and also we can fetch history
      // or metadata. Let's make an API call to get all sessions.
      // Wait! We don't have an explicit 'list sessions' endpoint, but we can list active tickets
      // and map them, and also fetch recent active sessions from tickets.
      // Let's create a list of sessions based on tickets, and if selectedSessionId is not in tickets,
      // we add it. That is very robust!
      const activeSessionsList: ChatSessionItem[] = ticketsData.map((t: any) => ({
        id: t.session_id,
        status: "escalated",
        last_message_preview: t.preview || "Escalation requested",
        timestamp: t.created_at
      }));

      // If there's a selected session not in tickets, add it to the list
      if (selectedSessionId && !activeSessionsList.some(s => s.id === selectedSessionId)) {
        // Fetch its history to get status
        const histRes = await fetch(`${backendUrl}/chat/history/${selectedSessionId}`);
        if (histRes.ok) {
          const histData = await histRes.json();
          const lastMsg = histData.messages[histData.messages.length - 1];
          activeSessionsList.unshift({
            id: selectedSessionId,
            status: histData.status,
            last_message_preview: lastMsg ? lastMsg.content : "Empty conversation",
            timestamp: lastMsg ? lastMsg.timestamp : new Date().toISOString()
          });
        }
      }

      setSessions(activeSessionsList);
    } catch (err) {
      console.error("Error loading sessions:", err);
    }
  };

  const loadChatHistory = async (sessionId: string) => {
    try {
      const res = await fetch(`${backendUrl}/chat/history/${sessionId}`);
      if (res.ok) {
        const data = await res.json();
        setMessages(data.messages);
      }
    } catch (err) {
      console.error("Error loading chat history:", err);
    }
  };

  // Poll for sessions list and active chat history
  useEffect(() => {
    loadSessionsAndTickets();
    const interval = setInterval(() => {
      loadSessionsAndTickets();
      if (selectedSessionId) {
        loadChatHistory(selectedSessionId);
      }
    }, 3000);

    return () => clearInterval(interval);
  }, [selectedSessionId]);

  // Load chat history when selected session changes
  useEffect(() => {
    if (selectedSessionId) {
      loadChatHistory(selectedSessionId);
    } else {
      setMessages([]);
    }
  }, [selectedSessionId]);

  const handleSendTakeoverMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || !selectedSessionId || isSending) return;

    const content = inputText;
    setInputText("");
    setIsSending(true);

    try {
      const res = await fetch(`${backendUrl}/admin/takeover/${selectedSessionId}/message`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content })
      });

      if (res.ok) {
        loadChatHistory(selectedSessionId);
      } else {
        alert("Failed to send message.");
      }
    } catch (err) {
      console.error("Error sending takeover message:", err);
    } finally {
      setIsSending(false);
    }
  };

  const handleResolveSession = async () => {
    if (!selectedSessionId) return;

    // Find ticket ID for the selected session
    const matchingTicket = activeTickets.find(t => t.session_id === selectedSessionId);
    if (!matchingTicket) {
      alert("No pending ticket found for this session. It might already be resolved.");
      return;
    }

    try {
      const res = await fetch(`${backendUrl}/admin/tickets/${matchingTicket.id}/resolve`, {
        method: "POST"
      });

      if (res.ok) {
        // Clear query parameters
        router.push("/admin/chats");
        setSelectedSessionId(null);
        loadSessionsAndTickets();
      } else {
        alert("Failed to resolve ticket");
      }
    } catch (err) {
      console.error("Error resolving ticket:", err);
    }
  };

  return (
    <>
      <div className="admin-header">
        <div>
          <h1>Live Takeover Terminal</h1>
          <p>Monitor customer interactions and reply directly to escalated sessions.</p>
        </div>
      </div>

      <div className="chats-monitor-layout">
        {/* Left Panel: Sessions List */}
        <div className="sessions-list-panel glass-panel" style={{ padding: "16px" }}>
          <h4 style={{ marginBottom: "12px", borderBottom: "1px solid var(--border-light)", paddingBottom: "8px" }}>
            Active Queues ({sessions.length})
          </h4>
          
          {sessions.length === 0 ? (
            <p style={{ color: "var(--text-muted)", fontSize: "0.85rem", textAlign: "center", marginTop: "20px" }}>
              No active sessions.
            </p>
          ) : (
            sessions.map(s => {
              const isSelected = s.id === selectedSessionId;
              const isEscalated = s.status === "escalated";
              return (
                <div
                  key={s.id}
                  className={`session-item-card glass-panel ${isSelected ? "active-selected" : ""} ${isEscalated ? "escalated-alert" : ""}`}
                  onClick={() => {
                    setSelectedSessionId(s.id);
                    // Update URL search parameters
                    router.push(`/admin/chats?session=${s.id}`);
                  }}
                >
                  <div className="session-card-header">
                    <span className="session-card-id">Session: {s.id.substring(0, 8)}</span>
                    <span className={`badge ${isEscalated ? "badge-error" : "badge-success"}`} style={{ fontSize: "0.6rem", padding: "2px 6px" }}>
                      {s.status}
                    </span>
                  </div>
                  <div className="session-card-preview">
                    {s.last_message_preview.substring(0, 35)}
                    {s.last_message_preview.length > 35 && "..."}
                  </div>
                  <div className="session-card-time">
                    {new Date(s.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Right Panel: Chat takeover interface */}
        <div className="takeover-terminal-pane">
          {selectedSessionId ? (
            <>
              {/* Takeover Header */}
              <div className="takeover-header">
                <div className="takeover-user-details">
                  <h3>Session {selectedSessionId}</h3>
                  <p>Customer Support Takeover Console</p>
                </div>
                
                {/* Resolve ticket button */}
                {activeTickets.some(t => t.session_id === selectedSessionId) && (
                  <button 
                    className="btn btn-primary"
                    style={{ background: "var(--color-success)", color: "#080b11" }}
                    onClick={handleResolveSession}
                  >
                    Resolve & Hand back to AI
                  </button>
                )}
              </div>

              {/* AI Conversation Summary */}
              {activeTickets.find(t => t.session_id === selectedSessionId)?.summary && (
                <div className="admin-summary-box">
                  <strong>🤖 AI Conversation Summary:</strong>
                  <p>{activeTickets.find(t => t.session_id === selectedSessionId)?.summary}</p>
                </div>
              )}

              {/* Takeover Body Messages */}
              <div className="takeover-body">
                {messages.map((msg, index) => {
                  const isCustomer = msg.sender === "customer";
                  const senderName = isCustomer ? "Customer" : msg.sender === "ai" ? "AI Assistant" : "Human Agent";
                  return (
                    <div key={index} className={`chat-message-wrapper ${msg.sender}`} style={{ maxWidth: "80%" }}>
                      <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginBottom: "4px", alignSelf: isCustomer ? "flex-start" : "flex-end" }}>
                        {senderName}
                      </span>
                      <div className="chat-bubble">
                        {msg.content}
                      </div>
                      <span className="chat-time">
                        {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>

              {/* Takeover Footer Input */}
              <div className="takeover-footer">
                <form onSubmit={handleSendTakeoverMessage} className="takeover-input-wrapper">
                  <textarea
                    className="takeover-input"
                    placeholder="Type your response as a human agent..."
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        handleSendTakeoverMessage(e);
                      }
                    }}
                  />
                  <button 
                    type="submit" 
                    className="btn btn-primary"
                    style={{ height: "48px", padding: "0 24px" }}
                    disabled={!inputText.trim() || isSending}
                  >
                    Send Reply
                  </button>
                </form>
                <div className="takeover-controls">
                  <span className="takeover-status-msg">
                    * AI is currently paused for this session. Your replies will log as 'human'.
                  </span>
                </div>
              </div>
            </>
          ) : (
            <div className="takeover-placeholder">
              <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1">
                <rect x="2" y="2" width="20" height="20" rx="2.18" ry="2.18" />
                <line x1="7" y1="2" x2="7" y2="22" />
                <line x1="17" y1="2" x2="17" y2="22" />
                <line x1="2" y1="12" x2="22" y2="12" />
              </svg>
              <h3>No Conversation Selected</h3>
              <p>Select an escalated support session from the queue to take over control.</p>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

export default function ChatsPage() {
  return (
    <Suspense fallback={<div>Loading Takeover Console...</div>}>
      <ChatsContent />
    </Suspense>
  );
}
