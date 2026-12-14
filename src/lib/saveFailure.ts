const listeners = new Set<() => void>();

/** Called when a save a screen started fails; `StorageErrorBanner` shows it. */
export function onSaveFailure(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Reports a failed save to the user. The error itself only goes to the console. */
export function reportSaveFailure(err: unknown): void {
  console.error("save failed", err);
  listeners.forEach((listener) => listener());
}
