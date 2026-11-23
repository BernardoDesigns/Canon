import { Link } from "../components/shell/link.ts";

/** Unknown tenant or page. Names no tenant, so it reveals nothing about which ones exist. */
export default function NotFound() {
  return (
    <main
      style={{
        minHeight: "100dvh",
        padding: "var(--canon-space-page-padding)",
        background: "var(--canon-color-page)",
        color: "var(--canon-color-text)",
        display: "flex",
        flexDirection: "column",
        gap: "var(--canon-space-stack)",
      }}
    >
      <h1
        style={{
          fontSize: "var(--canon-type-page-title-font-size)",
          fontWeight: "var(--canon-type-page-title-font-weight)",
          lineHeight: "var(--canon-type-page-title-line-height)",
        }}
      >
        Page not found
      </h1>
      <p style={{ color: "var(--canon-color-text-muted)" }}>There is no page at this address.</p>
      <Link href="/" style={{ color: "var(--canon-color-link)" }}>
        Go to Canon
      </Link>
    </main>
  );
}
