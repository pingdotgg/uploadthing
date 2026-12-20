import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";

import { blogParams } from "../src/app/(api)/api/og/utils.ts";

const source = await readFile(
  new URL("../src/app/(api)/api/og/blog/route.tsx", import.meta.url),
  "utf8",
);
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
});
const require = createRequire(import.meta.url);

test("blog route rejects invalid input before loading fonts and caches valid responses", async () => {
  let fontLoads = 0;
  const exports = {};
  runInNewContext(outputText, {
    exports,
    Response,
    require: (id) => {
      if (id === "../utils") {
        return {
          blogParams,
          getFont: async () => {
            fontLoads++;
            return {
              400: new ArrayBuffer(0),
              700: new ArrayBuffer(0),
              900: new ArrayBuffer(0),
            };
          },
        };
      }
      if (id === "next/og") {
        return {
          ImageResponse: class extends Response {
            constructor(_element, options) {
              super(null, options);
            }
          },
        };
      }
      return require(id);
    },
  });

  const input = {
    title: "Announcing Uploadthing v7",
    authors: [
      { name: "Theo", role: "CEO", src: "http://localhost/avatar.png" },
    ],
  };
  const request = () =>
    new Request(
      `https://docs.uploadthing.com/api/og/blog?input=${encodeURIComponent(JSON.stringify(input))}`,
    );
  assert.equal((await exports.GET(request())).status, 400);
  assert.equal(fontLoads, 0);

  input.authors[0].src = "https://github.com/t3dotgg.png";
  const response = await exports.GET(request());
  assert.equal(response.status, 200);
  assert.equal(fontLoads, 1);
  assert.equal(
    response.headers.get("Cache-Control"),
    "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
  );
});
