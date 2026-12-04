import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { distance, search, wordMatch, words } from "../src/lib/search.ts";
import type { Video } from "../src/lib/videos.ts";

const video = (videoId: string, rest: Partial<Video> = {}): Video => ({
  videoId,
  title: `Title ${videoId}`,
  addedAt: "2026-01-01T00:00:00.000Z",
  watched: false,
  tags: [],
  metaStatus: "ok",
  ...rest,
});

const ids = (found: Video[] | null) => found?.map((item) => item.videoId);

describe("words", () => {
  test("are in lower case, without accents, split on anything but letters and digits", () => {
    assert.deepEqual(words("L'Été, à Paris — 2024!"), ["l", "ete", "a", "paris", "2024"]);
    assert.deepEqual(words("Music/Jazz"), ["music", "jazz"]);
    assert.deepEqual(words("  "), []);
  });
});

describe("distance", () => {
  test("counts insertions, deletions, substitutions and swaps of two letters beside each other", () => {
    assert.equal(distance("jazz", "jazz"), 0);
    assert.equal(distance("jaz", "jazz"), 1);
    assert.equal(distance("jzaz", "jazz"), 1);
    assert.equal(distance("rust", "rest"), 1);
    assert.equal(distance("kitten", "sitting"), 3);
  });
});

describe("wordMatch", () => {
  test("ranks the same word, then its start, then a part of it, then a typo", () => {
    assert.equal(wordMatch("jazz", "jazz"), 1);
    assert.equal(wordMatch("jaz", "jazzy"), 0.9);
    assert.equal(wordMatch("script", "typescript"), 0.7);
    assert.equal(wordMatch("jzaz", "jazz"), 0.6);
    assert.equal(wordMatch("lincon", "lincolnshire"), 0.5);
  });

  test("allows no typo below 4 letters, one up to 7, two from 8", () => {
    assert.equal(wordMatch("cat", "car"), 0);
    assert.equal(wordMatch("rusr", "rust"), 0.6);
    assert.equal(wordMatch("rsur", "rust"), 0);
    assert.equal(wordMatch("conferance", "conference"), 0.6);
    assert.equal(wordMatch("konferanse", "conference"), 0);
  });

  test("finds no part of a word for a word of the query under 3 letters", () => {
    assert.equal(wordMatch("az", "jazz"), 0);
  });
});

describe("search", () => {
  const videos = [
    video("title", { title: "Intro to modal jazz", addedAt: "2026-01-01T00:00:00.000Z" }),
    video("channel", { title: "Live at the club", channel: "Jazz at Lincoln Center", addedAt: "2026-01-02T00:00:00.000Z" }),
    video("tag", { title: "Kind of Blue", tags: ["Music/Jazz"], addedAt: "2026-01-03T00:00:00.000Z" }),
    video("note", { title: "A talk", note: "Le passage sur le jazz modal à 12:00", watched: true, score: 4, addedAt: "2026-01-04T00:00:00.000Z" }),
    video("other", { title: "Rust for beginners", channel: "No Boilerplate" }),
  ];

  test("is null when the query holds no word", () => {
    assert.equal(search(videos, ""), null);
    assert.equal(search(videos, " — "), null);
  });

  test("finds a word in the title, the channel, the tags and the note, watched videos too, the title first", () => {
    assert.deepEqual(ids(search(videos, "jazz")), ["title", "tag", "channel", "note"]);
  });

  test("needs every word of the query, each anywhere in the video", () => {
    assert.deepEqual(ids(search(videos, "jazz modal")), ["title", "note"]);
    assert.deepEqual(ids(search(videos, "jazz rust")), []);
  });

  test("ignores case and accents, and tolerates a typo", () => {
    assert.deepEqual(ids(search(videos, "PASSAGE")), ["note"]);
    assert.deepEqual(ids(search([video("e", { title: "Résumé d'été" })], "resume ete")), ["e"]);
    assert.deepEqual(ids(search(videos, "boilerplte")), ["other"]);
  });

  test("puts the newest first at the same relevance", () => {
    const same = [video("old", { title: "Jazz", addedAt: "2026-01-01T00:00:00.000Z" }), video("new", { title: "Jazz", addedAt: "2026-02-01T00:00:00.000Z" })];
    assert.deepEqual(ids(search(same, "jazz")), ["new", "old"]);
  });
});
