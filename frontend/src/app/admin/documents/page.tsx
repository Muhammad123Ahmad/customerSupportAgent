"use client";

import React, { useState, useEffect } from "react";
import DocUpload from "../../../components/DocUpload";
import "../../../styles/admin.css";

interface DocumentItem {
  id: number;
  filename: string;
  file_type: string;
  uploaded_at: string;
  status: string;
  char_count: number;
}

export default function DocumentsManager() {
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const backendUrl = "http://localhost:8000/api/v1";

  const fetchDocuments = async () => {
    try {
      const res = await fetch(`${backendUrl}/documents/`);
      if (res.ok) {
        const data = await res.json();
        setDocuments(data);
      }
    } catch (err) {
      console.error("Error fetching documents:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDocuments();
  }, []);

  const handleDeleteDoc = async (id: number) => {
    if (!confirm("Are you sure you want to delete this document? It will remove all parsed text chunks from the vector database and disk.")) {
      return;
    }

    try {
      const res = await fetch(`${backendUrl}/documents/${id}`, {
        method: "DELETE"
      });
      if (res.ok) {
        fetchDocuments();
      } else {
        const data = await res.json();
        alert(data.detail || "Failed to delete document");
      }
    } catch (err) {
      console.error("Error deleting document:", err);
      alert("Failed to delete document. Verify backend is running.");
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "ready":
        return <span className="badge badge-success">Ready (Indexed)</span>;
      case "processing":
        return <span className="badge badge-warning">Processing</span>;
      case "error":
        return <span className="badge badge-error">Failed</span>;
      default:
        return <span className="badge badge-info">{status}</span>;
    }
  };

  return (
    <>
      <div className="admin-header">
        <div>
          <h1>Knowledge Base Manager</h1>
          <p>Index documents, FAQs, and policies to customize what your AI knows.</p>
        </div>
      </div>

      {/* Doc Upload Component */}
      <DocUpload onUploadSuccess={fetchDocuments} />

      {/* List of Documents */}
      <section className="glass-panel" style={{ padding: "24px" }}>
        <h3 style={{ marginBottom: "20px" }}>Indexed Documents ({documents.length})</h3>

        {loading ? (
          <p style={{ color: "var(--text-secondary)" }}>Loading database documents...</p>
        ) : documents.length === 0 ? (
          <div style={{ textAlign: "center", padding: "40px 0", color: "var(--text-muted)" }}>
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" style={{ marginBottom: "12px", opacity: 0.3 }}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
            <p>Your Knowledge Base is empty. Upload a PDF, TXT or MD file above to train the AI!</p>
          </div>
        ) : (
          <div className="table-container">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Filename</th>
                  <th>Type</th>
                  <th>Upload Time</th>
                  <th>Character Size</th>
                  <th>Status</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {documents.map(doc => (
                  <tr key={doc.id}>
                    <td style={{ fontWeight: 500, color: "white" }}>{doc.filename}</td>
                    <td style={{ fontFamily: "monospace", fontSize: "0.8rem" }}>{doc.file_type}</td>
                    <td style={{ fontSize: "0.8rem", color: "var(--text-secondary)" }}>
                      {new Date(doc.uploaded_at).toLocaleString()}
                    </td>
                    <td>{doc.char_count.toLocaleString()} chars</td>
                    <td>{getStatusBadge(doc.status)}</td>
                    <td style={{ textAlign: "right" }}>
                      <button 
                        className="btn btn-danger" 
                        style={{ padding: "6px 12px", fontSize: "0.8rem" }}
                        onClick={() => handleDeleteDoc(doc.id)}
                      >
                        Delete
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
