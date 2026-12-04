import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type { Page } from "playwright";
import { card, field, ID, openView, paste, row, storedVideo, storedVideos, useBrowser } from "./watch-later.ts";

useBrowser();

const JAZZ = "aaaaaaaaaaa";
const NOTED = "bbbbbbbbbbb";
const OTHER = "ccccccccccc";

const searchField = (page: Page) => page.getByRole("searchbox", { name: "Search your videos" });
const results = (page: Page) => page.getByRole("region", { name: "Search your videos" });
const found = (page: Page) => results(page).getByRole("article").evaluateAll((items) => items.map((item) => item.getAttribute("data-video-id")));

describe("search", () => {
  test("finds watched videos and those to watch by their title, channel, tags or note, best first, in place of the rows", async () => {
    const { page } = await openView({
      storage: {
        videos: [
          storedVideo(JAZZ, { title: "Intro to modal jazz", tags: ["Music/Jazz"] }),
          // Watched, and Hide watched is on: a search finds it all the same.
          storedVideo(NOTED, { title: "A talk", note: "The part on jazz at 12:00", watched: true, score: 4, watchedAt: "2026-02-01T00:00:00.000Z" }),
          storedVideo(OTHER, { title: "Rust for beginners", channel: "No Boilerplate" }),
        ],
      },
    });
    await row(page, "No tag").getByRole("article").waitFor();
    assert.equal(await card(page, NOTED).count(), 0, "the watched video is hidden");

    await searchField(page).fill("Jazz");
    await results(page).getByText("2 videos found").waitFor();
    assert.deepEqual(await found(page), [JAZZ, NOTED], "the title counts more than the note");
    assert.equal(await row(page, "No tag").count(), 0, "the rows give way to the results");
    await card(page, JAZZ).getByRole("list", { name: "Tags" }).getByText("Music/Jazz").waitFor();
    await card(page, NOTED).getByText("Watched", { exact: true }).first().waitFor();

    // A typo, another case, and the channel.
    await searchField(page).fill("boilerplte");
    await results(page).getByText("1 video found").waitFor();
    assert.deepEqual(await found(page), [OTHER]);

    await searchField(page).fill("cooking");
    await results(page).getByText("No video matches “cooking”.").waitFor();

    await searchField(page).fill("");
    await row(page, "No tag").getByRole("article").first().waitFor();
    assert.equal(await results(page).count(), 0);
  });

  test("a YouTube URL pasted in the search field is searched, not added; one added from the field ends the search", async () => {
    const { page, host } = await openView({ storage: { videos: [storedVideo()] } });
    await card(page).waitFor();

    assert.equal(await paste(page, "input[type=search]", `https://youtu.be/${OTHER}`), false, "the View leaves the paste to the search field");
    assert.equal((await storedVideos(host)).length, 1);

    await searchField(page).fill("nothing like it");
    await results(page).waitFor();
    await field(page).fill(`https://youtu.be/${OTHER}`);
    await field(page).press("Enter");
    await card(page, OTHER).waitFor();
    assert.equal(await searchField(page).inputValue(), "");
    assert.equal(await results(page).count(), 0);
    await card(page, ID).waitFor();
  });
});
