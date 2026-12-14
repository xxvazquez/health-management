import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/Button";
import { PageTitle } from "@/components/ui/PageHeading";

export default function NotFound() {
  return (
    <div
      className="flex min-h-[70vh] flex-col items-center justify-center rounded-xl border bg-cover bg-center px-6 py-16 text-center"
      style={{ borderColor: "var(--border-hairline)", backgroundColor: "var(--surface-1)", backgroundImage: "url(/background.webp)" }}
    >
      <Logo size={48} />
      <p className="mt-6 text-sm font-semibold tracking-[0.3em]" style={{ color: "var(--text-muted)" }}>
        404
      </p>
      <PageTitle className="mt-2">Nothing tracked here</PageTitle>
      <p className="mt-2 max-w-sm text-sm" style={{ color: "var(--text-secondary)" }}>
        This page doesn&apos;t exist, or moved. Nothing was lost — your data lives on the pages below.
      </p>
      <Button href="/log" size="lg" className="mt-6 px-5">
        Back to Log
      </Button>
    </div>
  );
}
