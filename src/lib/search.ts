// The search of the View: the videos, watched or not, whose title, channel, tags or note hold every word of a query,
// best first. A word of the query matches a word of a video regardless of case and accents, as the whole word, as its
// start, inside it, or with a typo or two: one in a word of 4 to 7 letters, two from 8 letters on.

import type { Video } from "./videos.ts";

/** How much a match in each field of a video counts: the title says most of what a video is about. */
const FIELDS = [
  { weight: 3, text: (video: Video) => video.title },
  { weight: 2, text: (video: Video) => video.channel ?? "" },
  { weight: 2, text: (video: Video) => video.tags.join(" ") },
  { weight: 1, text: (video: Video) => video.note ?? "" },
] as const;

/** The words of a text, in lower case and without accents: `L'Été, à Paris` gives `l`, `ete`, `a`, `paris`. */
export function words(text: string): string[] {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

/** The typos a word of the query may hold and still match. */
const tolerance = (term: string) => (term.length >= 8 ? 2 : term.length >= 4 ? 1 : 0);

/** The edits (insertion, deletion, substitution, or swap of two letters beside each other) from `a` to `b`. */
export function distance(a: string, b: string): number {
  const rows = [...Array(a.length + 1)].map((_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) rows[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      rows[i][j] = Math.min(rows[i - 1][j] + 1, rows[i][j - 1] + 1, rows[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) rows[i][j] = Math.min(rows[i][j], rows[i - 2][j - 2] + 1);
    }
  }
  return rows[a.length][b.length];
}

/**
 * How well a word of the query matches a word of a video, from 1 for the same word to 0 for none: its start, then a
 * part of it from 3 letters on, then the word or its start with a typo.
 */
export function wordMatch(term: string, word: string): number {
  if (word === term) return 1;
  if (word.startsWith(term)) return 0.9;
  if (term.length >= 3 && word.includes(term)) return 0.7;
  const allowed = tolerance(term);
  if (!allowed) return 0;
  if (distance(term, word) <= allowed) return 0.6;
  // A typo in the start of a longer word: `lincon` for `lincoln`, as typed so far.
  if (word.length > term.length && distance(term, word.slice(0, term.length)) <= allowed) return 0.5;
  return 0;
}

/** How well a video matches every word of the query; 0 when one of them is nowhere in it. */
function relevance(terms: readonly string[], fields: readonly { weight: number; words: string[] }[]): number {
  let total = 0;
  for (const term of terms) {
    let best = 0;
    for (const { weight, words } of fields) {
      for (const word of words) best = Math.max(best, weight * wordMatch(term, word));
    }
    if (!best) return 0;
    total += best;
  }
  return total;
}

/**
 * The videos that match every word of `query`, watched or not, the best match first, and at the same relevance the
 * newest first. Null when the query holds no word: there is then nothing to search.
 */
export function search(videos: readonly Video[], query: string): Video[] | null {
  const terms = words(query);
  if (!terms.length) return null;
  return videos
    .map((video) => ({ video, score: relevance(terms, FIELDS.map(({ weight, text }) => ({ weight, words: words(text(video)) }))) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || b.video.addedAt.localeCompare(a.video.addedAt))
    .map(({ video }) => video);
}
