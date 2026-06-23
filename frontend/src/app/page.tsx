"use client";

import React from "react";
import Link from "next/link";
import ChatWidget from "../components/ChatWidget";
import "../styles/landing.css";

export default function StorefrontDemo() {
  return (
    <div className="landing-container">
      {/* Top Demo Switcher Bar */}
      <div className="demo-switcher-bar">
        <div className="demo-mode-tag">
          <span></span>
          <strong>POC DEMO MODE</strong>
        </div>
        <div className="demo-links">
          <Link href="/admin" className="demo-link highlight">
            ⚙️ Go to Admin Dashboard
          </Link>
          <span style={{ color: "var(--border-light)" }}>|</span>
          <Link href="/admin/documents" className="demo-link">
            📄 Upload Knowledge Docs
          </Link>
          <span style={{ color: "var(--border-light)" }}>|</span>
          <Link href="/admin/chats" className="demo-link">
            💬 Live Takeover Chats
          </Link>
        </div>
      </div>

      {/* Main Client Storefront Nav */}
      <header className="client-header">
        <div className="client-logo">
          Zenith<span style={{ color: "var(--accent-secondary)" }}>.SaaS</span>
        </div>
        <ul className="client-nav">
          <li><a href="#features">Features</a></li>
          <li><a href="#about">About RAG</a></li>
          <li><a href="#pricing">Pricing</a></li>
        </ul>
      </header>

      {/* Hero Section */}
      <main className="client-hero">
        <span className="client-hero-tag">Autonomous Support Solution</span>
        <h1>Scale Customer Support with Zero Hallucinations.</h1>
        <p>
          Meet the customer support agent that answers questions with extreme precision by anchoring answers directly to your uploaded company documents.
        </p>

        <div className="client-hero-buttons">
          <Link href="/admin" className="btn btn-primary" style={{ textDecoration: "none" }}>
            Configure Knowledge Base
          </Link>
          <a href="#how-to-test" className="btn btn-secondary" style={{ textDecoration: "none" }}>
            How to Test POC
          </a>
        </div>

        {/* Instructions Card */}
        <section id="how-to-test" className="demo-instruction-card glass-panel">
          <h3>Interactive Testing Guide (How to evaluate this POC)</h3>
          <ol>
            <li>
              <strong>Configure Knowledge:</strong> Click 
              <Link href="/admin/documents" style={{ color: "var(--accent-secondary)", textDecoration: "underline", marginLeft: "4px", marginRight: "4px" }}>
                Knowledge Base
              </Link>
              in the top bar and upload a custom FAQ text file, markdown file, or shipping policy PDF.
            </li>
            <li>
              <strong>Chat with the AI:</strong> Open the floating chat bubble in the bottom right corner of this screen. Ask questions related to the document you just uploaded.
            </li>
            <li>
              <strong>Verify Groundedness:</strong> Observe that the AI answers strictly using the document facts and lists the exact page numbers as clickable citation pills.
            </li>
            <li>
              <strong>Test Human Escalation:</strong> Ask a question completely out-of-scope (not in your files) or click "Talk to a Human Representative". The AI will refuse to hallucinate, flag the chat, and display an escalation status.
            </li>
            <li>
              <strong>Take Over Chat:</strong> Go to the 
              <Link href="/admin/chats" style={{ color: "var(--accent-secondary)", textDecoration: "underline", marginLeft: "4px", marginRight: "4px" }}>
                Live Takeover
              </Link>
               screen in the admin panel to view the chat log in real time and send manual human replies directly back to the customer!
            </li>
          </ol>
        </section>
      </main>

      {/* Floating Chat Widget Client Embed */}
      <ChatWidget />
    </div>
  );
}
