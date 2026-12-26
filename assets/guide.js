/* Skypane guide: search, menu, light/dark, tabs, step ticks, pictures. No outside services; works from a folder too. */
(function () {
  "use strict";
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const body = document.body, root = body.dataset.root, page = body.dataset.page;
  const store = {
    get(k, d) { try { const v = localStorage.getItem("sg." + k); return v === null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { v === null ? localStorage.removeItem("sg." + k) : localStorage.setItem("sg." + k, v); } catch (e) { /* private window: just not remembered */ } }
  };

  /* the look: Skypane, light or dark */
  const lookBtn = $(".look"), lookMenu = $(".lookmenu"), lookNow = () => document.documentElement.dataset.look || "skypane";
  function markLook() { lookMenu.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b.dataset.set === lookNow())); }
  function openLook(open) { lookMenu.hidden = !open; lookBtn.setAttribute("aria-expanded", open); if (open) { markLook(); $("[aria-pressed=true]", lookMenu).focus(); } }
  lookBtn.addEventListener("click", () => openLook(lookMenu.hidden));
  lookMenu.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    document.documentElement.dataset.look = b.dataset.set; store.set("look", b.dataset.set); openLook(false); lookBtn.focus();
  });
  lookMenu.addEventListener("keydown", e => {
    if (e.key === "Escape") { e.stopPropagation(); openLook(false); lookBtn.focus(); return; }
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!step) return;
    e.preventDefault(); const all = [...lookMenu.querySelectorAll("button")]; all[(all.indexOf(document.activeElement) + step + all.length) % all.length].focus();
  });
  document.addEventListener("click", e => { if (!lookMenu.hidden && !e.target.closest(".looks")) openLook(false); });

  /* menu on a phone */
  const side = $(".side"), menu = $(".menu"), scrim = $(".scrim");
  function setMenu(open) {
    side.classList.toggle("open", open); scrim.hidden = !open; menu.setAttribute("aria-expanded", open); body.style.overflow = open ? "hidden" : "";
    if (open) { const c = $("[aria-current]", side) || $("summary", side); if (c) setTimeout(() => c.focus(), 60); } else if (side.contains(document.activeElement)) menu.focus();
  }
  menu.addEventListener("click", () => setMenu(true)); scrim.addEventListener("click", () => setMenu(false));
  side.addEventListener("keydown", e => {
    if (!side.classList.contains("open")) return;
    if (e.key === "Escape") return setMenu(false);
    if (e.key !== "Tab") return;
    const f = $$("summary, a", side).filter(x => x.offsetParent), i = f.indexOf(document.activeElement);
    if (e.shiftKey ? i <= 0 : i === f.length - 1) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); }
  });
  const here = $("[aria-current]", side);
  if (here && here.offsetTop > side.clientHeight - 120) side.scrollTop = here.offsetTop - side.clientHeight / 2;

  /* copy buttons */
  $$(".copy").forEach(b => b.addEventListener("click", async () => {
    const pre = b.parentNode.querySelector("pre");
    let ok = true;
    try { await navigator.clipboard.writeText(pre.textContent); } catch (e) {
      const r = document.createRange(); r.selectNodeContents(pre); const s = getSelection(); s.removeAllRanges(); s.addRange(r);
      try { ok = document.execCommand("copy"); } catch (x) { ok = false; }
    }
    b.textContent = ok ? "Copied" : "Press Ctrl+C"; setTimeout(() => { b.textContent = "Copy"; }, 1800);
  }));

  /* tabs: the choice (Unraid or Docker, Rule Machine or webCoRE) is remembered and used on every page */
  function pick(box, key, focus) {
    const tabs = $$('[role="tab"]', box).filter(t => t.closest(".tabs") === box);
    if (!tabs.some(t => t.dataset.key === key)) return;
    tabs.forEach(t => {
      const on = t.dataset.key === key; t.setAttribute("aria-selected", on); t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute("aria-controls")).hidden = !on; if (on && focus) t.focus();
    });
  }
  $$(".tabs").forEach(box => {
    const group = box.dataset.group, saved = store.get("tab." + group); if (saved) pick(box, saved);
    box.addEventListener("click", e => {
      const t = e.target.closest('[role="tab"]'); if (!t || t.closest(".tabs") !== box) return;
      const y = box.getBoundingClientRect().top;
      store.set("tab." + group, t.dataset.key); $$(".tabs").filter(b => b.dataset.group === group).forEach(b => pick(b, t.dataset.key));
      scrollBy({ top: box.getBoundingClientRect().top - y, behavior: "instant" });
    });
    box.addEventListener("keydown", e => {
      const t = e.target.closest('[role="tab"]'); if (!t || t.closest(".tabs") !== box) return;
      const all = $$('[role="tab"]', t.parentNode), i = all.indexOf(t);
      const n = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: all.length - 1 }[e.key]; if (n === undefined) return;
      e.preventDefault(); const go = all[(n + all.length) % all.length]; go.click(); go.focus();
    });
  });

  /* a link into a closed tab or box opens it first */
  function reveal() {
    let id = ""; try { id = decodeURIComponent(location.hash.slice(1)); } catch (e) { return; }
    const el = id && document.getElementById(id); if (!el) return;
    if (el.matches("details")) el.open = true;
    for (let p = el.parentElement; p; p = p.parentElement) {
      if (p.matches("details")) p.open = true;
      if (p.matches('[role="tabpanel"][hidden]')) pick(p.closest(".tabs"), p.dataset.key);
    }
    el.scrollIntoView({ behavior: "instant" });
  }
  addEventListener("hashchange", reveal); reveal();

  /* printing shows every tab and box */
  addEventListener("beforeprint", () => { $$("main details").forEach(d => { d.open = true; }); $$("main img").forEach(i => { i.loading = "eager"; }); });

  /* step ticks, remembered on this device */
  $$(".steps").forEach(list => {
    const ticks = $$(".step", list).filter(s => s.parentNode === list).map(s => $(".tick", s));
    const key = s => "step." + page + "." + s.closest(".step").id;
    const reset = document.createElement("button"); reset.type = "button"; reset.className = "reset"; reset.textContent = "Clear the check marks"; list.after(reset);
    const show = () => { reset.hidden = !ticks.some(t => t.getAttribute("aria-pressed") === "true"); };
    ticks.forEach(t => {
      t.setAttribute("aria-pressed", store.get(key(t)) === "1");
      t.addEventListener("click", () => { const on = t.getAttribute("aria-pressed") !== "true"; t.setAttribute("aria-pressed", on); store.set(key(t), on ? "1" : null); show(); });
    });
    reset.addEventListener("click", () => { ticks.forEach(t => { t.setAttribute("aria-pressed", "false"); store.set(key(t), null); }); show(); ticks[0].focus(); });
    show();
  });

  /* "On this page" follows along */
  const toc = $$(".toc a");
  if (toc.length) {
    const heads = toc.map(a => document.getElementById(decodeURIComponent(a.hash.slice(1))));
    let wait = 0;
    const mark = () => { wait = 0; let n = 0; heads.forEach((h, i) => { if (h && h.offsetParent && h.getBoundingClientRect().top < 130) n = i; }); toc.forEach((a, i) => a.classList.toggle("on", i === n)); };
    addEventListener("scroll", () => { if (!wait) wait = requestAnimationFrame(mark); }, { passive: true }); mark();
  }

  /* pictures: click to see larger, click again for full size */
  const big = $(".big");
  if (big.showModal) {
    $$(".zoom").forEach(a => a.addEventListener("click", e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault(); const src = $("img", a), img = new Image(); img.src = src.src; img.alt = src.alt; img.onclick = () => img.classList.toggle("full");
      $("div", big).replaceChildren(img); big.showModal();
    }));
    $("button", big).addEventListener("click", () => big.close());
    $("div", big).addEventListener("click", e => { if (e.target === e.currentTarget) big.close(); });
  }

  /* ---------- search ---------- */
  const dlg = $(".find"), input = $("input", dlg), results = $(".find-r", dlg), status = $(".find-s", dlg), filters = $(".find-f", dlg);
  let index = null, words = null, sel = 0, part = "All", loading = false;
  const norm = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[\u2018\u2019']/g, "").replace(/wi-fi/g, "wifi").replace(/[^a-z0-9.]+/g, " ").trim();
  function load() {
    if (index || loading) return; loading = true;
    const s = document.createElement("script"); s.src = root + "assets/search-index.js";   /* a script, not fetch: works from a folder */
    s.onload = () => {
      index = window.GUIDE_INDEX.map(e => ({ e, t: norm(e.t), h: norm(e.h), k: norm(e.k), b: norm(e.b) }));
      words = new Set(); index.forEach(x => (x.t + " " + x.h + " " + x.k + " " + x.b).split(" ").forEach(w => { if (w.length > 3) words.add(w); }));
      ["All", ...new Set(window.GUIDE_INDEX.map(e => e.p))].forEach(p => {
        const b = document.createElement("button"); b.type = "button"; b.textContent = p; b.setAttribute("aria-pressed", p === part);
        b.addEventListener("click", () => { part = p; $$("button", filters).forEach(x => x.setAttribute("aria-pressed", x === b)); run(); input.focus(); }); filters.append(b);
      });
      run();
    };
    s.onerror = () => { loading = false; status.textContent = "Search couldn't load. Reload the page and try again."; };
    document.head.append(s);
  }
  function near(a, b, max) {   /* small typing mistakes */
    if (Math.abs(a.length - b.length) > max) return false;
    let row = [...Array(b.length + 1).keys()];
    for (let i = 1; i <= a.length; i++) {
      const next = [i]; let low = i;
      for (let j = 1; j <= b.length; j++) { next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (next[j] < low) low = next[j]; }
      if (low > max) return false; row = next;
    }
    return row[b.length] <= max;
  }
  const STOP = new Set("a an the to of in on for my is it i do does how can with and or from at be what where when".split(" "));
  function terms(q) {
    const all = norm(q).split(" ").filter(Boolean), some = all.filter(w => !STOP.has(w));
    return (some.length ? some : all).map(w => {
      const out = new Map([[w, 1]]);
      if (w.length > 4 && w.endsWith("s")) out.set(w.slice(0, -1), .95);
      window.GUIDE_SYNONYMS.forEach(g => { if (g.some(x => norm(x) === w || (w.length > 4 && norm(x) === w.replace(/s$/, "")))) g.forEach(x => { x = norm(x); if (!out.has(x)) out.set(x, .35); }); });
      if (w.length > 3 && ![...words].some(x => x.startsWith(w))) for (const x of words) if (near(w, x, w.length > 6 ? 2 : 1)) out.set(x, .6);
      return out;
    });
  }
  const hit = (text, w) => { const i = (" " + text).indexOf(" " + w); return i < 0 ? 0 : (" " + text + " ").includes(" " + w + " ") ? 1 : .7; };
  function run() {
    if (!index) { status.textContent = "Loading…"; return; }
    const q = input.value.trim(); results.replaceChildren(); sel = 0; input.removeAttribute("aria-activedescendant");
    if (!q) { status.textContent = "Type a few words, like \u201cadd a tablet\u201d or \u201cwater leak alert\u201d."; return; }
    const list = terms(q), whole = norm(q), found = [];
    for (const x of index) {
      if (part !== "All" && x.e.p !== part) continue;
      let score = 0, all = true;
      for (const t of list) {
        let best = 0;
        for (const [w, f] of t) best = Math.max(best, f * Math.max(hit(x.t, w) * (x.e.h ? 5 : 11), hit(x.h, w) * 10, hit(x.k, w) * 6, hit(x.b, w) * 2));
        if (!best) { all = false; break; } score += best;
      }
      if (!all) continue;
      if (whole.includes(" ")) { if (x.h.includes(whole) || (!x.e.h && x.t.includes(whole))) score += 14; else if (x.b.includes(whole)) score += 5; }
      found.push([score, x.e]);
    }
    found.sort((a, b) => b[0] - a[0]);
    const per = {}, top = found.filter(([, e]) => { const u = e.u.split("#")[0]; per[u] = (per[u] || 0) + 1; return per[u] <= 3; }).slice(0, 24);
    if (!top.length) {
      const p = document.createElement("p"); p.className = "none";
      p.textContent = part === "All" ? "Nothing found. Try fewer or simpler words, for example the name on the button you're looking at." : "Nothing found in " + part + ". Pick All to search every part.";
      results.append(p); status.textContent = "No results"; return;
    }
    const marks = list.flatMap(t => [...t.keys()]).sort((a, b) => b.length - a.length);
    top.forEach(([, e], i) => {
      const a = document.createElement("a"), b = document.createElement("b"), s = document.createElement("small"), p = document.createElement("p");
      a.href = root + e.u; a.id = "r" + i; a.setAttribute("role", "option"); a.setAttribute("aria-selected", i === 0); a.tabIndex = -1;
      b.append(...light(e.h || e.t, marks)); s.textContent = " \u00b7 " + e.p + (e.h ? " \u203a " + e.t : ""); p.append(...light(snippet(e.b, marks), marks));
      a.append(b, s, p); a.addEventListener("click", () => dlg.close()); a.addEventListener("pointermove", () => { if (sel !== i) choose(i, true); }); results.append(a);
    });
    input.setAttribute("aria-activedescendant", "r0"); results.scrollTop = 0;
    status.textContent = top.length + (top.length === 1 ? " result" : " results") + (matchMedia("(hover: hover)").matches ? ". Arrow keys to move, Enter to open." : "");
  }
  function snippet(text, marks) {
    const low = text.toLowerCase(); let at = -1; for (const w of marks) { at = low.search(new RegExp("\\b" + w.replace(/[.]/g, "\\."))); if (at >= 0) break; }
    let from = Math.max(0, at - 50); if (from) from = text.indexOf(" ", from) + 1;
    return (from ? "\u2026" : "") + text.slice(from, from + 210);
  }
  function light(text, marks) {
    const rx = new RegExp("\\b(" + marks.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")", "gi"), out = []; let last = 0, m;
    while ((m = rx.exec(text))) { out.push(text.slice(last, m.index)); const k = document.createElement("mark"); k.textContent = m[0]; out.push(k); last = m.index + m[0].length; }
    out.push(text.slice(last)); return out;
  }
  function choose(i, still) {
    const a = $$("a", results); if (!a.length) return; sel = (i + a.length) % a.length;
    a.forEach((x, k) => x.setAttribute("aria-selected", k === sel)); input.setAttribute("aria-activedescendant", "r" + sel); if (!still) a[sel].scrollIntoView({ block: "nearest" });
  }
  function open() { if (side.classList.contains("open")) setMenu(false); if (!dlg.open) dlg.showModal(); load(); if (index) run(); input.focus(); input.select(); }
  $$("[data-search]").forEach(b => { b.addEventListener("click", open); b.addEventListener("pointerenter", load); });
  let timer; input.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(run, 60); });
  input.addEventListener("keydown", e => {
    if (e.key === "ArrowDown") { e.preventDefault(); choose(sel + 1); } else if (e.key === "ArrowUp") { e.preventDefault(); choose(sel - 1); }
    else if (e.key === "Enter") { e.preventDefault(); clearTimeout(timer); if (index) { const keep = sel; run(); choose(keep); } const a = $$("a", results)[sel]; if (a) a.click(); }
  });
  dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });
  addEventListener("keydown", e => {
    const typing = /^(input|textarea|select)$/i.test(e.target.tagName);
    if ((e.key === "/" && !typing && !e.ctrlKey && !e.metaKey) || (e.key.toLowerCase() === "k" && (e.ctrlKey || e.metaKey))) { e.preventDefault(); open(); }
  });
})();
