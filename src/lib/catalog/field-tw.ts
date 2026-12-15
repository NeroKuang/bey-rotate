import data from "./field-tw-data.json";

export const bladeNames: Readonly<Record<string, string>> = data.names;

// The product code describes the factory combo, not an arbitrary player build.
export function bladeKeys(code: string) {
  const parts = code.split(".");
  if (parts.length === 1) return ["blade|" + code + "||main"];
  const [chip, body] = parts;
  return [
    "blade|" + chip + "|CX|chip",
    "blade|" + body + "|CX|" + (parts.length === 4 ? "metal" : "main"),
  ];
}

export const productAliases = new Map<string, string>();
for (const [code, sku] of Object.entries(data.products)) {
  const keys = bladeKeys(code);
  const title = keys.map((key) => bladeNames[key]).join("");
  for (const key of keys) {
    const previous = productAliases.get(key);
    productAliases.set(
      key,
      [previous, sku, sku.replace("-", ""), title].filter(Boolean).join(" "),
    );
  }
}
