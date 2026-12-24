import { Word } from "./Button";

/** Says that the last change couldn't be stored, or something else that failed, and how to try again. */
export function NotSaved({ what = "Not saved.", hint = "Try again.", onRetry }: { what?: string; hint?: string; onRetry?: () => void }) {
  return (
    <p className="failed" role="alert">
      {what} {onRetry ? <Word onClick={onRetry}>Try again</Word> : hint}
    </p>
  );
}
