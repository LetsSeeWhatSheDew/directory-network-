"use client";
// app/for-dispensaries/ReportPager.tsx: keeps every letter page of the market
// report whole (Dec 30, 2026). Pages 1 and 2 used to run past 11in and print
// cut off the store table, the offer and both footers. Each page now holds
// what fits on 8.5 x 11 in; when a store's numbers run longer than the page
// (more stores, longer findings or store names), its last section moves onto a
// continuation page with the same top bar and footer, a long table or list
// splits between rows (a table keeps its header row, the heading says
// "continued"), and every footer is renumbered "n / N".
//
// What may move: a page's direct `.mr-sec` children. What may split: the one
// `[data-split]` element in a section, between its children. Runs once the
// fonts are in and again just before printing, always measured in the letter
// layout (`.mr-letter`, even on a phone), so print and PDF get whole pages.
// Without JavaScript a long page grows (CSS min-height) instead of hiding
// anything.
import { useEffect, useRef } from "react";

const LETTER = 1056; // 11in in CSS px
const KEEP = 2; // rows a split section keeps under its heading, when it isn't alone on the page

const tall = (page: HTMLElement) => page.getBoundingClientRect().height > LETTER + 0.5;
const secs = (page: HTMLElement) => Array.from(page.children).filter((c): c is HTMLElement => c.classList.contains("mr-sec"));

/** The page after `page` that takes its overflow: an existing continuation, or a new one. */
function nextPage(root: HTMLElement, page: HTMLElement): HTMLElement {
  const nx = page.nextElementSibling;
  if (nx instanceof HTMLElement && nx.classList.contains("mr-cont")) return nx;
  const c = document.createElement("section");
  c.className = "mr-page mr-cont";
  const top = root.querySelector(":scope > .mr-page > .mr-top[data-inner]") ?? page.querySelector(":scope > .mr-top");
  if (top) c.append(top.cloneNode(true));
  const foot = page.querySelector(":scope > .mr-foot");
  if (foot) c.append(foot.cloneNode(true));
  page.after(c);
  return c;
}

/** Put `block` first on page `c`, under its top bar (blocks move from the end, so order holds). */
function putFirst(c: HTMLElement, block: HTMLElement) {
  const top = c.querySelector(":scope > .mr-top");
  c.insertBefore(block, top ? top.nextSibling : c.firstChild);
}

/** The heading a continued section repeats: its own, or the page title above it. */
function headingFor(sec: HTMLElement): HTMLElement | null {
  const first = sec.firstElementChild;
  if (first instanceof HTMLElement && /^H[23]$/.test(first.tagName)) return first;
  for (let s = sec.previousElementSibling; s; s = s.previousElementSibling) if (s instanceof HTMLElement && s.tagName === "H2") return s;
  return null;
}

function continued(h: HTMLElement): HTMLElement {
  const c = h.cloneNode(true) as HTMLElement;
  c.removeAttribute("id");
  c.classList.remove("first", "flat");
  if (!/\(continued\)\s*$/.test(c.textContent || "")) c.append(" (continued)");
  return c;
}

/** Split `sec` so `page` fits: its last rows (and its notes) go to the next page.
 *  false = it can't split, or keeping KEEP rows here still doesn't fit (then
 *  nothing changed and the caller moves the whole section). */
function split(root: HTMLElement, page: HTMLElement, sec: HTMLElement, alone: boolean): boolean {
  const list = sec.querySelector<HTMLElement>("[data-split]");
  const keep = alone ? 1 : KEEP;
  if (!list || list.children.length <= keep) return false;
  const chain: HTMLElement[] = []; // the section's descendants down to the list
  for (let n: HTMLElement | null = list; n && n !== sec; n = n.parentElement) chain.unshift(n);
  const after: ChildNode[] = []; // what follows the list in the section (its notes) ends the section
  for (let s = chain[0].nextSibling; s; s = s.nextSibling) after.push(s);

  const part = sec.cloneNode(false) as HTMLElement;
  part.removeAttribute("id");
  const head = headingFor(sec);
  if (head) part.append(continued(head));
  let at: HTMLElement = part;
  for (const n of chain) {
    const c = n.cloneNode(false) as HTMLElement;
    c.removeAttribute("id");
    if (n.tagName === "TABLE") {
      for (const k of Array.from(n.children)) if (/^(CAPTION|COLGROUP|THEAD)$/.test(k.tagName)) c.append(k.cloneNode(true));
      const label = n.getAttribute("aria-label");
      if (label) c.setAttribute("aria-label", `${label} (continued)`);
    }
    at.append(c);
    at = c;
  }
  const rest = at;
  part.append(...after);
  const cont = nextPage(root, page);
  putFirst(cont, part);
  while (tall(page) && list.children.length > keep) rest.prepend(list.lastElementChild!);
  if (!tall(page) || alone) {
    if (list.tagName === "OL") rest.setAttribute("start", String(((list as HTMLOListElement).start || 1) + list.children.length));
    return true;
  }
  // Even KEEP rows don't fit under the heading here: undo, and let the whole section move.
  list.append(...Array.from(rest.children));
  sec.append(...after);
  part.remove();
  if (!secs(cont).length) cont.remove();
  return false;
}

function fit(root: HTMLElement, page: HTMLElement) {
  for (let guard = 0; guard < 400 && tall(page); guard++) {
    const blocks = secs(page);
    const last = blocks[blocks.length - 1];
    if (!last) return; // nothing on this page may move
    const alone = blocks.length === 1;
    if (split(root, page, last, alone)) continue;
    if (alone) return; // one section, taller than a page and can't split: moving it wouldn't help
    putFirst(nextPage(root, page), last);
  }
}

function paginate(root: HTMLElement) {
  const x = window.scrollX;
  const y = window.scrollY;
  root.classList.add("mr-letter");
  try {
    for (let i = 0; i < 60; i++) {
      const pages = root.querySelectorAll<HTMLElement>(":scope > .mr-page");
      if (i >= pages.length) break;
      fit(root, pages[i]);
    }
    const pages = root.querySelectorAll<HTMLElement>(":scope > .mr-page");
    pages.forEach((p, i) => {
      const n = p.querySelector(":scope > .mr-foot .mr-pn");
      if (n) n.textContent = `${i + 1} / ${pages.length}`;
    });
  } finally {
    root.classList.remove("mr-letter");
    root.dataset.paged = String(root.querySelectorAll(":scope > .mr-page").length);
  }
  if (window.scrollX !== x || window.scrollY !== y) window.scrollTo(x, y);
}

export default function ReportPager() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const root = ref.current?.closest<HTMLElement>(".mr-root");
    if (!root) return;
    let live = true;
    const run = () => {
      if (live) paginate(root);
    };
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(run, run);
    window.addEventListener("beforeprint", run);
    return () => {
      live = false;
      window.removeEventListener("beforeprint", run);
    };
  }, []);
  return <span ref={ref} hidden />;
}
