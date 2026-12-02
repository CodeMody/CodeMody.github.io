/* ==========================================================================
   CodeMody — keynote preview script
   Reveals, stagger, count-up stats, filters, scroll-spy and the live
   GitHub sync (forks don't count; CodeMody.github.io is counted but not
   carded; DigiBall is fed in by hand until it goes public; baked numbers
   hold when offline).
   Degrades: no JS → static page; reduced motion → no animation.
   ========================================================================== */
(function () {
  "use strict";

  function main() {
    // No matchMedia (ancient browser)? Behave as full motion — the page
    // still reveals and renders; only the motion gating is lost.
    var RM = typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-reduced-motion: reduce)")
      : { matches: false };
    var grid = document.getElementById("project-grid");

    /* ---------- Year ---------- */
    var year = document.getElementById("year");
    if (year) year.textContent = new Date().getFullYear();

    /* ---------- Stagger delays ---------- */
    document.querySelectorAll("[data-stagger]").forEach(function (group) {
      group.querySelectorAll("[data-reveal]").forEach(function (child, i) {
        child.style.setProperty("--d", Math.min(i, 8));
      });
    });
    // The hero stages itself out one line at a time.
    document.querySelectorAll(".hero [data-reveal]").forEach(function (el, i) {
      el.style.setProperty("--d", Math.min(i, 8));
    });

    /* ---------- Reveal on scroll ---------- */
    var reveals = document.querySelectorAll("[data-reveal]");
    var io = null; // no observer => everything is shown immediately; renderContributions relies on this being null, not on hoisting
    if (!("IntersectionObserver" in window) || RM.matches) {
      // No IO (or reduced motion): show everything immediately, with no
      // stagger delay.
      reveals.forEach(function (el) { el.classList.add("in"); el.style.setProperty("--d", "0"); });
    } else {
      io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) {
            en.target.classList.add("in");
            io.unobserve(en.target);
          }
        });
      }, { threshold: 0.15, rootMargin: "0px 0px -8% 0px" });
      reveals.forEach(function (el) { io.observe(el); });
    }

    /* ---------- Count-up stats ---------- */
    // performance.now / requestAnimationFrame are ubiquitous but not universal;
    // fall back to Date.now / setTimeout so an ancient browser still counts up.
    var now = typeof performance !== "undefined" && typeof performance.now === "function"
      ? performance.now.bind(performance) : function () { return Date.now(); };
    var raf = typeof requestAnimationFrame === "function"
      ? requestAnimationFrame : function (cb) { return setTimeout(function () { cb(now()); }, 16); };
    function setNum(el, to) { if (el) el.textContent = to; }
    function animateNum(el, to) {
      if (!el) return;
      var from = parseInt(el.textContent, 10) || 0;
      if (RM.matches || from === to) { el.textContent = to; return; }
      var t0 = now();
      (function tick(t) {
        var p = Math.min(1, (t - t0) / 1200);
        var e = 1 - Math.pow(1 - p, 3);
        el.textContent = Math.round(from + (to - from) * e);
        if (p < 1) raf(tick);
      })(t0);
    }

    /* ---------- Filters ---------- */
    var pills = document.querySelectorAll(".pill");
    var cards = grid ? grid.querySelectorAll(".card") : [];

    // Filters with no cards hide themselves (Embedded until DigiBall goes public).
    pills.forEach(function (btn) {
      var f = btn.getAttribute("data-filter");
      if (f === "all") return;
      var has = Array.prototype.some.call(cards, function (c) {
        return c.getAttribute("data-category") === f;
      });
      if (!has) btn.style.display = "none";
    });

    var filterLive = document.getElementById("filter-live");
    pills.forEach(function (btn) {
      btn.addEventListener("click", function () {
        pills.forEach(function (b) {
          b.classList.toggle("is-active", b === btn);
          b.setAttribute("aria-pressed", b === btn ? "true" : "false");
        });
        var f = btn.getAttribute("data-filter");
        var shown = 0;
        Array.prototype.forEach.call(cards, function (c) {
          var match = f === "all" || c.getAttribute("data-category") === f;
          c.classList.toggle("is-hidden", !match);
          if (match) {
            c.style.setProperty("--d", Math.min(shown, 8)); // same stagger cap as the initial reveal
            shown++;
            if (!RM.matches) {
              c.classList.remove("in");
              void c.offsetWidth; // restart the rise for the new lineup
            }
            c.classList.add("in");
          }
        });
        // Screen readers get the aria-pressed state; announce how many cards now show.
        if (filterLive) filterLive.textContent = shown + (shown === 1 ? " project" : " projects") + " shown";
      });
    });

    /* ---------- Scroll-spy on the nav ---------- */
    if ("IntersectionObserver" in window) {
      var links = document.querySelectorAll(".nav-links a");
      var tracked = ["about", "projects", "stack", "contributions", "contact"];
      var visible = {}; // sections currently crossing the band
      var spy = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) visible[en.target.id] = true;
          else delete visible[en.target.id];
        });
        // Most-visible wins: among the sections crossing the band, pick the
        // one with the largest on-screen area (ties go to the later section).
        var current = null;
        var best = 0;
        tracked.forEach(function (id) {
          if (!visible[id]) return;
          var r = document.getElementById(id).getBoundingClientRect();
          var area = Math.max(0, Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0));
          if (area >= best) { best = area; current = id; }
        });
        links.forEach(function (a) {
          var match = current !== null && a.getAttribute("href") === "#" + current;
          a.classList.toggle("is-active", match);
          if (match) a.setAttribute("aria-current", "location");
          else a.removeAttribute("aria-current");
        });
      }, { rootMargin: "-45% 0px -50% 0px" });
      tracked.forEach(function (id) {
        var sec = document.getElementById(id);
        if (sec) spy.observe(sec);
      });
    }

    // Shared live-sync helper for both API calls: fetch with an Accept header,
    // 8s abort (guarded), sessionStorage cache of the last good payload, and
    // the baked fallback if the request fails or the browser has no fetch.
    function readCache(key) {
      try {
        var json = sessionStorage.getItem(key);
        return json ? JSON.parse(json) : null;
      } catch (e) { return null; }
    }

    function fetchWithFallback(url, cacheKey, renderFn) {
      if (typeof fetch !== "function") return; // old browser: baked numbers stand
      var controller = typeof AbortController !== "undefined" ? new AbortController() : null;
      var timeout = controller ? setTimeout(function () { controller.abort(); }, 8000) : null;
      var opts = { headers: { Accept: "application/vnd.github+json" } };
      if (controller) opts.signal = controller.signal;
      fetch(url, opts)
        .then(function (r) {
          if (!r.ok) throw new Error("GitHub said " + r.status);
          return r.json();
        })
        .then(function (rows) {
          try { sessionStorage.setItem(cacheKey, JSON.stringify(rows)); } catch (e) {}
          renderFn(rows);
          if (timeout) clearTimeout(timeout);
        })
        .catch(function (err) {
          console.debug("GitHub fetch failed (" + (err && err.message ? err.message : err) + ") — using the session cache");
          var cached = readCache(cacheKey); // rate-limited or offline: keep this session's live numbers
          if (cached) renderFn(cached);
          if (timeout) clearTimeout(timeout);
        });
    }

    /* ---------- Live GitHub data ----------
       Same rules as before: forks are not projects, CodeMody.github.io is
       counted but not carded, and DIGIBALL stands in until DigiBall goes
       public. Three hardenings against the "numbers never tick" failure:
       the stats are rewritten unconditionally when data arrives, the last
       good payload is cached in sessionStorage so a rate-limited or offline
       reload still shows this session's live numbers, and a stalled request
       is aborted after 8s (guarded — browsers without AbortController just
       skip the timeout). */
    var DIGIBALL = { name: "DigiBall", stars: 0, since: 2026, langs: ["TypeScript", "MicroPython"] };
    // Known limitation: no pagination. One page of 100 repos is plenty today
    // (~10), but past that the totals would be silently undercounted. A real
    // fix would follow the API's `Link: rel="next"` header (or a cursor);
    // not worth it at this size.
    var API = "https://api.github.com/users/CodeMody/repos?per_page=100";
    var CACHE_KEY = "codemody-repos";

    function render(rows) {
      if (!Array.isArray(rows)) return;
      var digi = null;
      var mine = rows.filter(function (r) {
        if (r.name === DIGIBALL.name) { digi = r; return false; }
        return !r.fork;
      });

      function yearOf(iso) {
        var y = +String(iso || "").slice(0, 4);
        return isFinite(y) && y > 1970 ? y : null;
      }

      var stars = digi ? digi.stargazers_count : DIGIBALL.stars;
      var since = digi ? (yearOf(digi.created_at) || DIGIBALL.since) : DIGIBALL.since;
      var langs = {};
      var digiLangs = digi ? (digi.language ? [digi.language] : []) : DIGIBALL.langs;
      digiLangs.forEach(function (l) { langs[l] = true; });

      var liveNames = {};
      rows.forEach(function (r) { if (r && r.name) liveNames[r.name] = true; });

      mine.forEach(function (r) {
        stars += r.stargazers_count;
        var yr = yearOf(r.created_at);
        if (yr !== null) since = Math.min(since, yr);
        if (r.language) langs[r.language] = true;
        var slot = grid && grid.querySelector(
          '[data-repo="' + r.name.replace(/["\\]/g, "\\$&") + '"] .star-count'
        );
        if (slot) slot.textContent = r.stargazers_count;
      });

      // A card whose repo is gone (renamed/deleted) would otherwise keep its
      // baked star count forever — drop it instead of showing a stale number.
      // (Assumes no card is for a private repo; DigiBall is the only private
      // one and it is not carded.)
      if (grid) {
        Array.prototype.forEach.call(grid.querySelectorAll(".card[data-repo]"), function (card) {
          if (liveNames[card.getAttribute("data-repo")]) return;
          var stars = card.querySelector(".stars");
          if (stars) stars.style.display = "none";
        });
      }

      animateNum(document.getElementById("stat-repos"), mine.length + 1);
      animateNum(document.getElementById("stat-stars"), stars);
      animateNum(document.getElementById("stat-langs"), Object.keys(langs).length);
      setNum(document.getElementById("stat-since"), since); // year: no count-up

      // One clean screen-reader announcement per render, not one per animation frame.
      var live = document.getElementById("stats-live");
      if (live) live.textContent =
        mine.length + 1 + " projects, " + stars + " GitHub stars, " +
        Object.keys(langs).length + " languages, shipping since " + since;
    }

    /* ---------- Live contributions ----------
       Same rules as the projects sync, one extra filter: only PRs authored
       by me that got merged *outside* my own repos. Live from
       /users/CodeMody/pulls when online, with the same sessionStorage cache,
       8s abort and baked fallback as the repos fetch. A zero-match or
       failed payload leaves the baked entry standing. */
    // The /users/{username}/pulls endpoint 404s for this account, so the
    // merged-PR list comes from the search API (the documented way to list
    // a user's PRs): author + type:pr + is:merged. Note the separate 10 req/min
    // search limit — the repos fetch is the one that can sit behind it. No
    // server-side sort: the list is re-sorted client-side by merged_at below.
    var CONTRIBUTIONS_API = "https://api.github.com/search/issues?q=author:CodeMody+type:pr+is:merged&per_page=10";
    var CONTRIBUTIONS_CACHE = "codemody-pulls";

    function repoSlug(pull) {
      var url = pull && pull.repository_url ? pull.repository_url : "";
      var m = /\/repos\/([^/]+)\/([^/?#]+)$/.exec(url);
      return m ? m[1] + "/" + m[2] : null;
    }

    function monthYear(iso) {
      var d = new Date(iso);
      if (isNaN(d)) return "";
      return d.toLocaleDateString("en-US", { month: "short", year: "numeric" });
    }

    function renderContributions(rows) {
      var list = document.querySelector(".contrib-list");
      if (!list) return;
      // The search API wraps its payload: { total_count, incomplete_results, items: [...] }
      if (rows && !Array.isArray(rows) && Array.isArray(rows.items)) rows = rows.items;
      if (!Array.isArray(rows)) return;
      var merged = [];
      rows.forEach(function (r) {
        if (!r || !r.pull_request || !r.pull_request.merged_at) return; // merged only
        var slug = repoSlug(r);
        if (!slug) return;
        if (slug.split("/")[0].toLowerCase() === "codemody") return; // own repos don't count (GitHub usernames are case-insensitive)
        merged.push(r);
      });
      merged.sort(function (a, b) { return new Date(b.pull_request.merged_at) - new Date(a.pull_request.merged_at); }); // newest merge first
      merged = merged.slice(0, 8);
      if (!merged.length) return; // keep the baked entry

      Array.prototype.forEach.call(list.querySelectorAll("[data-reveal]"), function (el) { el.remove(); });
      var newEls = [];
      merged.forEach(function (r, i) {
        var el = document.createElement("a");
        el.className = "contrib";
        el.setAttribute("href", (r.pull_request && r.pull_request.html_url) || r.html_url || "https://github.com/");
        el.setAttribute("target", "_blank");
        el.setAttribute("rel", "noopener");
        el.setAttribute("data-reveal", "");
        el.style.setProperty("--d", Math.min(i, 8));

        var repo = document.createElement("span");
        repo.className = "contrib-repo";
        repo.textContent = repoSlug(r);

        var title = document.createElement("span");
        title.className = "contrib-title";
        title.textContent = r.title || "(untitled)";

        var meta = document.createElement("span");
        meta.className = "contrib-meta";
        meta.textContent = "#" + r.number + " · " + monthYear(r.pull_request.merged_at); // merged month, not opened month

        el.appendChild(repo);
        el.appendChild(title);
        el.appendChild(meta);
        list.appendChild(el);
        newEls.push(el);
      });

      // Reveal on scroll like the rest of the page; immediate + no delay under reduced motion.
      if (io) {
        newEls.forEach(function (el) { io.observe(el); });
      } else {
        newEls.forEach(function (el) { el.style.setProperty("--d", "0"); el.classList.add("in"); });
      }
      list.setAttribute("data-live", "true");
    }

    // Live sync (stats + star counts + contributions). Both fetches share one
    // helper: sessionStorage cache, 8s abort, baked fallback on failure.
    fetchWithFallback(API, CACHE_KEY, render);
    fetchWithFallback(CONTRIBUTIONS_API, CONTRIBUTIONS_CACHE, renderContributions);
  }

  try {
    main();
    document.documentElement.classList.add("js-wired"); // tells the head watchdog the page is live
  } catch (err) {
    // A runtime error anywhere above must never leave the page blank:
    // strip the .js class so the static fallback renders.
    console.debug("script.js failed:", err);
    document.documentElement.classList.remove("js");
  }
})();
