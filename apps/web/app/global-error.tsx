"use client"

/**
 * Root error boundary. Replaces the root layout when it fails, so this file
 * must render its own <html>/<body> and cannot rely on globals.css, fonts,
 * or workspace components. Inline styles only; static copy; no data access.
 */
export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: "1rem",
          fontFamily: "system-ui, -apple-system, sans-serif",
          backgroundColor: "#ffffff",
          color: "#141414",
          textAlign: "center",
          padding: "1rem",
        }}
      >
        <h1 style={{ fontSize: "1.5rem", margin: 0 }}>Something went wrong.</h1>
        <p style={{ margin: 0, color: "#555" }}>
          The site failed to load. Please try again.
        </p>
        <button
          onClick={reset}
          style={{
            border: "1px solid #141414",
            borderRadius: "9999px",
            padding: "0.5rem 1.25rem",
            background: "#141414",
            color: "#ffffff",
            cursor: "pointer",
            fontSize: "0.875rem",
          }}
        >
          Try again
        </button>
      </body>
    </html>
  )
}
