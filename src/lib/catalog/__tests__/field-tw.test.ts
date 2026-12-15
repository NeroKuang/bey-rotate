import { readFileSync } from "node:fs";
import { describe, it, expect } from "vitest";
import { bladeKeys, bladeNames, productAliases } from "../field-tw";
import { products } from "../field-tw-data.json";

describe("Taiwan blade labels", () => {
  it("matches each sourced product and covers every display override", () => {
    const source = readFileSync("docs/field-names-tw.md", "utf8");
    const rows = source
      .split("\n")
      .filter((line) => line.startsWith("| ") && line.includes("](<https://"));
    expect(rows.length).toBe(Object.keys(products).length);
    const covered = new Set<string>();
    for (const row of rows) {
      const [, sku, code, title] = row.split("|").map((field) => field.trim());
      expect(products[code as keyof typeof products]).toBe(sku);
      const keys = bladeKeys(code);
      expect(keys.map((key) => bladeNames[key]).join("")).toBe(title);
      for (const key of keys) {
        covered.add(key);
        expect(productAliases.get(key)).toContain(title);
        expect(productAliases.get(key)).toContain(sku);
      }
    }
    expect([...covered].sort()).toEqual(Object.keys(bladeNames).sort());
  });
  it("keeps CX main and metal blades with the same code separate", () => {
    expect(productAliases.get("blade|Fr|CX|main")).toContain("鳳凰閃焰");
    expect(productAliases.get("blade|Fr|CX|main")).not.toContain("騎士堡壘");
    expect(productAliases.get("blade|Fr|CX|metal")).toContain("騎士堡壘");
    expect(productAliases.get("blade|Fr|CX|metal")).not.toContain("鳳凰閃焰");
  });
});
