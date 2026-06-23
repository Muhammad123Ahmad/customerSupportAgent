"use client";

import React, { useState, useEffect } from "react";
import Link from "next/router"; // Actually we can use standard next/link
import NextLink from "next/link";
import "../../styles/admin.css";

interface Stats {
  total_documents: number;
  total_sessions: number;
  active_sessions: number;
  escalated_sessions: number;
  total_messages: number;
}

interface Ticket {
  id: number;
  session_id: string;
  created_at: string;
  status: string;
  reason: string;
  preview: string;
}

export default function AdminDashboard() {
  const [stats, setStats] = useState<Stats>({
    total_documents: 0,
    total_sessions: 0,
    active_sessions: 0,
    escalated_sessions: 0,
    total_messages: 0
  });
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  
  const backendUrl = "http://localhost:8000/api/v1";

  const fetchData = async () => {
    try {
      const statsRes = await fetch(`${backendUrl}/admin/stats`);
      const ticketsRes = await fetch(`${backendUrl}/admin/tickets`);
      
      if (statsRes.ok && ticketsRes.ok) {
        const statsData = await statsRes.json();
        const ticketsData = await ticketsRes.json();
        setStats(statsData);
        setTickets(ticketsData);
      }
    } catch (err) {
      console.error("Error fetching admin data:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    // Poll stats and tickets every 5 seconds for real-time experience
    const interval = setInterval(fetchData, 5000);
    return () => clearInterval(interval);
  }, []);

  const handleResolveTicket = async (ticketId: number) => {
    try {
      const res = await fetch(`${backendUrl}/admin/tickets/${ticketId}/resolve`, {
        method: "POST"
      });
      if (res.ok) {
        fetchData();
      }
    } catch (err) {
      console.error("Error resolving ticket:", err);
    }
  };

  return (
    <>
      <div className="admin-header">
        <div>
          <h1>Overview Dashboard</h1>
          <p>Real-time analytics and human agent intervention center.</p>
        </div>
        <button className="btn btn-primary" onClick={fetchData}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67"/></svg>
          Refresh Data
        </button>
      </div>

      {/* Metric Cards Grid */}
      <section className="metrics-grid">
        <div className="metric-card glass-panel">
          <div className="metric-title">Indexed Documents</div>
          <div className="metric-value">{stats.total_documents}</div>
        </div>
        
        <div className="metric-card glass-panel">
          <div className="metric-title">Active Conversations</div>
          <div className="metric-value" style={{ color: "var(--accent-secondary)" }}>
            {stats.active_sessions}
          </div>
        </div>

        <div className="metric-card glass-panel escalated">
          <div className="metric-title" style={{ color: "var(--color-error)" }}>
            Escalated Sessions
          </div>
          <div className="metric-value" style={{ color: "var(--color-error)" }}>
            {stats.escalated_sessions}
          </div>
        </div>

        <div className="metric-card glass-panel">
          <div className="metric-title">Total Messages Logged</div>
          <div className="metric-value">{stats.total_messages}</div>
        </div>
      </section>

      {/* Active Escalation Tickets */}
      <section className="glass-panel" style={{ padding: "24px" }}>
        <h3 style={{ marginBottom: "20px", display: "flex", alignItems: "center", gap: "10px" }}>
          Pending Escalation Tickets 
          {tickets.length > 0 && <span className="badge badge-error">{tickets.length} Alert</span>}
        </h3>

        {loading ? (
          <p style={{ color: "var(--text-secondary)" }}>Loading escalation queue...</p>
        ) : tickets.length === 0 ? (
          <div style={{ textAlign: "center", padding: "40px 0", color: "var(--text-muted)" }}>
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" style={{ marginBottom: "12px", opacity: 0.3 }}><circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01"/></svg>
            <p>All quiet! No customer sessions require human intervention right now.</p>
          </div>
        ) : (
          <div className="table-container">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Session ID</th>
                  <th>Reason</th>
                  <th>Last Customer Message</th>
                  <th>Escalated Time</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {tickets.map(ticket => (
                  <tr key={ticket.id}>
                    <td style={{ fontFamily: "monospace", fontSize: "0.8rem", color: "var(--accent-secondary)" }}>
                      {ticket.session_id.substring(0, 8)}...
                    </td>
                    <td>
                      <span className={`badge ${ticket.reason === "low_confidence" ? "badge-error" : "badge-warning"}`}>
                        {ticket.reason === "low_confidence" ? "Low Confidence" : "User Request"}
                      </span>
                    </td>
                    <td style={{ maxWidth: "300px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {ticket.preview}
                    </td>
                    <td style={{ fontSize: "0.8rem", color: "var(--text-secondary)" }}>
                      {new Date(ticket.created_at).toLocaleString()}
                    </td>
                    <td style={{ display: "flex", gap: "8px", justifyContent: "flex-end" }}>
                      <NextLink href={`/admin/chats?session=${ticket.session_id}`} className="btn btn-secondary" style={{ padding: "6px 12px", fontSize: "0.8rem" }}>
                        Take Over Chat
                      </NextLink>
                      <button 
                        className="btn btn-primary" 
                        style={{ padding: "6px 12px", fontSize: "0.8rem", background: "rgba(16, 185, 129, 0.1)", color: "var(--color-success)", border: "1px solid rgba(16, 185, 129, 0.2)" }}
                        onClick={() => handleResolveTicket(ticket.id)}
                      >
                        Resolve
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
