// Only serve photos for keyed, unambiguous blade snapshots. Verified against
// https://github.com/go-shoot/x/tree/0d257c2f6e612f59380043d08430d75885f8c9f9/img/blade
// Codes in this manifest, never uploaded labels, determine the URL.
const images = new Map();
const sourceRoot = "https://go-shoot.github.io/x/img/blade/";
const cached = new Map([
  ["SlWl", "UX-08"],
  ["KnMl", "UX-10"],
  ["WzRd", "UX-03"],
  ["DrSw", "BX-01"],
  ["PhWn", "BX-23"],
  ["CX/metal/Tr", "CX-19"],
]);
const groups = [
  [
    "",
    "main",
    "鋼鐵戰刃",
    "AgRm ArPg BlGr BlSh BrSc BsVl BtGs Bumb Capt CbDg CbDr Chew ClMr CrCl CrCr CrGr CyEy DCS DGS DRS DZS Dart Doct DrBs DrDg DrSt DrSw DrSw2 Gene GhCr GlRc GlVl Gree Grog GtTc HlCh HlHm HlNt HlSc HlSc2 HrSh Hulk HvRn ImDr Iron JgCl KnLn KnMl KnSh KnSh2 KnYl LLd_r LLd_u LnCl LnCr LsDg Luke Mand MdSt Mega Mile Mist MmCr MmTs Moff MtDg Obiw Opal Opme OrCl PhFt PhRd PhWn PtSw RLn Redh RhHr S2 SPg ScSp SgSp ShDr ShEd ShGl ShKn ShSc ShSh ShSr Shoc SlWl SmCl SmSb SmSt SpCw Spid Star Stor Than TrPr TrSp TyBt TyRr UnSt V2 Veno VkHc VnLc VpTl WhWv WsTg WyGl WyHv WzAr WzAr2 WzRd X2",
  ],
  ["CX", "main", "主要戰刃", "An Ar Bl Br Bs Dr Ec Fl Fn Fr Ft Hn Mg Rp Vl Wr"],
  ["CX", "metal", "金屬戰刃", "Bl Dl Fc Fr Hr Rg Tr Wh"],
];
for (const [line, group, label, codes] of groups) {
  for (const code of codes.split(" ")) {
    const id = ["blade", code, line, group].join("|");
    const path = (line ? line + "/" + group + "/" : "") + code;
    const source = sourceRoot + path + ".png";
    const sku = cached.get(path);
    const url = sku
      ? new URL("./photos/" + code + ".png", import.meta.url).href
      : source;
    const official = sku
      ? "https://beyblade.takaratomy.co.jp/" +
        (sku === "BX-23" ? "" : "english/") +
        "beyblade-x/lineup/" +
        sku.replace("-", "").toLowerCase() +
        ".html"
      : null;
    images.set(id, { id, code, label, url, source, sku, official });
  }
}

export function findPhoto(key) {
  if (typeof key !== "string" || key.length > 2048) return null;
  let ids;
  try {
    ids = JSON.parse(key);
  } catch {
    return null;
  }
  if (
    !Array.isArray(ids) ||
    ids.includes("legacy") ||
    ids.some((id) => typeof id !== "string")
  )
    return null;
  const candidates = ids.filter((id) =>
    /^blade\|[^|]+\|[^|]*\|(main|metal)$/.test(id),
  );
  return candidates.length === 1 ? (images.get(candidates[0]) ?? null) : null;
}

// Paint the BR monogram until the actual PNG is ready. A missing image never
// leaves a broken thumbnail, a false caption or an inactive button in the tab order.
export function photoTile(photo, options = {}) {
  const { name, show, large = false, caption = false } = options;
  const tile = document.createElement("span");
  tile.className = "emblem";
  if (!photo || !show) tile.setAttribute("aria-hidden", "true");
  if (!photo) return tile;
  const img = document.createElement("img");
  img.alt = "";
  img.referrerPolicy = "no-referrer";
  img.decoding = "async";
  if (!large) img.loading = "lazy";
  img.onload = () => {
    if (!img.naturalWidth) return;
    tile.classList.add("loaded");
    if (!show) return;
    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "viewBlade";
    trigger.setAttribute(
      "aria-label",
      "查看" + name + "的" + photo.label + "圖片",
    );
    trigger.setAttribute("aria-haspopup", "dialog");
    trigger.onclick = () => show(photo, name);
    if (caption) {
      const text = document.createElement("span");
      text.textContent = photo.label + " · " + name;
      trigger.append(text);
    }
    tile.append(trigger);
  };
  img.onerror = () => {
    img.remove();
    tile.setAttribute("aria-hidden", "true");
  };
  tile.append(img);
  img.src = photo.url;
  return tile;
}

export function showPhoto(photo, name) {
  const dialog = document.getElementById("bladeDialog");
  dialog.querySelector("h2").textContent = name + " · " + photo.label;
  const asset = dialog.querySelector(".largeBlade");
  asset.replaceChildren(photoTile(photo, { large: true }));
  const link = dialog.querySelector(".stockProduct");
  link.hidden = !photo.official;
  if (photo.official) {
    link.href = photo.official;
    link.textContent = "原廠商品 " + photo.sku + " ↗";
  } else link.removeAttribute("href");
  dialog.querySelector(".photoSource").href = photo.source;
  dialog.showModal();
}

// The scorecard uses match snapshots. A library edit/deletion, selecting another
// practice build or a Ban must never substitute an unrelated picture on pause.
export function coverKey(
  draft,
  opener,
  { nextPick, reachedTarget, exact, configKey },
) {
  if (!draft) return opener ? exact(opener) : "";
  if (!draft.ready) return "";
  const i = reachedTarget(draft)
    ? draft.rounds.at(-1)?.home
    : nextPick(draft, "home");
  if (!Number.isInteger(i) || draft.banHome.includes(i)) return "";
  return configKey(draft.homePartIds?.[i]) || "";
}
