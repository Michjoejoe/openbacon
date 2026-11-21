// The key to someone's own answer. It stays in their browser, or in a link they keep. In the
// part of the link after #, so it is never sent to a server or written to a log.

const storageKey = (token: string) => `bacon.answer.${token}`;

export function readAnswerKey(token: string): string | null {
  const fromLink = window.location.hash.match(/answer=([0-9a-f]+)/)?.[1];
  if (fromLink) return fromLink;
  try {
    return window.localStorage.getItem(storageKey(token));
  } catch {
    return null;
  }
}

export function saveAnswerKey(token: string, key: string) {
  try {
    window.localStorage.setItem(storageKey(token), key);
  } catch {
    // Blocked storage: the personal link still works.
  }
}

export function forgetAnswerKey(token: string) {
  try {
    window.localStorage.removeItem(storageKey(token));
  } catch {
    // Nothing to remove.
  }
  if (window.location.hash) window.history.replaceState(null, "", window.location.pathname);
}

export const answerLink = (token: string, key: string) => `${window.location.origin}/i/${token}#answer=${key}`;
