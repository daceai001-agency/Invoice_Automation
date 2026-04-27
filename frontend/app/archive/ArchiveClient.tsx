"use client";

import { HairlineRule } from "@/components/HairlineRule";
import { Download } from "lucide-react";
import type { ArchiveFile } from "@/lib/types";

const BASE = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8001/api";

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function archiveFileHref(path: string): string {
  return `${BASE}/archive/file/${path}`;
}

function FileRow({ file }: { file: ArchiveFile }) {
  return (
    <a
      href={archiveFileHref(file.path)}
      target="_blank"
      rel="noopener noreferrer"
      style={{ textDecoration: "none", display: "block" }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "1rem",
          padding: "0.65rem 1rem",
          transition: "background-color 0.1s ease",
        }}
        onMouseEnter={(e) => {
          (e.currentTarget as HTMLDivElement).style.backgroundColor =
            "var(--paper-deep)";
        }}
        onMouseLeave={(e) => {
          (e.currentTarget as HTMLDivElement).style.backgroundColor =
            "transparent";
        }}
      >
        {/* Filename */}
        <span
          style={{
            fontFamily: "Courier New, Courier, monospace",
            fontSize: "0.7rem",
            color: "var(--ink-muted)",
            flex: 1,
            minWidth: 0,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {file.filename}
        </span>

        {/* Size */}
        <span
          className="tabular"
          style={{
            fontFamily: "var(--font-source-serif), Georgia, serif",
            fontSize: "0.68rem",
            color: "var(--ink-faint)",
            flexShrink: 0,
            width: 60,
            textAlign: "right",
          }}
        >
          {formatSize(file.size)}
        </span>

        {/* SHA1 fingerprint */}
        <span
          className="tabular"
          style={{
            fontFamily: "Courier New, Courier, monospace",
            fontSize: "0.6rem",
            color: "var(--ink-faint)",
            flexShrink: 0,
            width: 80,
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
          title={file.sha1}
        >
          {file.sha1 ? `${file.sha1.slice(0, 8)}…` : "—"}
        </span>

        {/* Download icon */}
        <Download
          size={13}
          style={{ color: "var(--oxblood-faint)", flexShrink: 0 }}
        />
      </div>
    </a>
  );
}

export function VendorCard({
  vendor,
  files,
}: {
  vendor: string;
  files: ArchiveFile[];
}) {
  return (
    <div
      style={{
        position: "relative",
        border: "1px solid var(--rule)",
        marginBottom: "1.5rem",
        background: "var(--paper)",
      }}
    >
      {/* Vendor tab label */}
      <div
        style={{
          position: "absolute",
          top: -1,
          left: -1,
          background: "var(--oxblood)",
          color: "var(--paper)",
          padding: "3px 10px",
          fontFamily: "var(--font-fraunces), Georgia, serif",
          fontWeight: 600,
          fontSize: "0.65rem",
          letterSpacing: "0.1em",
          textTransform: "uppercase",
          maxWidth: "70%",
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
        }}
      >
        {vendor}
      </div>

      {/* File rows */}
      <div style={{ paddingTop: 28 }}>
        {files.map((file, i) => (
          <div key={file.path ?? file.filename ?? i}>
            <FileRow file={file} />
            {i < files.length - 1 && <HairlineRule />}
          </div>
        ))}
      </div>
    </div>
  );
}
