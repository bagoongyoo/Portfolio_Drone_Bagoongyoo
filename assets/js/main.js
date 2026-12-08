/* bagoongyoo — interaksi & motion (tanpa library) */
(() => {
  const doc = document.documentElement;
  const body = document.body;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const saveData = navigator.connection && navigator.connection.saveData;
  const $ = (s, r = document) => r.querySelector(s);
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = (t) => 1 - Math.pow(1 - t, 3);

  const PROJECTS = window.PROJECTS || [];
  const FLOATERS = window.FLOATERS || [];

  /* ---------- intro ---------- */
  let introDone = false;
  const start = () => requestAnimationFrame(() => {
    body.classList.remove("is-loading");
    // setelah animasi masuk selesai: matikan transisi CSS pada elemen yang digerakkan JS,
    // lalu baru putar video kecil (tidak berebut GPU dengan animasi intro)
    setTimeout(() => {
      introDone = true;
      for (const el of fadeEls) el.style.transition = "none";
      for (const f of floaters) { f.el.style.transition = "none"; if (!saveData && lastP < 0.99) play(f.v); }
      tick(true);
    }, 1700);
  });
  if (document.fonts && document.fonts.ready) {
    Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 900))]).then(start);
  } else start();

  /* ---------- pecah huruf (halaman info) ---------- */
  document.querySelectorAll("[data-split]").forEach((el) => {
    let i = 0;
    el.innerHTML = el.textContent.trim().split("").map((c) =>
      `<span class="ch" style="--i:${i++}">${c === " " ? "&nbsp;" : c}</span>`).join("");
  });

  /* ---------- video helper ---------- */
  function vid(src, poster) {
    const v = document.createElement("video");
    v.muted = true; v.loop = true; v.playsInline = true;
    v.setAttribute("muted", ""); v.setAttribute("playsinline", "");
    v.preload = "none";
    if (poster) v.poster = poster;
    v.dataset.src = src;
    return v;
  }
  function play(v) {
    if (!v.src && v.dataset.src) v.src = v.dataset.src;
    const p = v.play(); if (p) p.catch(() => {});
  }

  /* ---------- floaters di hero ---------- */
  const floatWrap = $(".floaters");
  const isMobile = innerWidth < 600;
  // posisi dalam % (x, y), lebar, kedalaman parallax
  const spots = isMobile
    ? [[60, 12, 34, 1.2], [4, 30, 30, 0.8], [62, 64, 32, 1.4]]
    : [[64, 9, 15, 1.1], [-2, 46, 13, 0.7], [78, 52, 13, 1.4], [14, 76, 10, 0.9]];
  const floaters = [];
  if (floatWrap && FLOATERS.length) {
    spots.forEach(([x, y, w, depth], i) => {
      const f = FLOATERS[i % FLOATERS.length];
      const el = document.createElement("div");
      el.className = "floater";
      el.style.cssText = `--x:${x}%;--y:${y}%;--w:${w}vw;--r:${f.ratio};transition-delay:${0.5 + i * 0.12}s`;
      const v = vid(f.preview, f.poster);
      el.appendChild(v);
      floatWrap.appendChild(el);
      floaters.push({ el, v, depth });
    });
  }

  /* ---------- work grid ---------- */
  const grid = $("#grid");
  /* ---------- reveal on scroll ---------- */
  const revealIO = ("IntersectionObserver" in window && !reduce)
    ? new IntersectionObserver((es) => es.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add("in"); revealIO.unobserve(e.target); }
      }), { rootMargin: "0px 0px -12% 0px" })
    : null;
  const reveal = (el) => revealIO ? revealIO.observe(el) : el.classList.add("in");
  document.querySelectorAll(".reveal").forEach(reveal);

  // di layar sentuh: putar preview saat kartu ada di tengah layar
  const playIO = (!finePointer && !saveData && "IntersectionObserver" in window)
    ? new IntersectionObserver((es) => es.forEach((e) => {
        const v = e.target._v;
        if (e.isIntersecting) play(v); else { v.pause(); e.target.classList.remove("is-playing"); }
      }), { rootMargin: "-30% 0px -30% 0px" })
    : null;

  /* ---------- work grid: filter + muat bertahap ---------- */
  const PAGE = 12;
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const moreBtn = $("#more");
  let filter = "all", list = PROJECTS, shown = 0;

  function makeCard(p, i) {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "card reveal";
    card.style.transitionDelay = (i % 3) * 90 + "ms";
    card.innerHTML = `<div class="card__media"><img src="/${p.poster}" alt="" loading="lazy" decoding="async"></div>
      <div class="card__info"><span class="card__title">${esc(p.title)}</span><span class="card__type">${esc(p.type)}</span></div>`;
    const v = vid("/" + p.preview);
    card.firstElementChild.appendChild(v);
    card._v = v;
    v.addEventListener("playing", () => card.classList.add("is-playing"));
    if (finePointer) {
      card.addEventListener("mouseenter", () => play(v));
      card.addEventListener("mouseleave", () => { v.pause(); card.classList.remove("is-playing"); });
    }
    card.addEventListener("click", () => openModal(p));
    if (playIO) playIO.observe(card);
    return card;
  }
  function showMore() {
    const frag = document.createDocumentFragment();
    const next = list.slice(shown, shown + PAGE);
    next.forEach((p, i) => frag.appendChild(makeCard(p, i)));
    grid.appendChild(frag);
    [...grid.children].slice(shown).forEach(reveal);
    shown += next.length;
    if (moreBtn) {
      moreBtn.hidden = shown >= list.length;
      moreBtn.textContent = `Muat lagi (${list.length - shown})`;
    }
  }
  function render() {
    list = filter === "all" ? PROJECTS : PROJECTS.filter((p) => p.type === filter);
    grid.querySelectorAll("video").forEach((v) => { v.pause(); v.removeAttribute("src"); });
    grid.innerHTML = ""; shown = 0;
    showMore();
  }

  if (grid) {
    const types = $("#types");
    if (types) {
      const counts = PROJECTS.reduce((m, p) => (m[p.type] = (m[p.type] || 0) + 1, m), {});
      const items = [["all", "Semua", PROJECTS.length], ...Object.entries(counts).map(([t, n]) => [t, t, n])];
      types.innerHTML = items.map(([k, label, n]) =>
        `<li><button type="button" class="filter${k === "all" ? " is-active" : ""}" data-f="${esc(k)}" aria-pressed="${k === "all"}">${esc(label)}<sup>${n}</sup></button></li>`).join("");
      types.addEventListener("click", (e) => {
        const b = e.target.closest(".filter");
        if (!b || b.dataset.f === filter) return;
        filter = b.dataset.f;
        types.querySelectorAll(".filter").forEach((x) => {
          const on = x === b; x.classList.toggle("is-active", on); x.setAttribute("aria-pressed", on);
        });
        render();
        $("#work").scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
      });
    }
    if (moreBtn) moreBtn.addEventListener("click", showMore);
    render();
  }

  /* ---------- hero: judul menyusut ke logo navbar ---------- */
  const hero = $(".hero");
  const title = $(".title");
  const nav = $(".nav");
  const logo = $(".nav__logo");
  let geo = null;
  function measure() {
    if (!hero || !title) return;
    title.style.transform = "none";
    const t = title.getBoundingClientRect();
    logo.style.transition = "none";
    const l = logo.getBoundingClientRect();
    logo.style.transition = "";
    // posisi judul relatif ke kontainer sticky (saat menempel, top-nya = 0)
    const st = title.parentElement.getBoundingClientRect().top;
    geo = {
      heroTop: hero.offsetTop,
      range: hero.offsetHeight - innerHeight,
      dx: (l.left + l.width / 2) - (t.left + t.width / 2),
      dy: (l.top + l.height / 2) - (t.top - st + t.height / 2),
      s: l.width / t.width,
    };
    title.style.transform = "";
    tick(true);
  }

  let mouseX = 0, mouseY = 0, mx = 0, my = 0;
  let lastP = -1, lastDark = -1, running = false;
  const darkEl = $(".bg__dark");
  const fadeEls = [$(".hero__intro"), $(".hero__scroll")].filter(Boolean);
  const setOp = (el, v) => { const t = v.toFixed(3); if (el._op !== t) { el.style.opacity = t; el._op = t; } };

  function tick(force) {
    const y = scrollY;
    let p = 0;
    if (geo) {
      p = clamp((y - geo.heroTop) / (geo.range * 0.8));
      p = Math.round(p * 1000) / 1000;
      if (p !== lastP || force) {
        const e = ease(p);
        if (!reduce) {
          title.style.transform =
            `translate3d(${(geo.dx * e).toFixed(1)}px, ${(geo.dy * e).toFixed(1)}px, 0) scale(${lerp(1, geo.s, e).toFixed(4)})`;
        }
        setOp(title, p > 0.97 ? 0 : 1);
        nav.classList.toggle("nav--logo", p > 0.97);
        if (introDone) {
          setOp(fadeEls[0], clamp(1 - p * 3));
          if (fadeEls[1]) setOp(fadeEls[1], clamp(1 - p * 4));
        }
        // video kecil berhenti & disembunyikan saat tidak terlihat (hemat baterai/GPU)
        const hidden = p >= 0.99;
        if ((lastP >= 0.99) !== hidden || force) {
          for (const f of floaters) {
            f.el.style.visibility = hidden ? "hidden" : "";
            if (hidden) f.v.pause(); else if (introDone && !saveData) play(f.v);
          }
        }
        lastP = p;
      }
    }
    // latar makin gelap: selama hero (0.18 -> ~0.8) lalu hitam penuh di area karya
    if (darkEl) {
      const after = clamp((y - innerHeight * 1.4) / (innerHeight * 0.8));
      const d = Math.round(Math.max(p * 0.75, after * 0.9) * 100) / 100;
      if (d !== lastDark) { darkEl.style.opacity = d; lastDark = d; }
    }

    // parallax floaters: mouse (desktop) + scroll
    mx = lerp(mx, mouseX, 0.08); my = lerp(my, mouseY, 0.08);
    if (!reduce && p < 0.99) {
      for (const f of floaters) {
        const tx = mx * 26 * f.depth;
        const ty = my * 20 * f.depth - p * innerHeight * 0.55 * f.depth;
        f.el.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${(1 - p * 0.25).toFixed(3)})`;
        if (introDone) setOp(f.el, clamp(1 - p * 1.6));
      }
    }
    return Math.abs(mx - mouseX) > 0.001 || Math.abs(my - mouseY) > 0.001;
  }

  function loop() {
    const moving = tick(false);
    if (moving) requestAnimationFrame(loop); else running = false;
  }
  function kick() { if (!running) { running = true; requestAnimationFrame(loop); } }

  addEventListener("scroll", kick, { passive: true });
  // di ponsel, bilah alamat yang muncul/hilang memicu resize tinggi saja — abaikan agar tidak patah-patah
  let rT, lastW = innerWidth;
  addEventListener("resize", () => {
    if (!finePointer && innerWidth === lastW) return;
    lastW = innerWidth;
    clearTimeout(rT); rT = setTimeout(measure, 150);
  }, { passive: true });
  document.addEventListener("visibilitychange", () => {
    for (const f of floaters) { if (document.hidden) f.v.pause(); else if (introDone && lastP < 0.99 && !saveData) play(f.v); }
  });
  if (finePointer) {
    addEventListener("mousemove", (e) => {
      mouseX = e.clientX / innerWidth - 0.5;
      mouseY = e.clientY / innerHeight - 0.5;
      kick();
    }, { passive: true });
  }
  if (hero) {
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(measure);
    measure();
  }

  /* ---------- kursor "Play" mengikuti mouse ---------- */
  const cursor = $(".cursor");
  if (cursor && finePointer && grid) {
    let cx = innerWidth / 2, cy = innerHeight / 2, tx = cx, ty = cy, cs = 0, ts = 0, on = false;
    const step = () => {
      cx = lerp(cx, tx, 0.18); cy = lerp(cy, ty, 0.18); cs = lerp(cs, ts, 0.15);
      cursor.style.setProperty("--cx", cx.toFixed(1) + "px");
      cursor.style.setProperty("--cy", cy.toFixed(1) + "px");
      cursor.style.setProperty("--cs", cs.toFixed(3));
      if (Math.abs(cx - tx) + Math.abs(cy - ty) + Math.abs(cs - ts) > 0.05) requestAnimationFrame(step);
      else on = false;
    };
    const go = () => { if (!on) { on = true; requestAnimationFrame(step); } };
    addEventListener("mousemove", (e) => {
      tx = e.clientX; ty = e.clientY;
      ts = e.target.closest && e.target.closest(".card") && !body.classList.contains("modal-open") ? 1 : 0;
      go();
    }, { passive: true });
    document.addEventListener("mouseleave", () => { ts = 0; go(); });
  }

  /* ---------- modal video ---------- */
  const modal = $("#modal");
  const mVideo = modal && $(".modal__video", modal);
  let lastFocus = null;
  function openModal(p) {
    if (!modal) return;
    lastFocus = document.activeElement;
    mVideo.poster = "/" + p.poster;
    mVideo.src = "/" + p.full;
    $(".modal__title", modal).textContent = `${p.title} — ${p.type}`;
    modal.hidden = false;
    body.classList.add("modal-open");
    requestAnimationFrame(() => modal.classList.add("open"));
    const pr = mVideo.play(); if (pr) pr.catch(() => {});
    $(".modal__close", modal).focus({ preventScroll: true });
    if (cursor) cursor.style.setProperty("--cs", 0);
  }
  function closeModal() {
    if (!modal || modal.hidden) return;
    modal.classList.remove("open");
    mVideo.pause();
    setTimeout(() => {
      modal.hidden = true;
      mVideo.removeAttribute("src"); mVideo.load();
      body.classList.remove("modal-open");
      if (lastFocus) lastFocus.focus({ preventScroll: true });
    }, 400);
  }
  if (modal) {
    $(".modal__close", modal).addEventListener("click", closeModal);
    modal.addEventListener("click", (e) => { if (e.target === modal || e.target.classList.contains("modal__frame")) closeModal(); });
    addEventListener("keydown", (e) => { if (e.key === "Escape") closeModal(); });
  }
})();
