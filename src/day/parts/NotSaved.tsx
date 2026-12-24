import { Word } from "./Button";

/** Says that the last change couldn't be stored, and how to try again. */
export function NotSaved({ hint = "Try again.", onRetry }: { hint?: string; onRetry?: () => void }) {
  return (
    <p className="failed" role="alert">
      Not saved. {onRetry ? <Word onClick={onRetry}>Try again</Word> : hint}
    </p>
  );
}
