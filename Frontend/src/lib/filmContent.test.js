import test from "node:test";
import assert from "node:assert/strict";
import { youtubeEmbedUrl } from "./filmContent.js";

test("official watch links and short links use a fixed privacy-enhanced player", () => {
  assert.equal(youtubeEmbedUrl("https://www.youtube.com/watch?v=8g18jFHCLXk&feature=share"), "https://www.youtube-nocookie.com/embed/8g18jFHCLXk");
  assert.equal(youtubeEmbedUrl("https://youtu.be/8g18jFHCLXk"), "https://www.youtube-nocookie.com/embed/8g18jFHCLXk");
});

test("other providers, deceptive domains and malformed identifiers are never embedded", () => {
  for (const value of ["", "javascript:alert(1)", "http://www.youtube.com/watch?v=8g18jFHCLXk", "https://youtube.com.evil.test/watch?v=8g18jFHCLXk", "https://www.youtube.com/watch?v=bad", "https://example.com/trailer.mp4"]) {
    assert.equal(youtubeEmbedUrl(value), null);
  }
});
