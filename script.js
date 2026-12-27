/* ==========================================================================
   CodeMody — keynote preview script
   Reveals, stagger, count-up stats, filters, scroll-spy and the live
   GitHub sync (forks don't count; CodeMody.github.io is counted but not
   carded; DigiBall is fed in by hand until it goes public; a public repo
   without a card gets one minted automatically; a card whose repo is
   deleted or privated leaves the lineup; baked numbers hold when
   offline).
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

    /* ---------- Filters ----------
       The card list is queried on demand, not snapshotted: the live sync can
       mint a card for a repo the page didn't have at load (see mintCard),
       and minted cards must filter like baked ones. */
    var pills = document.querySelectorAll(".pill");
    var activeFilter = "all";
    function cardList() {
      return grid ? Array.prototype.slice.call(grid.querySelectorAll(".card")) : [];
    }

    // Filters with no cards hide themselves. DigiBall stays featured-only, so
    // Embedded only reappears when another embedded repo is minted. A minted
    // card can revive a hidden tab, so this re-runs after every mint.
    function refreshPills() {
      var cards = cardList();
      pills.forEach(function (btn) {
        var f = btn.getAttribute("data-filter");
        if (f === "all") return;
        var has = cards.some(function (c) {
          return c.getAttribute("data-category") === f;
        });
        btn.style.display = has ? "" : "none";
      });
    }
    refreshPills();

    var filterLive = document.getElementById("filter-live");

    function applyFilter(f) {
      var shown = 0;
      cardList().forEach(function (c) {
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
    }

    pills.forEach(function (btn) {
      btn.addEventListener("click", function () {
        pills.forEach(function (b) {
          b.classList.toggle("is-active", b === btn);
          b.setAttribute("aria-pressed", b === btn ? "true" : "false");
        });
        activeFilter = btn.getAttribute("data-filter");
        applyFilter(activeFilter);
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
    // follow GitHub's Link pagination, 8s abort (guarded), sessionStorage cache
    // of the last good payload, and the baked fallback if any page fails.
    function readCache(key) {
      try {
        var json = sessionStorage.getItem(key);
        return json ? JSON.parse(json) : null;
      } catch (e) { return null; }
    }

    function parseNextLink(header) {
      if (!header || typeof header !== "string") return null;
      var parts = header.split(",");
      for (var i = 0; i < parts.length; i++) {
        var m = /<([^>]+)>/.exec(parts[i]);
        if (m && /;\s*rel="?next"?/i.test(parts[i])) return m[1];
      }
      return null;
    }

    function fetchAllPages(url, opts) {
      var MAX_PAGES = 10; // 10 pages × 100 rows covers 1000 repos / PRs
      var rows = [];
      var current = url;
      var pages = 0;
      function step() {
        return fetch(current, opts).then(function (r) {
          if (!r.ok) throw new Error("GitHub said " + r.status);
          return r.json().then(function (data) {
            var batch = Array.isArray(data) ? data : (data && Array.isArray(data.items) ? data.items : null);
            if (!batch) throw new Error("Unexpected GitHub payload");
            rows = rows.concat(batch);
            pages++;
            var link = r.headers && typeof r.headers.get === "function" ? r.headers.get("Link") : null;
            var next = parseNextLink(link);
            if (!next || next === current) return rows;
            if (next.indexOf("https://api.github.com/") !== 0) throw new Error("Unexpected pagination URL");
            if (pages >= MAX_PAGES) throw new Error("GitHub pagination exceeded " + MAX_PAGES + " pages");
            current = next;
            return step();
          });
        });
      }
      return step();
    }

    function fetchWithFallback(url, cacheKey, renderFn) {
      if (typeof fetch !== "function") return; // old browser: baked numbers stand
      var controller = typeof AbortController !== "undefined" ? new AbortController() : null;
      var timeout = controller ? setTimeout(function () { controller.abort(); }, 8000) : null;
      var opts = { headers: { Accept: "application/vnd.github+json" } };
      if (controller) opts.signal = controller.signal;
      fetchAllPages(url, opts)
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
       public — plus the new rule: a public repo without a card gets one
       minted (see the auto-mint section below the cache key). Pagination is
       followed through the Link header (up to 10 pages of 100), so a repo
       past the first page no longer disappears from the lineup. Three
       hardenings against the "numbers never tick" failure: the stats are
       rewritten unconditionally when data arrives, the last good payload is
       cached in sessionStorage so a rate-limited or offline reload still
       shows this session's live numbers, and a stalled request is aborted
       after 8s (guarded — browsers without AbortController just skip the
       timeout). */
    var DIGIBALL = { name: "DigiBall", stars: 0, since: 2026, langs: ["TypeScript", "MicroPython"] };
    // Pagination is followed via the API's `Link: rel="next"` header (up to
    // 10 pages), so repos past the first page are counted and carded too.
    var API = "https://api.github.com/users/CodeMody/repos?per_page=100";
    var CACHE_KEY = "codemody-repos";

    /* ---------- Auto-minted cards ----------
       A public, non-fork repo the grid has no card for gets one, built from
       its API row: title + link from the repo, description from GitHub,
       language dot from the API, live star count. The filter tab comes from
       the repo's topics (games / tools / embedded / systems); a repo without
       one of those topics lands under tools. CodeMody.github.io stays
       counted-but-not-carded, and DigiBall keeps its featured panel instead
       of a card. Markup mirrors the baked cards exactly — the star badge and
       the arrow come from the hidden #card-parts-template (falling back to
       the baked grid if the template is missing) — and every repo-supplied
       field goes through textContent, never innerHTML. */
    var MINT_CATEGORIES = ["games", "tools", "embedded", "systems"];
    var MINT_NOT_CARD = { "CodeMody.github.io": true }; // counted, but the lineup is repos, not this site

    function cardPart(selector) {
      var tpl = document.getElementById("card-parts-template");
      var src = tpl && tpl.content ? tpl.content.querySelector(selector) : null;
      if (!src && grid) src = grid.querySelector(selector);
      return src ? src.cloneNode(true) : null;
    }

    function categoryOf(r) {
      var topics = (Array.isArray(r.topics) ? r.topics : []).map(function (t) {
        return String(t).toLowerCase();
      });
      for (var i = 0; i < MINT_CATEGORIES.length; i++) {
        if (topics.indexOf(MINT_CATEGORIES[i]) !== -1) return MINT_CATEGORIES[i];
      }
      return "tools"; // no matching topic: the catch-all tab
    }

    function mintCard(r, i) {
      var card = document.createElement("article");
      card.className = "card";
      card.setAttribute("data-category", categoryOf(r));
      card.setAttribute("data-repo", r.name);
      card.setAttribute("data-reveal", "");

      var top = document.createElement("div");
      top.className = "card-top";

      var h3 = document.createElement("h3");
      var titleLink = document.createElement("a");
      titleLink.href = r.html_url || ("https://github.com/CodeMody/" + encodeURIComponent(r.name));
      titleLink.target = "_blank";
      titleLink.rel = "noopener";
      titleLink.textContent = r.name;
      h3.appendChild(titleLink);
      top.appendChild(h3);

      // Clone the star badge (SVG + count + screen-reader text) from the
      // template so a minted card is markup-identical to a handwritten one,
      // even when the live sync just removed every baked card.
      var stars = cardPart(".stars");
      if (!stars) {
        stars = document.createElement("span");
        stars.className = "stars";
      }
      var count = stars.querySelector(".star-count");
      if (count) count.textContent = r.stargazers_count;
      top.appendChild(stars);
      card.appendChild(top);

      var desc = document.createElement("p");
      desc.className = "card-desc";
      desc.textContent = r.description || "No description yet on GitHub.";
      card.appendChild(desc);

      var foot = document.createElement("div");
      foot.className = "card-foot";
      if (r.language) {
        var lang = document.createElement("span");
        lang.className = "lang";
        var dot = document.createElement("span");
        var slug = String(r.language).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
        dot.className = slug ? "lang-dot dot-" + slug : "lang-dot"; // unknown language: the CSS falls back to a grey dot
        lang.appendChild(dot);
        lang.appendChild(document.createTextNode(r.language));
        foot.appendChild(lang);
      }
      var arrow = cardPart(".card-link");
      if (!arrow) {
        arrow = document.createElement("span");
        arrow.className = "card-link";
        arrow.setAttribute("aria-hidden", "true");
      }
      foot.appendChild(arrow);
      card.appendChild(foot);

      // Reveal on scroll like the rest of the grid; immediate under reduced
      // motion or without IntersectionObserver — with the stagger delay
      // zeroed, exactly like the load-time pass does for every baked
      // reveal target (same deal as contributions).
      if (io) {
        card.style.setProperty("--d", Math.min(i, 8)); // stagger like the grid's [data-stagger] pass
        io.observe(card);
      } else {
        card.style.setProperty("--d", "0");
        card.classList.add("in");
      }
      return card;
    }

    function render(rows) {
      if (!Array.isArray(rows)) return;
      var digi = null;
      var mine = rows.filter(function (r) {
        // DigiBall keeps its featured panel instead of a lineup card, even
        // once the repo goes public.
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

      // A card whose repo is gone — deleted, privated, or renamed — leaves
      // the lineup entirely: the stats above already exclude it, and a
      // renamed repo gets a fresh minted card under its new name below.
      // This only ever runs on live rows (a successful fetch or this
      // session's cache); when the API can't be reached and there's no
      // cache, render() never runs and the baked grid stands.
      if (grid) {
        var stale = [];
        Array.prototype.forEach.call(grid.querySelectorAll(".card[data-repo]"), function (card) {
          if (!liveNames[card.getAttribute("data-repo")]) stale.push(card);
        });
        stale.forEach(function (card) { card.remove(); });
        if (stale.length) {
          refreshPills(); // the last card of a tab may be gone — hide it again
          // Same deal as minting: only re-stage when a filter is in play.
          if (activeFilter !== "all") applyFilter(activeFilter);
        }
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

      // Auto-mint: every public, non-fork repo without a card gets one from
      // its API row (see mintCard). Baked cards win — a repo that already has
      // one keeps its handwritten description and category.
      if (grid) {
        var have = {};
        Array.prototype.forEach.call(grid.querySelectorAll(".card[data-repo]"), function (c) {
          have[c.getAttribute("data-repo")] = true;
        });
        var minted = 0;
        var batch = document.createDocumentFragment(); // one grid write per sync, not one per card
        mine.forEach(function (r) {
          if (MINT_NOT_CARD[r.name] || have[r.name]) return;
          batch.appendChild(mintCard(r, minted));
          have[r.name] = true;
          minted++;
        });
        if (minted) {
          grid.appendChild(batch);
          refreshPills(); // a minted card may revive a hidden tab
          // Re-stage only when a filter is actually in play: under "all" the
          // minted cards are visible by default and their scroll-reveal is
          // already armed by mintCard — re-running applyFilter here would
          // force "in" on every card, skipping the reveal for below-fold ones.
          if (activeFilter !== "all") applyFilter(activeFilter);
        }
      }
    }

    /* ---------- Live contributions ----------
       Same rules as the projects sync, one extra filter: only PRs authored
       by me that got merged *outside* my own repos. Live from the search API
       when online, with the same sessionStorage cache, 8s abort and baked
       fallback as the repos fetch. Every page is fetched before sorting, so
       the newest eight come from the full result set. A zero-match or failed
       payload leaves the baked entry standing. */
    // The /users/{username}/pulls endpoint 404s for this account, so the
    // merged-PR list comes from the search API (the documented way to list
    // a user's PRs): author + type:pr + is:merged. Note the separate 10 req/min
    // search limit — the repos fetch is the one that can sit behind it. No
    // server-side sort: the list is re-sorted client-side by merged_at below.
    var CONTRIBUTIONS_API = "https://api.github.com/search/issues?q=author:CodeMody+type:pr+is:merged&per_page=100";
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
