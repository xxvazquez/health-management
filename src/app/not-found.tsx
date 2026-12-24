import Link from "next/link";

export default function NotFound() {
  return (
    <main style={{ fontFamily: "system-ui, sans-serif", padding: "30vh 24px 0", textAlign: "center", color: "#374449" }}>
      <h1 style={{ fontSize: 24, fontWeight: 500 }}>Nothing tracked here</h1>
      <p style={{ fontSize: 14 }}>This page doesn&apos;t exist, or moved.</p>
      <Link href="/log" style={{ color: "#487667", fontSize: 14 }}>
        Back to Log
      </Link>
    </main>
  );
}
