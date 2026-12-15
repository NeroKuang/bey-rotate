import { el, n } from "./dom.js";
import { rows } from "./links.js";

// Sources refer to factory products. Custom combinations and individual CX
// components have no claim to a matching official product name.
const dialog = el("nameDialog");
const input = el("findName");
const list = el("nameList");
const filters = el("nameFilters");
const fold = (value) =>
  value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s./／·\-–—]+/g, "");
const products = rows.map(([sku, code, title, link]) => ({
  sku,
  code,
  title,
  link,
  official: new URL(link).hostname === "shop.funbox.com.tw",
  key: fold([sku, code, title].join(" ")),
}));
let filter = "all";
function renderSources() {
  const terms = input.value.trim().split(/\s+/).map(fold);
  const found = products.filter((p) =>
    terms.every((term) => p.key.includes(term)),
  );
  const official = found.filter((p) => p.official).length;
  const result = found.filter(
    (p) => filter === "all" || p.official === (filter === "official"),
  );
  for (const button of filters.children) {
    const type = button.dataset.scope;
    button.setAttribute("aria-pressed", String(filter === type));
    button.textContent =
      type === "all"
        ? "全部 " + found.length
        : type === "official"
          ? "麗嬰 " + official
          : "參考 " + (found.length - official);
  }
  const items = document.createDocumentFragment();
  for (const p of result) {
    const a = n("a", "", "sourceRow");
    a.href = p.link;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    const text = n("span", "");
    text.append(n("strong", p.title), n("small", p.sku + " · " + p.code));
    const tag = n(
      "span",
      p.official ? "麗嬰刊載 ↗" : "通路／圖鑑 ↗",
      p.official ? "verified" : "",
    );
    a.append(text, tag);
    a.setAttribute(
      "aria-label",
      [
        p.sku,
        p.title,
        p.official ? "麗嬰來源" : "通路或圖鑑來源",
        "另開分頁",
      ].join(" "),
    );
    items.append(a);
  }
  if (!result.length)
    items.append(
      n(
        "p",
        found.length
          ? "此分類沒有符合品名，請切換到「全部」。"
          : "查無對照，請改用戰刃名稱或商品編號。",
        "tip",
      ),
    );
  list.replaceChildren(items);
  list.scrollTop = 0;
  el("nameStatus").textContent = "符合的商品共 " + result.length + " 筆";
}
function openSources() {
  filter = "all";
  const current = el("setupForm").hidden
    ? el("buildQuery").value
    : el("search-blade")?.value || el("search-chip")?.value || "";
  const q = current.split(/[／/ ]/)[0];
  input.value = q && products.some((p) => p.key.includes(fold(q))) ? q : "";
  renderSources();
  dialog.showModal();
}
for (const button of document.querySelectorAll("[data-view-names]")) {
  button.hidden = false;
  button.onclick = openSources;
}
for (const button of filters.children)
  button.onclick = () => {
    filter = button.dataset.scope;
    renderSources();
  };
input.oninput = renderSources;
el("closeNames").onclick = () => dialog.close();
