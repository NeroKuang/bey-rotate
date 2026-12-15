// Run node scripts/field-links.mjs after updating docs/field-names-tw.md.
// Use --check in CI to detect stale or unsourced labels.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
const root = path.dirname(fileURLToPath(import.meta.url));
const preview = fs.existsSync(path.join(root, "dist/catalog.js"));
const input = fs.readFileSync(
  path.join(root, preview ? "field-names-tw.md" : "../docs/field-names-tw.md"),
  "utf8",
);
const catalog = JSON.parse(
  fs.readFileSync(
    path.join(
      root,
      preview ? "field-tw-data.json" : "../src/lib/catalog/field-tw-data.json",
    ),
    "utf8",
  ),
);
const output = path.join(
  root,
  preview ? "dist/links.js" : "../public/field-ui/links.js",
);
const rows = [];
const seen = new Set();
for (const line of input.split("\n")) {
  if (!line.startsWith("| ") || !line.includes("](<https://")) continue;
  const [, sku, code, title, link] = line.split("|").map((x) => x.trim());
  const url = link.match(/^\[[^\]]+\]\(<(https:\/\/[^>]+)>\)$/)?.[1];
  assert.ok(url, code);
  const parsed = new URL(url);
  assert.ok(
    !parsed.username && !parsed.password && parsed.protocol === "https:",
  );
  assert.equal(catalog.products[code], sku, code);
  assert.ok(!seen.has(code), "Duplicate product " + code);
  const parts = code.split(".");
  const full =
    parts.length === 1
      ? catalog.names["blade|" + code + "||main"]
      : catalog.names["blade|" + parts[0] + "|CX|chip"] +
        catalog.names[
          "blade|" + parts[1] + "|CX|" + (parts.length === 4 ? "metal" : "main")
        ];
  assert.equal(full, title, "Unexpected display name for " + code);
  seen.add(code);
  rows.push([sku, code, title, url]);
}
assert.equal(
  rows.length,
  Object.keys(catalog.products).length,
  "Source coverage",
);
const generated =
  "// Generated from field-names-tw.md with field-links.mjs. Keep citations with their exact product codes.\nexport const rows = [\n" +
  rows.map((row) => "  " + JSON.stringify(row) + ",").join("\n") +
  "\n];\n";
if (process.argv.includes("--check")) {
  if (!fs.existsSync(output) || fs.readFileSync(output, "utf8") !== generated)
    throw Error("Rebuild links.js from the Taiwan label sources.");
} else fs.writeFileSync(output, generated);
console.log("Verified " + seen.size + " product sources.");
