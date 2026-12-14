import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { bilvaOpenApiDocument } from "../src/docs/openapi.js";
const text = (file: string) => readFileSync(file, "utf8").replaceAll("\r\n", "\n");
const app = resolve("../bilva-app-backend/src");
const files = (folder: string) =>
  readdirSync(folder, { recursive: true, encoding: "utf8" })
    .filter((n) => n.endsWith(".ts"))
    .map((n) => n.replaceAll("\\", "/"))
    .sort();

test("same commerce code on the CRM and storefront API", () => {
  assert.deepEqual(files("src"), files(app));
  for (const name of files("src")) {
    if (["server.ts", "lib/config/env.ts", "routes/index.ts"].includes(name)) continue;
    assert.equal(text("src/" + name), text(app + "/" + name), name);
  }
  const mounts = (dir: string) =>
    text(dir + "/routes/index.ts")
      .split("\n")
      .filter((l) => l.includes("mount("));
  assert.deepEqual(mounts("src"), mounts(app));
});

test("API operations are included in the OpenAPI document", () => {
  const documented = Object.entries(bilvaOpenApiDocument.paths).flatMap(([p, v]) =>
    Object.keys(v ?? {})
      .filter((m) => ["post", "get", "put", "patch", "delete"].includes(m))
      .map((m) => m + " " + p.replace(/\{[^}]+\}/g, ":id").replace(/\/$/, "")),
  );
  const prefixes = new Map(
    [...text("src/routes/index.ts").matchAll(/mount\("([^"]+)", (\w+)\)/g)].map((m) => [m[2], m[1]]),
  );
  const implemented = ["post /api/v1/enquiries"];
  for (const name of files("src/routes")) {
    for (const [, router, method, path] of text("src/routes/" + name).matchAll(
      /(\w+Router)\.(get|post|put|patch|delete)\(\s*"([^"]+)"/g,
    )) {
      implemented.push(
        method + " /api/v1" + prefixes.get(router) + (path === "/" ? "" : path.replace(/:\w+/g, ":id")),
      );
    }
  }
  assert.deepEqual(implemented.sort(), documented.sort());
});
