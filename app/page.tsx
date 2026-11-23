/** Placeholder until the app shell lands later in Phase 2. Styled only with Canon tokens. */
export default function Home() {
  return (
    <main
      style={{
        padding: "var(--canon-space-page-padding)",
        color: "var(--canon-color-text)",
        background: "var(--canon-color-page)",
        minHeight: "100vh",
      }}
    >
      <h1
        style={{
          fontSize: "var(--canon-type-page-title-font-size)",
          fontWeight: "var(--canon-type-page-title-font-weight)",
          lineHeight: "var(--canon-type-page-title-line-height)",
          marginBlockEnd: "var(--canon-space-stack)",
        }}
      >
        Canon
      </h1>
      <p style={{ color: "var(--canon-color-text-muted)" }}>The API is up. The app shell arrives later in Phase 2.</p>
    </main>
  );
}
