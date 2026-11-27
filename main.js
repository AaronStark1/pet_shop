/* Pet Pals — site behaviours (vanilla JS, no dependencies).
   Depends on motion.js (window.PetMotion) for effects, but every block
   still works without it. Each block is a no-op on pages that do not
   contain its markup. */
(function () {
  "use strict";

  var root = document.documentElement;
  var noop = function () {};
  var Motion = window.PetMotion || {
    reduced: function () { return true; },
    finePointer: function () { return false; },
    canAnimate: function () { return false; },
    burst: noop,
    burstFrom: noop,
    confetti: noop,
    stamp: noop,
    centerOf: function () { return { x: 0, y: 0 }; },
    flip: function (getItems, mutate) { mutate(); }
  };

  function onFrame(callback) {
    var queued = false;
    return function () {
      if (queued) return;
      queued = true;
      window.requestAnimationFrame(function () {
        queued = false;
        callback();
      });
    };
  }

  /* ---------------------------------------------------------------------
     1. Mobile navigation drawer (focus-trapped)
     --------------------------------------------------------------------- */
  (function initNav() {
    var toggle = document.querySelector(".nav-toggle");
    var drawer = document.getElementById("nav-drawer");
    var scrim = document.querySelector(".nav-scrim");
    if (!toggle || !drawer) return;

    var desktop = window.matchMedia("(min-width: 768px)");

    function setOpen(open) {
      root.classList.toggle("nav-open", open);
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
      if (open) {
        var first = drawer.querySelector("a");
        if (first) first.focus({ preventScroll: true });
      }
    }

    function isOpen() {
      return root.classList.contains("nav-open");
    }

    toggle.addEventListener("click", function () {
      setOpen(!isOpen());
    });

    if (scrim) {
      scrim.addEventListener("click", function () {
        setOpen(false);
      });
    }

    drawer.addEventListener("click", function (event) {
      if (event.target.closest("a")) setOpen(false);
    });

    document.addEventListener("keydown", function (event) {
      if (!isOpen()) return;
      if (event.key === "Escape") {
        setOpen(false);
        toggle.focus();
        return;
      }
      // Keep keyboard focus inside the open drawer (toggle + its links).
      if (event.key === "Tab") {
        var items = [toggle].concat(Array.prototype.slice.call(drawer.querySelectorAll("a")));
        var firstItem = items[0];
        var lastItem = items[items.length - 1];
        if (items.indexOf(document.activeElement) === -1) {
          event.preventDefault();
          firstItem.focus();
        } else if (event.shiftKey && document.activeElement === firstItem) {
          event.preventDefault();
          lastItem.focus();
        } else if (!event.shiftKey && document.activeElement === lastItem) {
          event.preventDefault();
          firstItem.focus();
        }
      }
    });

    var onBreakpoint = function (event) {
      if (event.matches) setOpen(false);
    };
    if (desktop.addEventListener) desktop.addEventListener("change", onBreakpoint);
    else if (desktop.addListener) desktop.addListener(onBreakpoint);
  })();

  /* ---------------------------------------------------------------------
     2. Image fallback — if a photo fails, show a critter placeholder
        instead of the browser's broken-image icon.
     --------------------------------------------------------------------- */
  (function initImageFallback() {
    function replace(img) {
      if (!img || img.dataset.fallbackDone || !img.parentNode) return;
      img.dataset.fallbackDone = "true";
      var box = document.createElement("div");
      box.className = "media-fallback";
      box.setAttribute("role", "img");
      box.setAttribute("aria-label", img.alt || "Photo unavailable");

      // Borrow a critter that is already on the page (drawer cat / scroll pup).
      var donor = document.querySelector(".drawer-cat .critter, .scroll-pup .critter");
      if (donor) {
        var critter = donor.cloneNode(true);
        critter.removeAttribute("style");
        box.appendChild(critter);
      }
      var note = document.createElement("small");
      note.textContent = "Photo coming soon";
      box.appendChild(note);
      img.parentNode.replaceChild(box, img);
    }

    document.addEventListener(
      "error",
      function (event) {
        var el = event.target;
        if (el && el.tagName === "IMG" && el.closest("main")) replace(el);
      },
      true
    );

    document.querySelectorAll("main img").forEach(function (img) {
      if (img.complete && img.naturalWidth === 0 && img.currentSrc) replace(img);
    });
  })();

  /* ---------------------------------------------------------------------
     3. Favourites — localStorage-backed (wrapped in try/catch so the page
        still works without storage), navbar badge, card heart toggles.
     --------------------------------------------------------------------- */
  var Favourites = (function () {
    var KEY = "petpals:favourites";
    var memory = [];
    var listeners = [];

    function read() {
      try {
        var raw = window.localStorage.getItem(KEY);
        var parsed = raw ? JSON.parse(raw) : [];
        if (Array.isArray(parsed)) {
          memory = parsed.filter(function (item) {
            return typeof item === "string";
          });
        }
      } catch (error) {
        /* storage unavailable: keep the in-memory list */
      }
      return memory;
    }

    function write() {
      try {
        window.localStorage.setItem(KEY, JSON.stringify(memory));
      } catch (error) {
        /* storage unavailable: favourites last for this page view only */
      }
    }

    function has(name) {
      return memory.indexOf(name) !== -1;
    }

    function toggle(name) {
      var index = memory.indexOf(name);
      if (index === -1) memory.push(name);
      else memory.splice(index, 1);
      write();
      listeners.forEach(function (listener) {
        listener(name, index === -1);
      });
      return index === -1;
    }

    read();

    window.addEventListener("storage", function (event) {
      if (event.key !== KEY) return;
      read();
      listeners.forEach(function (listener) {
        listener(null, false);
      });
    });

    return {
      has: has,
      toggle: toggle,
      count: function () { return memory.length; },
      onChange: function (listener) { listeners.push(listener); }
    };
  })();

  (function initFavouritesUi() {
    var link = document.querySelector(".fav-link");
    var badge = link ? link.querySelector(".fav-count") : null;
    var filterCount = document.getElementById("fav-filter-count");
    var buttons = Array.prototype.slice.call(document.querySelectorAll(".fav-btn[data-fav]"));

    function syncBadge(bump) {
      var count = Favourites.count();
      if (link) {
        link.classList.toggle("has-favs", count > 0);
        link.setAttribute("aria-label", "Favourites: " + count + " saved");
      }
      if (badge) {
        badge.textContent = String(count);
        badge.hidden = count === 0;
        if (bump && count > 0) {
          badge.classList.remove("is-bumping");
          void badge.offsetWidth;
          badge.classList.add("is-bumping");
        }
      }
      if (filterCount) filterCount.textContent = String(count);
    }

    function syncButton(button) {
      var name = button.dataset.fav;
      var on = Favourites.has(name);
      button.setAttribute("aria-pressed", String(on));
      button.setAttribute("aria-label", (on ? "Remove " : "Add ") + name + (on ? " from favourites" : " to favourites"));
    }

    buttons.forEach(function (button) {
      syncButton(button);
      button.addEventListener("click", function () {
        var added = Favourites.toggle(button.dataset.fav);
        button.classList.remove("is-popping");
        void button.offsetWidth;
        button.classList.add("is-popping");
        if (added) Motion.burstFrom(button, { count: 7, kinds: ["heart", "paw", "heart", "paw:coral"] });
      });
    });

    Favourites.onChange(function () {
      buttons.forEach(syncButton);
      syncBadge(true);
    });

    syncBadge(false);
  })();

  /* ---------------------------------------------------------------------
     4. Pets catalog — category / favourites filter, live search, sorting.
        Cards glide to their new positions with FLIP.
     --------------------------------------------------------------------- */
  (function initFilter() {
    var pills = document.querySelectorAll(".filter-pill[data-filter]");
    var groups = document.querySelectorAll(".pets-category[data-category]");
    if (!pills.length || !groups.length) return;

    var searchInput = document.getElementById("pet-search");
    var sortSelect = document.getElementById("pet-sort");
    var noPetsBox = document.getElementById("no-pets-found");
    var noPetsTitle = document.getElementById("no-pets-title");
    var noPetsDesc = document.getElementById("no-pets-desc");
    var resetBtn = document.getElementById("reset-filters-btn");
    var status = document.getElementById("filter-status");
    var allCards = Array.prototype.slice.call(document.querySelectorAll(".pets-grid .pet-card"));

    var emptyDefault = {
      title: noPetsTitle ? noPetsTitle.textContent : "",
      desc: noPetsDesc ? noPetsDesc.textContent : ""
    };

    var currentFilter = "all";
    var currentQuery = "";
    var currentSort = "featured";

    var valid = Array.prototype.map.call(pills, function (pill) {
      return pill.dataset.filter;
    });

    // Store original card order for 'featured' reset
    var originalOrder = [];
    groups.forEach(function (group) {
      var grid = group.querySelector(".pets-grid");
      if (grid) {
        var cards = Array.prototype.slice.call(grid.querySelectorAll(".pet-card"));
        originalOrder.push({ group: group, cards: cards });
      }
    });

    function getOriginalCards(group) {
      for (var i = 0; i < originalOrder.length; i++) {
        if (originalOrder[i].group === group) return originalOrder[i].cards;
      }
      return [];
    }

    function mutate() {
      var totalShown = 0;
      var q = currentQuery.trim().toLowerCase();
      var favouritesOnly = currentFilter === "favourites";

      pills.forEach(function (pill) {
        pill.setAttribute("aria-pressed", String(pill.dataset.filter === currentFilter));
      });

      groups.forEach(function (group) {
        var catMatch = currentFilter === "all" || favouritesOnly || group.dataset.category === currentFilter;
        var grid = group.querySelector(".pets-grid");
        var cards = grid ? Array.prototype.slice.call(grid.querySelectorAll(".pet-card")) : [];
        var groupShown = 0;

        cards.forEach(function (card) {
          var name = (card.dataset.name || (card.querySelector("h3") ? card.querySelector("h3").textContent : "")).toLowerCase();
          var desc = (card.querySelector(".pet-desc") ? card.querySelector(".pet-desc").textContent : "").toLowerCase();
          var textMatch = !q || name.indexOf(q) !== -1 || desc.indexOf(q) !== -1;
          var favMatch = !favouritesOnly || Favourites.has(card.dataset.name);

          var showCard = catMatch && textMatch && favMatch;
          card.hidden = !showCard;
          if (showCard) {
            groupShown++;
            totalShown++;
          }
        });

        // Hide entire group if no cards match inside it
        group.hidden = groupShown === 0;

        // Sort visible cards if grid exists
        if (grid && groupShown > 0) {
          var sorted = Array.prototype.slice.call(cards);
          if (currentSort === "price-asc") {
            sorted.sort(function (a, b) {
              return (parseInt(a.dataset.price, 10) || 0) - (parseInt(b.dataset.price, 10) || 0);
            });
          } else if (currentSort === "price-desc") {
            sorted.sort(function (a, b) {
              return (parseInt(b.dataset.price, 10) || 0) - (parseInt(a.dataset.price, 10) || 0);
            });
          } else if (currentSort === "name-asc") {
            sorted.sort(function (a, b) {
              return (a.dataset.name || "").localeCompare(b.dataset.name || "");
            });
          } else {
            // Restore featured original order
            var orig = getOriginalCards(group);
            if (orig.length) sorted = orig;
          }

          sorted.forEach(function (card) {
            grid.appendChild(card);
          });
        }
      });

      // Show/hide empty state (with a favourites-specific hint)
      if (noPetsBox) {
        noPetsBox.hidden = totalShown > 0;
        var noFavourites = favouritesOnly && !q && Favourites.count() === 0;
        if (noPetsTitle) noPetsTitle.textContent = noFavourites ? "No favourites yet" : emptyDefault.title;
        if (noPetsDesc) {
          noPetsDesc.textContent = noFavourites
            ? "Tap the heart on any companion and they will curl up here, ready for your next visit."
            : emptyDefault.desc;
        }
      }

      // Accessibility status announcement
      if (status) {
        var active = document.querySelector('.filter-pill[aria-pressed="true"]');
        var label = active ? active.dataset.label || active.textContent.trim() : "Pets";
        var queryMsg = q ? ' matching "' + q + '"' : "";
        status.textContent = "Showing " + totalShown + " " + label.toLowerCase() + queryMsg;
      }
    }

    function getCards() {
      return allCards;
    }

    // `animate` is false for the initial deep-link pass so scroll reveals
    // still play; after any interaction every card is marked visible so a
    // filter can never leave one waiting on a reveal.
    function apply(animate) {
      if (animate) {
        allCards.forEach(function (card) {
          card.classList.add("is-visible");
        });
        Motion.flip(getCards, mutate);
      } else {
        mutate();
      }
    }

    pills.forEach(function (pill) {
      pill.addEventListener("click", function () {
        currentFilter = pill.dataset.filter;
        apply(true);
        if (window.history && window.history.replaceState) {
          var hash = currentFilter === "all" ? window.location.pathname + window.location.search : "#" + currentFilter;
          window.history.replaceState(null, "", hash);
        }
      });
    });

    if (searchInput) {
      searchInput.addEventListener("input", function () {
        currentQuery = searchInput.value;
        apply(true);
      });
    }

    if (sortSelect) {
      sortSelect.addEventListener("change", function () {
        currentSort = sortSelect.value;
        apply(true);
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        currentFilter = "all";
        currentQuery = "";
        currentSort = "featured";
        if (searchInput) searchInput.value = "";
        if (sortSelect) sortSelect.value = "featured";
        apply(true);
        if (window.history && window.history.replaceState) {
          window.history.replaceState(null, "", window.location.pathname);
        }
      });
    }

    // Un-favouriting while the Favourites filter is active removes the card.
    Favourites.onChange(function () {
      if (currentFilter === "favourites") apply(true);
    });

    // Deep links such as pets.html#cats (and #favourites from the navbar)
    function applyFromHash(animate) {
      var wanted = window.location.hash.replace("#", "");
      if (valid.indexOf(wanted) !== -1) {
        currentFilter = wanted;
        apply(animate);
      }
    }

    applyFromHash(false);
    window.addEventListener("hashchange", function () {
      applyFromHash(true);
    });

    // Mobile pill row: fade the edge that still has more to scroll.
    var scroller = document.querySelector(".filter-scroller");
    var bar = scroller ? scroller.querySelector(".filter-bar") : null;
    if (scroller && bar) {
      var syncEdges = onFrame(function () {
        var max = bar.scrollWidth - bar.clientWidth;
        scroller.classList.toggle("at-start", bar.scrollLeft <= 4);
        scroller.classList.toggle("at-end", max <= 4 || bar.scrollLeft >= max - 4);
      });
      bar.addEventListener("scroll", syncEdges, { passive: true });
      window.addEventListener("resize", syncEdges, { passive: true });
      syncEdges();

      var pressed = bar.querySelector('.filter-pill[aria-pressed="true"]');
      if (pressed && pressed.offsetLeft + pressed.offsetWidth > bar.clientWidth) {
        bar.scrollLeft = pressed.offsetLeft - 24;
      }
    }
  })();

  /* ---------------------------------------------------------------------
     5. Contact form — validate, then hand off to the visitor's mail app.
        There is no backend, so nothing is claimed as "sent" here.
        A perching cat watches the focused field and holds up an envelope
        on a valid submit.
     --------------------------------------------------------------------- */
  (function initContactForm() {
    var form = document.getElementById("contact-form");
    if (!form) return;

    var status = document.getElementById("form-status");
    var recipient = form.getAttribute("data-recipient") || "";
    var cat = form.querySelector(".form-cat");
    var catSvg = cat ? cat.querySelector(".critter") : null;

    function fieldGroup(field) {
      return field.closest(".form-group");
    }

    function setError(field, message) {
      var group = fieldGroup(field);
      if (!group) return;
      var slot = group.querySelector(".field-error");
      group.classList.toggle("has-error", Boolean(message));
      field.setAttribute("aria-invalid", message ? "true" : "false");
      if (slot) slot.textContent = message || "";
    }

    function validate(field) {
      if (field.type === "submit") return true;
      var message = "";
      if (field.validity.valueMissing) message = "This field is required.";
      else if (field.validity.typeMismatch && field.type === "email") message = "Enter a valid email address.";
      setError(field, message);
      return !message;
    }

    function shake(field) {
      var group = fieldGroup(field);
      if (!group || Motion.reduced()) return;
      group.classList.remove("is-shaking");
      void group.offsetWidth;
      group.classList.add("is-shaking");
      group.addEventListener(
        "animationend",
        function () {
          group.classList.remove("is-shaking");
        },
        { once: true }
      );
    }

    // --- Cat eye tracking -------------------------------------------------
    function lookAt(x, y) {
      if (!catSvg || Motion.reduced()) return;
      var rect = catSvg.getBoundingClientRect();
      var dx = x - (rect.left + rect.width / 2);
      var dy = y - (rect.top + rect.height * 0.55);
      var length = Math.sqrt(dx * dx + dy * dy) || 1;
      var reach = Math.min(1, length / 160);
      catSvg.style.setProperty("--look-x", ((dx / length) * 3.2 * reach).toFixed(2) + "px");
      catSvg.style.setProperty("--look-y", ((dy / length) * 2.6 * reach).toFixed(2) + "px");
    }

    function blinkCat() {
      if (!cat || Motion.reduced()) return;
      cat.classList.remove("is-blinking");
      void cat.offsetWidth;
      cat.classList.add("is-blinking");
    }

    if (catSvg) {
      form.addEventListener("focusin", function (event) {
        if (!event.target.matches("input, select, textarea")) return;
        var rect = event.target.getBoundingClientRect();
        lookAt(rect.left + rect.width / 2, rect.top + rect.height / 2);
        blinkCat();
      });

      var pointer = { x: 0, y: 0 };
      var followPointer = onFrame(function () {
        if (form.contains(document.activeElement) && document.activeElement !== document.body) return;
        lookAt(pointer.x, pointer.y);
      });
      document.addEventListener(
        "pointermove",
        function (event) {
          if (!Motion.finePointer()) return;
          pointer.x = event.clientX;
          pointer.y = event.clientY;
          followPointer();
        },
        { passive: true }
      );
    }

    form.addEventListener(
      "blur",
      function (event) {
        if (event.target.matches("input, select, textarea")) validate(event.target);
      },
      true
    );

    form.addEventListener("input", function (event) {
      var group = fieldGroup(event.target);
      if (group && group.classList.contains("has-error")) validate(event.target);
    });

    form.addEventListener("submit", function (event) {
      event.preventDefault();

      var fields = form.querySelectorAll("input:not([type=submit]), select, textarea");
      var firstInvalid = null;
      fields.forEach(function (field) {
        if (!validate(field)) {
          shake(field);
          if (!firstInvalid) firstInvalid = field;
        }
      });

      if (firstInvalid) {
        firstInvalid.focus();
        if (status) {
          status.hidden = false;
          status.textContent = "Please fix the highlighted fields and try again.";
        }
        return;
      }

      var data = new FormData(form);
      var inquiry = form.elements["inquiry-type"];
      var inquiryLabel = inquiry && inquiry.selectedIndex > -1 ? inquiry.options[inquiry.selectedIndex].text : "";
      var body = [
        "Name: " + (data.get("name") || ""),
        "Email: " + (data.get("email") || ""),
        "Phone: " + (data.get("phone") || "-"),
        "Pet type: " + (data.get("pet-type") || "-"),
        "Inquiry type: " + inquiryLabel,
        "",
        String(data.get("message") || "")
      ].join("\n");

      var href =
        "mailto:" +
        recipient +
        "?subject=" +
        encodeURIComponent("Pet Pals enquiry: " + inquiryLabel) +
        "&body=" +
        encodeURIComponent(body);

      if (status) {
        status.hidden = false;
        status.textContent =
          "Opening your email app with this message ready to send. If nothing opens, email us at " + recipient + ".";
      }

      // The cat holds up an envelope with a burst of paw confetti, then the
      // existing mailto hand-off runs.
      var handOff = function () {
        window.location.href = href;
      };

      if (cat && !Motion.reduced()) {
        cat.classList.add("is-sent");
        var point = Motion.centerOf(cat);
        Motion.confetti(point.x, point.y - 20);
        window.setTimeout(handOff, 900);
        window.setTimeout(function () {
          cat.classList.remove("is-sent");
        }, 4200);
      } else {
        if (cat) cat.classList.add("is-sent");
        handOff();
      }
    });
  })();

  /* ---------------------------------------------------------------------
     6. Contact form URL pre-fill — pre-select inquiry type and pet
     --------------------------------------------------------------------- */
  (function initContactPreFill() {
    var form = document.getElementById("contact-form");
    if (!form || !window.location.search) return;

    var params = new URLSearchParams(window.location.search);
    var service = params.get("service") || params.get("inquiry");
    var pet = params.get("pet");

    if (service && form.elements["inquiry-type"]) {
      var select = form.elements["inquiry-type"];
      var serviceMap = {
        grooming: "grooming",
        vet: "vet",
        veterinary: "vet",
        training: "training",
        adoption: "adoption",
        adopt: "adoption",
        general: "general"
      };
      var targetValue = serviceMap[service.toLowerCase()] || service.toLowerCase();
      for (var i = 0; i < select.options.length; i++) {
        if (select.options[i].value.toLowerCase() === targetValue) {
          select.selectedIndex = i;
          break;
        }
      }
    }

    if (pet && form.elements["pet-type"]) {
      form.elements["pet-type"].value = pet;
    }

    if (pet && form.elements["message"] && !form.elements["message"].value) {
      form.elements["message"].value = "Hello! I am interested in adopting / inquiring about the " + pet + ". Please let me know current availability and next steps.";
    }

    // Smoothly focus/scroll into form card if redirected from a specific CTA
    if (service || pet) {
      var formCard = form.closest(".form-card") || form;
      setTimeout(function () {
        formCard.scrollIntoView({ behavior: Motion.reduced() ? "auto" : "smooth", block: "center" });
      }, 250);
    }
  })();

  /* ---------------------------------------------------------------------
     7. Map — branded loading state until the iframe has loaded
     --------------------------------------------------------------------- */
  (function initMap() {
    var frame = document.querySelector(".map-frame");
    var iframe = frame ? frame.querySelector("iframe") : null;
    if (!frame || !iframe) return;

    var reveal = function () {
      frame.classList.add("is-loaded");
    };
    iframe.addEventListener("load", reveal);
    // Never leave the map hidden if the load event was missed or is slow.
    window.setTimeout(reveal, 6000);
  })();

  /* ---------------------------------------------------------------------
     8. Scroll progress (tiny trotting pup) + back-to-top ball
     --------------------------------------------------------------------- */
  (function initScrollChrome() {
    var progress = document.querySelector(".scroll-progress");
    var bar = progress ? progress.querySelector(".scroll-progress-bar") : null;
    var pup = progress ? progress.querySelector(".scroll-pup") : null;
    var toTop = document.querySelector(".to-top");
    var trotTimer = 0;

    if (toTop) toTop.hidden = false;

    var update = onFrame(function () {
      var doc = document.documentElement;
      var max = doc.scrollHeight - window.innerHeight;
      var y = window.pageYOffset || doc.scrollTop || 0;
      var p = max > 0 ? Math.min(Math.max(y / max, 0), 1) : 0;

      root.classList.toggle("is-scrolled", y > 24);
      if (bar) bar.style.transform = "scaleX(" + p.toFixed(4) + ")";
      if (pup && progress) {
        pup.style.transform = "translateX(" + (progress.clientWidth * p).toFixed(1) + "px)";
        if (!Motion.reduced()) {
          pup.classList.add("is-trotting");
          window.clearTimeout(trotTimer);
          trotTimer = window.setTimeout(function () {
            pup.classList.remove("is-trotting");
          }, 180);
        }
      }
      if (toTop) toTop.classList.toggle("is-visible", y > 600);
    });

    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update, { passive: true });
    update();

    if (toTop) {
      toTop.addEventListener("click", function () {
        if (Motion.reduced()) {
          window.scrollTo(0, 0);
        } else {
          toTop.classList.remove("is-launching");
          void toTop.offsetWidth;
          toTop.classList.add("is-launching");
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
        var brand = document.querySelector(".navbar-brand");
        if (brand) brand.focus({ preventScroll: true });
      });
    }
  })();

  /* ---------------------------------------------------------------------
     9. Footer — a bunny hops along the top border about every 12 seconds,
        only while the footer is in view and the tab is visible.
     --------------------------------------------------------------------- */
  (function initFooterBunny() {
    var footer = document.querySelector(".site-footer");
    var bunny = footer ? footer.querySelector(".footer-bunny") : null;
    if (!footer || !bunny) return;

    var running = false;

    function hop() {
      if (running || Motion.reduced() || document.hidden) return;
      if (!footer.classList.contains("is-inview") || !Motion.canAnimate(bunny)) return;
      running = true;
      var width = footer.clientWidth;
      bunny.classList.add("is-hopping");
      var animation = bunny.animate(
        [{ transform: "translateX(-60px)" }, { transform: "translateX(" + (width + 20) + "px)" }],
        { duration: Math.max(4200, width * 5), easing: "linear" }
      );
      var done = function () {
        bunny.classList.remove("is-hopping");
        running = false;
      };
      animation.onfinish = done;
      animation.oncancel = done;
    }

    window.setTimeout(hop, 2500);
    window.setInterval(hop, 12000);
  })();

  /* Footer stage: tap any of the critters for a little hop and some hearts. */
  (function initFooterStage() {
    var stage = document.querySelector(".footer-stage");
    if (!stage) return;

    stage.addEventListener("click", function (event) {
      var critter = event.target.closest ? event.target.closest(".stage-critter, .stage-runner") : null;
      if (!critter || Motion.reduced()) return;
      Motion.burstFrom(critter, { count: 5, spread: 44, kinds: ["heart", "paw:gold", "sparkle"] });
      critter.classList.remove("is-booped");
      void critter.offsetWidth;
      critter.classList.add("is-booped");
    });
  })();

  /* ---------------------------------------------------------------------
     10. Home — mascot pup (tilt toward the cursor, happy hop, hearts, and
         a five-click paw-confetti easter egg), marquee speed, paw trail.
     --------------------------------------------------------------------- */
  (function initMascot() {
    var mascot = document.querySelector(".hero-mascot");
    if (!mascot) return;

    var clicks = 0;
    var clickTimer = 0;

    function hop() {
      if (Motion.reduced()) return;
      mascot.classList.remove("is-hopping");
      void mascot.offsetWidth;
      mascot.classList.add("is-hopping");
    }

    mascot.addEventListener("animationend", function (event) {
      if (event.animationName === "hop-again") mascot.classList.remove("is-hopping");
    });

    mascot.addEventListener("click", function () {
      var rect = mascot.getBoundingClientRect();
      var x = rect.left + rect.width / 2;
      var y = rect.top + rect.height * 0.3;
      hop();

      clicks++;
      window.clearTimeout(clickTimer);
      clickTimer = window.setTimeout(function () {
        clicks = 0;
      }, 2200);

      if (clicks >= 5) {
        clicks = 0;
        Motion.confetti(x, y);
      } else {
        Motion.burst(x, y, { count: 8, spread: 90, kinds: ["heart", "paw", "heart", "paw:coral"] });
      }
    });

    // Gentle tilt toward the cursor (≤6°), fine pointers only.
    var tiltEl = mascot.querySelector(".hero-mascot-tilt");
    var hero = document.querySelector(".hero");
    if (tiltEl && hero) {
      var pointerX = 0;
      var applyTilt = onFrame(function () {
        var rect = mascot.getBoundingClientRect();
        var offset = (pointerX - (rect.left + rect.width / 2)) / (window.innerWidth / 2);
        var angle = Math.max(-6, Math.min(6, offset * 6));
        tiltEl.style.setProperty("--tilt", angle.toFixed(2) + "deg");
      });

      hero.addEventListener(
        "pointermove",
        function (event) {
          if (Motion.reduced() || !Motion.finePointer()) return;
          pointerX = event.clientX;
          applyTilt();
        },
        { passive: true }
      );

      hero.addEventListener("pointerleave", function () {
        tiltEl.style.setProperty("--tilt", "0deg");
      });
    }
  })();

  (function initMarqueeVelocity() {
    var track = document.querySelector(".marquee-track");
    if (!track || typeof track.getAnimations !== "function") return;

    var lastY = window.pageYOffset;
    var lastTime = performance.now();
    var settleTimer = 0;

    function setRate(rate) {
      if (Motion.reduced()) return;
      track.getAnimations().forEach(function (animation) {
        animation.playbackRate = rate;
      });
    }

    window.addEventListener(
      "scroll",
      onFrame(function () {
        var now = performance.now();
        var y = window.pageYOffset;
        var velocity = Math.abs(y - lastY) / Math.max(16, now - lastTime);
        lastY = y;
        lastTime = now;
        setRate(1 + Math.min(velocity * 1.6, 3.5));
        window.clearTimeout(settleTimer);
        settleTimer = window.setTimeout(function () {
          setRate(1);
        }, 220);
      }),
      { passive: true }
    );
  })();

  (function initPawTrail() {
    var hero = document.querySelector(".hero");
    if (!hero || !window.PetMotion) return;

    var lastX = 0;
    var lastY = 0;
    var live = 0;
    var flipSide = false;

    hero.addEventListener(
      "pointermove",
      function (event) {
        if (Motion.reduced() || !Motion.finePointer() || event.pointerType === "touch") return;
        var dx = event.clientX - lastX;
        var dy = event.clientY - lastY;
        if (dx * dx + dy * dy < 70 * 70 || live >= 10) return;
        lastX = event.clientX;
        lastY = event.clientY;
        if (event.target.closest && event.target.closest("a, button")) return;

        var node = window.PetMotion.spriteIcon("paw", "fx-trail");
        if (!Motion.canAnimate(node)) return;
        window.PetMotion.fxLayer().appendChild(node);
        live++;
        flipSide = !flipSide;
        var angle = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
        var offset = flipSide ? 9 : -9;
        var base = "translate(" + event.clientX + "px," + event.clientY + "px) rotate(" + angle.toFixed(0) + "deg) translateX(" + offset + "px)";
        var animation = node.animate(
          [
            { transform: base + " scale(0.5)", opacity: 0 },
            { transform: base + " scale(1)", opacity: 0.32, offset: 0.2 },
            { transform: base + " scale(1)", opacity: 0 }
          ],
          { duration: 1100, easing: "ease-out", fill: "both" }
        );
        var done = function () {
          live = Math.max(0, live - 1);
          if (node.parentNode) node.parentNode.removeChild(node);
        };
        animation.onfinish = done;
        animation.oncancel = done;
      },
      { passive: true }
    );
  })();
})();
