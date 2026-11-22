import type { ReactNode } from "react";

export const metadata = { title: "Canon", description: "A versioned, cited knowledge base." };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
