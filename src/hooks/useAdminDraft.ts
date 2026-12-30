import { useCallback, useLayoutEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";

const DRAFT_PREFIX = "td-admin-draft:v1";
const DRAFT_TTL_MS = 7 * 24 * 60 * 60 * 1000;

type StoredDraft<T> = {
  savedAt: number;
  value: T;
};

function getDraftKey(userId: string | undefined, draftId: string) {
  return userId ? `${DRAFT_PREFIX}:${userId}:${draftId}` : null;
}

function readDraft<T>(key: string | null): { value?: T; restored: boolean } {
  if (!key || typeof window === "undefined") return { restored: false };

  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return { restored: false };

    const draft = JSON.parse(raw) as StoredDraft<T>;
    if (typeof draft.savedAt !== "number" || Date.now() - draft.savedAt > DRAFT_TTL_MS) {
      window.localStorage.removeItem(key);
      return { restored: false };
    }

    return { value: draft.value, restored: true };
  } catch {
    return { restored: false };
  }
}

/** Keeps unfinished admin form state when its route is left and reopened. */
export function useAdminDraft<T>(
  userId: string | undefined,
  draftId: string,
  initialValue: T,
): [T, Dispatch<SetStateAction<T>>, () => void, boolean] {
  const key = getDraftKey(userId, draftId);
  const initialKey = useRef(key);
  const [restored] = useState(() => readDraft<T>(initialKey.current));
  const [value, setValue] = useState<T>(() => restored.value ?? initialValue);
  const hasDraft = restored.restored;
  const skipNextWrite = useRef(false);
  const isInitialCommit = useRef(true);

  useLayoutEffect(() => {
    if (isInitialCommit.current) {
      isInitialCommit.current = false;
      return;
    }
    if (skipNextWrite.current) {
      skipNextWrite.current = false;
      return;
    }
    if (!key || typeof window === "undefined") return;

    try {
      const draft: StoredDraft<T> = { savedAt: Date.now(), value };
      window.localStorage.setItem(key, JSON.stringify(draft));
    } catch {
      // Storage can be disabled or full; the form remains usable in memory.
    }
  }, [key, value]);

  const clearDraft = useCallback(() => {
    if (key && typeof window !== "undefined") {
      try {
        window.localStorage.removeItem(key);
      } catch {
        // Ignore storage failures; clearing the form still works.
      }
    }
    skipNextWrite.current = true;
  }, [key]);

  return [value, setValue, clearDraft, hasDraft];
}
