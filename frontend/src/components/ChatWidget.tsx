"use client";

import React, { useState, useEffect, useRef } from "react";
import "../styles/widget.css";

interface Message {
  sender: "customer" | "ai" | "human";
  content: string;
  timestamp: string;
  thought?: string;
  citations?: string[];
  confidence_score?: number;
}

export default function ChatWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isEscalated, setIsEscalated] = useState(false);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const backendUrl = "http://localhost:8000/api/v1";

  // 1. Initialize session on mount
  useEffect(() => {
    const storedSession = localStorage.getItem("support_session_id");
    if (storedSession) {
      setSessionId(storedSession);
      fetchHistory(storedSession);
    } else {
      initializeSession();
    }
  }, []);

  // Poll for human responses if escalated
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isEscalated && sessionId && isOpen) {
      interval = setInterval(() => {
        fetchHistory(sessionId, false); // silent background reload
      }, 3000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isEscalated, sessionId, isOpen]);

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  const initializeSession = async () => {
    try {
      const res = await fetch(`${backendUrl}/chat/session`, { method: "POST" });
      const data = await res.json();
      if (data.session_id) {
        localStorage.setItem("support_session_id", data.session_id);
        setSessionId(data.session_id);
      }
    } catch (err) {
      console.error("Failed to initialize chat session:", err);
    }
  };

  const fetchHistory = async (id: string, updateLoading = true) => {
    try {
      const res = await fetch(`${backendUrl}/chat/history/${id}`);
      if (res.ok) {
        const data = await res.json();
        setMessages(data.messages);
        if (data.status === "escalated") {
          setIsEscalated(true);
        } else {
          setIsEscalated(false);
        }
      }
    } catch (err) {
      console.error("Error fetching history:", err);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || !sessionId || isLoading) return;

    const userText = inputText;
    setInputText("");
    setIsLoading(true);

    // Optimistically add customer message to UI
    const tempMsg: Message = {
      sender: "customer",
      content: userText,
      timestamp: new Date().toISOString()
    };
    setMessages(prev => [...prev, tempMsg]);

    try {
      const res = await fetch(`${backendUrl}/chat/message`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          session_id: sessionId,
          message: userText
        })
      });

      if (res.ok) {
        const data = await res.json();
        
        // Add AI response
        const aiMsg: Message = {
          sender: data.escalate_to_human ? "human" : "ai",
          content: data.answer,
          timestamp: new Date().toISOString(),
          thought: data.thought,
          citations: data.citations || [],
          confidence_score: data.confidence_score
        };
        
        setMessages(prev => [...prev, aiMsg]);

        if (data.escalate_to_human) {
          setIsEscalated(true);
        }
      } else {
        throw new Error("Failed to get answer");
      }
    } catch (err) {
      console.error("Error sending message:", err);
      // Fallback message
      setMessages(prev => [...prev, {
        sender: "ai",
        content: "I'm having trouble connecting to my brain right now. Please check if the backend is running.",
        timestamp: new Date().toISOString()
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleManualEscalate = async () => {
    if (!sessionId) return;
    try {
      const res = await fetch(`${backendUrl}/chat/escalate/${sessionId}`, {
        method: "POST"
      });
      if (res.ok) {
        setIsEscalated(true);
        // Append escalation message notice
        setMessages(prev => [...prev, {
          sender: "human",
          content: "Manual human takeover requested. A support representative has been notified and will respond here shortly.",
          timestamp: new Date().toISOString()
        }]);
      }
    } catch (err) {
      console.error("Error escalating chat:", err);
    }
  };

  return (
    <div className="widget-container">
      {/* 1. Launcher button */}
      <button 
        className="widget-launcher" 
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Open support chat"
      >
        {isOpen ? (
          <svg viewBox="0 0 24 24"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>
        ) : (
          <svg viewBox="0 0 24 24"><path d="M20 2H4c-1.1 0-1.99.9-1.99 2L2 22l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zM6 9h12v2H6V9zm8 5H6v-2h8v2zm4-6H6V6h12v2z"/></svg>
        )}
      </button>

      {/* 2. Chat Window */}
      {isOpen && (
        <div className="widget-window glass-panel">
          <div className="widget-header">
            <div className="widget-agent-info">
              <div className={`widget-avatar ${isEscalated ? "escalated" : ""}`}>
                {isEscalated ? "H" : "AI"}
                <div className={`widget-status-indicator ${isEscalated ? "escalated" : ""}`} />
              </div>
              <div className="widget-title">
                <h4>{isEscalated ? "Human Support" : "AI Support Assistant"}</h4>
                <div className="widget-subtitle">
                  {isEscalated ? "Taking over live chat" : "Replies instantly"}
                </div>
              </div>
            </div>
            <button className="widget-close" onClick={() => setIsOpen(false)}>
              <svg width="20" height="20" viewBox="0 0 24 24"><path fill="currentColor" d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>
            </button>
          </div>

          <div className="widget-body">
            {messages.length === 0 && (
              <div className="chat-message-wrapper ai">
                <div className="chat-bubble">
                  Hi! I'm your virtual support assistant. Feel free to ask me anything about our policies, shipping, refunds, or service details!
                </div>
                <div className="chat-time">{new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</div>
              </div>
            )}
            
            {messages.map((msg, index) => {
              const formatContent = (text: string) => {
                // Escape HTML tags to prevent XSS
                let html = text
                  .replace(/&/g, "&amp;")
                  .replace(/</g, "&lt;")
                  .replace(/>/g, "&gt;");
                
                // Bold: **text**
                html = html.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
                
                // Lists
                const lines = html.split("\n");
                let inList = false;
                const formattedLines = lines.map(line => {
                  const trimmed = line.trim();
                  if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
                    const content = trimmed.substring(2);
                    if (!inList) {
                      inList = true;
                      return `<ul><li>${content}</li>`;
                    }
                    return `<li>${content}</li>`;
                  } else {
                    if (inList) {
                      inList = false;
                      return `</ul><p>${line}</p>`;
                    }
                    return line ? `<p>${line}</p>` : "";
                  }
                });
                
                let result = formattedLines.join("");
                if (inList) result += "</ul>";
                return result;
              };

              return (
                <div key={index} className={`chat-message-wrapper ${msg.sender}`}>
                  <div className="chat-bubble markdown-content">
                    {/* Render Thought (if available and AI message) */}
                    {msg.sender === "ai" && msg.thought && (
                      <details className="ai-thought-details">
                        <summary>AI Reasoning</summary>
                        <div className="ai-thought-content">{msg.thought}</div>
                      </details>
                    )}

                    <div dangerouslySetInnerHTML={{ __html: formatContent(msg.content) }} />
                    
                    {/* Render citations if AI message */}
                    {msg.sender === "ai" && msg.citations && msg.citations.length > 0 && (
                      <div className="citation-container">
                        {msg.citations.map((cite, cIdx) => (
                          <span key={cIdx} className="citation-pill" title="Verified source text chunk">
                            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/></svg>
                            {cite}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <span className="chat-time">
                    {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              );
            })}

            {isLoading && (
              <div className="typing-bubble">
                <div className="typing-dot"></div>
                <div className="typing-dot"></div>
                <div className="typing-dot"></div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <div className="widget-footer">
            {isEscalated && (
              <div className="escalation-banner">
                <span>⚠️ Connected to Human Queue</span>
                <button onClick={() => {
                  localStorage.removeItem("support_session_id");
                  setIsEscalated(false);
                  setMessages([]);
                  initializeSession();
                }}>Reset Session</button>
              </div>
            )}
            
            <form onSubmit={handleSendMessage} className="widget-input-wrapper">
              <input
                type="text"
                className="widget-input"
                placeholder={isEscalated ? "Type reply to human representative..." : "Ask a support question..."}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                disabled={isLoading}
              />
              <button 
                type="submit" 
                className="widget-send-btn"
                disabled={!inputText.trim() || isLoading}
              >
                <svg viewBox="0 0 24 24"><path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/></svg>
              </button>
            </form>
            
            {!isEscalated && messages.length > 0 && (
              <button className="widget-escalate-trigger" onClick={handleManualEscalate}>
                Talk to a Human Representative
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
