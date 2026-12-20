import assert from "node:assert/strict";
import { test } from "node:test";

import { blogParams } from "../src/app/(api)/api/og/utils.ts";

const author = {
  name: "Julius Marminge",
  role: "Software Engineer",
  src: "https://github.com/juliusmarminge.png",
};
const input = { title: "Announcing Uploadthing v7", authors: [author] };
const decode = (value) =>
  blogParams.decodeRequest(
    new Request(
      `https://docs.uploadthing.com/api/og/blog?input=${encodeURIComponent(JSON.stringify(value))}`,
    ),
  );

test("existing blog and preview avatar URLs round-trip", () => {
  for (const src of [
    author.src,
    "https://github.com/markflorkowski.png",
    "https://github.com/t3dotgg.png",
    "https://avatars.githubusercontent.com/u/89191727?s=200&v=4",
  ]) {
    const value = { ...input, authors: [{ ...author, src }] };
    const result = blogParams.decodeRequest(
      new Request(
        `https://docs.uploadthing.com/api/og/blog?${blogParams.toSearchString(value)}`,
      ),
    );
    assert.equal(result.success, true);
    assert.deepEqual(result.data.input, value);
  }
});

test("invalid avatar URLs fail validation without throwing", () => {
  for (const src of [
    "not a URL",
    "/avatar.png",
    "http://github.com/avatar.png",
    "data:image/png;base64,AA==",
    "file:///etc/hosts",
    "https://127.0.0.1/avatar.png",
    "https://example.com/avatar.png",
    "https://github.com.example.com/avatar.png",
    "https://sub.github.com/avatar.png",
    "https://github.com@localhost/avatar.png",
    "https://user:password@github.com/avatar.png",
    "https://github.com:8443/avatar.png",
    `https://github.com/${"a".repeat(2048)}`,
  ]) {
    const value = { ...input, authors: [{ ...author, src }] };
    assert.equal(decode(value).success, false, src);
    assert.throws(() => blogParams.toSearchString(value));
  }
});

test("author and text limits accept boundaries and reject excess", () => {
  const value = {
    title: "t".repeat(200),
    authors: Array.from({ length: 4 }, () => ({
      ...author,
      name: "n".repeat(100),
      role: "r".repeat(100),
    })),
  };
  assert.equal(decode(value).success, true);
  assert.equal(decode({ ...value, title: "t".repeat(201) }).success, false);
  assert.equal(
    decode({ ...value, authors: [...value.authors, author] }).success,
    false,
  );
  for (const field of ["name", "role"]) {
    assert.equal(
      decode({ ...input, authors: [{ ...author, [field]: "x".repeat(101) }] })
        .success,
      false,
    );
  }
});

test("missing and malformed input fail validation", () => {
  for (const query of ["", "?input=not-json", "?input=null", "?input={}"]) {
    assert.equal(
      blogParams.decodeRequest(
        new Request(`https://docs.uploadthing.com/api/og/blog${query}`),
      ).success,
      false,
    );
  }
});
