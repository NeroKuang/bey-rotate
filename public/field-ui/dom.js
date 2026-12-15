const el = (id) => document.getElementById(id);
const btn = (label, fn) => {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = label;
  b.onclick = fn;
  return b;
};
const n = (tag, val, cls) => {
  const e = document.createElement(tag);
  e.textContent = val;
  if (cls) e.className = cls;
  return e;
};
const opt = (label, val) => new Option(label, val);

export { btn, el, n, opt };
