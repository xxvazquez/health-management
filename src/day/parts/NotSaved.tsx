import { Word } from "./Button";
import { Hint } from "./Message";

/** Says that the last change couldn't be stored, or something else that failed, and how to try again. */
export function NotSaved({ what = "Not saved.", hint = "Try again.", onRetry }: { what?: string; hint?: string; onRetry?: () => void }) {
  return (
    <Hint>
      {what} {onRetry ? <Word onClick={onRetry}>Try again</Word> : hint}
    </Hint>
  );
}
