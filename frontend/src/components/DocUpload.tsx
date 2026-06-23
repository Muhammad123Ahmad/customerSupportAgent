"use client";

import React, { useState, useRef } from "react";
import "../styles/admin.css";

interface DocUploadProps {
  onUploadSuccess: () => void;
}

export default function DocUpload({ onUploadSuccess }: DocUploadProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const backendUrl = "http://localhost:8000/api/v1";

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      uploadFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      uploadFile(e.target.files[0]);
    }
  };

  const triggerFileInput = () => {
    fileInputRef.current?.click();
  };

  const uploadFile = async (file: File) => {
    // 1. Validation
    const extension = file.name.substring(file.name.lastIndexOf(".")).toLowerCase();
    if (![".pdf", ".txt", ".md"].includes(extension)) {
      setErrorMsg("Invalid file format. Please upload a PDF, TXT, or MD file.");
      return;
    }

    setErrorMsg(null);
    setUploading(true);
    setProgress(10); // Start progress indication

    const formData = new FormData();
    formData.append("file", file);

    try {
      // Simulate progress updates for a smoother visual experience in POC
      const interval = setInterval(() => {
        setProgress(prev => (prev < 80 ? prev + 15 : prev));
      }, 200);

      const res = await fetch(`${backendUrl}/documents/upload`, {
        method: "POST",
        body: formData
      });

      clearInterval(interval);
      setProgress(100);

      const data = await res.json();

      if (res.ok) {
        setTimeout(() => {
          setUploading(false);
          setProgress(0);
          onUploadSuccess();
        }, 500);
      } else {
        throw new Error(data.detail || "Upload failed");
      }
    } catch (err: any) {
      console.error("Upload error:", err);
      setErrorMsg(err.message || "Failed to upload and index document. Check if backend is running.");
      setUploading(false);
      setProgress(0);
    }
  };

  return (
    <div className="glass-panel" style={{ padding: "24px" }}>
      <h3 style={{ marginBottom: "16px" }}>Upload Knowledge Base Documents</h3>
      
      <div 
        className={`upload-dropzone ${isDragging ? "dragging" : ""}`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={triggerFileInput}
      >
        <input 
          type="file" 
          ref={fileInputRef} 
          onChange={handleFileChange} 
          accept=".pdf,.txt,.md" 
          style={{ display: "none" }}
        />
        
        <svg className="upload-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
        </svg>

        <div>
          <p style={{ fontWeight: 600, fontSize: "0.95rem", marginBottom: "4px" }}>
            {uploading ? "Analyzing and Indexing Document..." : "Drag and drop your support document here"}
          </p>
          <p style={{ color: "var(--text-secondary)", fontSize: "0.8rem" }}>
            Accepts PDF, TXT, or MD files (Max 10MB)
          </p>
        </div>

        {uploading && (
          <div className="upload-progress-container">
            <div className="upload-progress-bar">
              <div className="upload-progress-fill" style={{ width: `${progress}%` }}></div>
            </div>
            <span style={{ fontSize: "0.75rem", color: "var(--accent-secondary)" }}>
              {progress}% Completed
            </span>
          </div>
        )}
      </div>

      {errorMsg && (
        <div style={{ 
          marginTop: "16px", 
          padding: "10px 14px", 
          background: "var(--color-error-bg)", 
          border: "1px solid rgba(244, 63, 94, 0.2)", 
          color: "var(--color-error)",
          borderRadius: "8px",
          fontSize: "0.85rem"
        }}>
          {errorMsg}
        </div>
      )}
    </div>
  );
}
