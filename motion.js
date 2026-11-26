/* Pet Pals — shared motion utilities (vanilla JS, no dependencies).
   Exposes window.PetMotion: reveal observer, FLIP helper, particle burst,
   paw stamp, pointer tilt and a loop pauser. Everything degrades to a calm,
   static page under prefers-reduced-motion. */
(function () {
  "use strict";

  var root = document.documentElement;
  var reduceQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  var fineQuery = window.matchMedia("(hover: hover) and (pointer: fine)");
  var SVG_NS = "http://www.w3.org/2000/svg";
  var EASE_OUT = "cubic-bezier(.16,1,.3,1)";
  var MAX_PARTICLES = 40;
  var liveParticles = 0;

  function reduced() {
    return reduceQuery.matches;
  }

  function finePointer() {
    return fineQuery.matches;
  }

  function canAnimate(el) {
    return !reduced() && el && typeof el.animate === "function";
  }

  /* ---------------------------------------------------------------------
     Effects layer + sprite icons
     --------------------------------------------------------------------- */
  var layer = null;

  function fxLayer() {
    if (!layer) {
      layer = document.createElement("div");
      layer.className = "fx-layer";
      layer.setAttribute("aria-hidden", "true");
      document.body.appendChild(layer);
    }
    return layer;
  }

  function spriteIcon(name, className) {
    var svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("class", className);
    svg.setAttribute("aria-hidden", "true");
    var use = document.createElementNS(SVG_NS, "use");
    use.setAttribute("href", "#i-" + name);
    svg.appendChild(use);
    return svg;
  }

  function centerOf(el) {
    var rect = el.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  }

  /* ---------------------------------------------------------------------
     Particle burst: hearts / paws fly out from a point, then are removed.
     --------------------------------------------------------------------- */
  function burst(x, y, options) {
    if (reduced()) return;
    var opts = options || {};
    var kinds = opts.kinds || ["heart", "paw"];
    var count = Math.min(opts.count || 7, MAX_PARTICLES - liveParticles);
    var spread = opts.spread || 70;
    var host = fxLayer();

    for (var i = 0; i < count; i++) {
      (function (index) {
        var kind = kinds[index % kinds.length];
        var parts = kind.split(":");
        var node = spriteIcon(parts[0], "fx-particle fx-particle--" + (parts[1] || parts[0]));
        if (!canAnimate(node)) return;
        host.appendChild(node);
        liveParticles++;

        var angle = (Math.PI * 2 * index) / count + (Math.random() - 0.5) * 0.7;
        var distance = spread * (0.6 + Math.random() * 0.7);
        var dx = Math.cos(angle) * distance;
        var dy = Math.sin(angle) * distance - (opts.lift || 26);
        var spin = (Math.random() - 0.5) * 120;
        var size = 0.7 + Math.random() * 0.7;
        var origin = "translate(" + x + "px," + y + "px)";

        var animation = node.animate(
          [
            { transform: origin + " scale(0.2) rotate(0deg)", opacity: 0 },
            { transform: origin + " translate(" + dx * 0.6 + "px," + dy * 0.6 + "px) scale(" + size + ") rotate(" + spin * 0.6 + "deg)", opacity: 1, offset: 0.35 },
            { transform: origin + " translate(" + dx + "px," + (dy + (opts.fall || 34)) + "px) scale(" + size * 0.8 + ") rotate(" + spin + "deg)", opacity: 0 }
          ],
          { duration: (opts.duration || 900) + Math.random() * 300, easing: EASE_OUT, fill: "both" }
        );

        var done = function () {
          liveParticles = Math.max(0, liveParticles - 1);
          if (node.parentNode) node.parentNode.removeChild(node);
        };
        animation.onfinish = done;
        animation.oncancel = done;
      })(i);
    }
  }

  function burstFrom(el, options) {
    if (!el) return;
    var point = centerOf(el);
    burst(point.x, point.y, options);
  }

  /* Paw confetti: a wider, taller shower used for the easter egg + form */
  function confetti(x, y) {
    burst(x, y, {
      count: 22,
      spread: 190,
      lift: 90,
      fall: 150,
      duration: 1400,
      kinds: ["paw", "paw:gold", "heart", "paw:coral", "sparkle"]
    });
  }

  /* ---------------------------------------------------------------------
     Paw-stamp ripple from the press point
     --------------------------------------------------------------------- */
  function stamp(x, y) {
    if (reduced()) return;
    var node = spriteIcon("paw", "fx-stamp");
    if (!canAnimate(node)) return;
    fxLayer().appendChild(node);
    var origin = "translate(" + x + "px," + y + "px)";
    var tilt = (Math.random() - 0.5) * 50;
    var animation = node.animate(
      [
        { transform: origin + " scale(0.3) rotate(" + tilt + "deg)", opacity: 0.55 },
        { transform: origin + " scale(1.5) rotate(" + tilt + "deg)", opacity: 0 }
      ],
      { duration: 520, easing: EASE_OUT, fill: "both" }
    );
    var done = function () {
      if (node.parentNode) node.parentNode.removeChild(node);
    };
    animation.onfinish = done;
    animation.oncancel = done;
  }

  function initPressFeedback() {
    var selector = ".btn, .filter-pill, .round-arrow, .to-top, .hero-card";
    document.addEventListener(
      "pointerdown",
      function (event) {
        if (event.button !== undefined && event.button !== 0) return;
        var target = event.target.closest ? event.target.closest(selector) : null;
        if (target) stamp(event.clientX, event.clientY);
      },
      { passive: true }
    );
  }

  /* ---------------------------------------------------------------------
     FLIP: record positions, mutate the DOM, glide to the new positions.
     --------------------------------------------------------------------- */
  function flip(getItems, mutate) {
    if (reduced()) {
      mutate();
      return;
    }

    var first = new Map();
    getItems().forEach(function (el) {
      if (el.hidden || !el.offsetParent) return;
      first.set(el, el.getBoundingClientRect());
    });

    mutate();

    var viewport = window.innerHeight;
    getItems().forEach(function (el, index) {
      if (el.hidden || !el.offsetParent || !canAnimate(el)) return;
      var last = el.getBoundingClientRect();
      var before = first.get(el);
      // Skip work for cards that are far off-screen both before and after.
      if (last.bottom < -200 && (!before || before.bottom < -200)) return;
      if (last.top > viewport + 200 && (!before || before.top > viewport + 200)) return;

      if (before) {
        var dx = before.left - last.left;
        var dy = before.top - last.top;
        if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
        el.animate(
          [{ transform: "translate(" + dx + "px," + dy + "px)" }, { transform: "translate(0,0)" }],
          { duration: 400, easing: EASE_OUT }
        );
      } else {
        el.animate(
          [{ opacity: 0, transform: "translateY(18px) scale(0.94)" }, { opacity: 1, transform: "none" }],
          { duration: 400, delay: Math.min(index, 8) * 30, easing: EASE_OUT, fill: "backwards" }
        );
      }
    });
  }

  /* ---------------------------------------------------------------------
     Pointer tilt (≤6°), fine pointers only. Sets --rx / --ry on the card.
     --------------------------------------------------------------------- */
  function initTilt() {
    var MAX = 6;
    var active = null;
    var frame = 0;
    var px = 0;
    var py = 0;

    function apply() {
      frame = 0;
      if (!active) return;
      var rect = active.getBoundingClientRect();
      var nx = (px - rect.left) / rect.width - 0.5;
      var ny = (py - rect.top) / rect.height - 0.5;
      active.style.setProperty("--ry", (nx * 2 * MAX).toFixed(2) + "deg");
      active.style.setProperty("--rx", (-ny * 2 * MAX).toFixed(2) + "deg");
    }

    function release(el) {
      if (!el) return;
      el.classList.remove("is-tilting");
      el.style.removeProperty("--rx");
      el.style.removeProperty("--ry");
    }

    document.addEventListener(
      "pointermove",
      function (event) {
        if (reduced() || !finePointer() || event.pointerType === "touch") return;
        var card = event.target.closest ? event.target.closest(".tilt") : null;
        if (card !== active) {
          release(active);
          active = card;
          if (active) active.classList.add("is-tilting");
        }
        if (!active) return;
        px = event.clientX;
        py = event.clientY;
        if (!frame) frame = window.requestAnimationFrame(apply);
      },
      { passive: true }
    );

    document.addEventListener("pointerleave", function () {
      release(active);
      active = null;
    });

    window.addEventListener("blur", function () {
      release(active);
      active = null;
    });
  }

  /* ---------------------------------------------------------------------
     Word splitting for word-pop headings
     --------------------------------------------------------------------- */
  function splitWords(el) {
    if (el.dataset.split) return;
    el.dataset.split = "true";
    var counter = 0;

    function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (child) {
        if (child.nodeType === 3) {
          var parts = child.textContent.split(/(\s+)/);
          var fragment = document.createDocumentFragment();
          parts.forEach(function (part) {
            if (!part) return;
            if (/^\s+$/.test(part)) {
              fragment.appendChild(document.createTextNode(" "));
              return;
            }
            var span = document.createElement("span");
            span.className = "w";
            span.style.setProperty("--w", String(counter++));
            span.textContent = part;
            fragment.appendChild(span);
          });
          node.replaceChild(fragment, child);
        } else if (child.nodeType === 1 && !child.classList.contains("w")) {
          walk(child);
        }
      });
    }

    walk(el);
  }

  /* ---------------------------------------------------------------------
     Scroll reveals (varied: rise, slide, photo-reveal, word-pop)
     --------------------------------------------------------------------- */
  function initReveal() {
    var items = Array.prototype.slice.call(document.querySelectorAll("[data-reveal]"));
    if (!items.length) return;

    if (!reduced()) {
      items.forEach(function (el) {
        if (el.getAttribute("data-reveal") === "pop") splitWords(el);
      });
    }

    if (!("IntersectionObserver" in window) || reduced()) {
      items.forEach(function (el) {
        el.classList.add("is-visible");
      });
      return;
    }

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" }
    );

    items.forEach(function (el) {
      observer.observe(el);
    });

    // Safety net: nothing may stay hidden if the observer never fires.
    window.addEventListener("load", function () {
      window.setTimeout(function () {
        items.forEach(function (el) {
          var rect = el.getBoundingClientRect();
          if (rect.top < window.innerHeight && rect.bottom > 0) el.classList.add("is-visible");
        });
      }, 1200);
    });
  }

  /* ---------------------------------------------------------------------
     Loop pauser: ambient loops only run while on screen and while the tab
     is visible. Also drives peeks and star ratings that fire on entry.
     --------------------------------------------------------------------- */
  function initInView() {
    var loops = Array.prototype.slice.call(
      document.querySelectorAll("[data-loop], [data-peek-inview], [data-peek-host], .stars, .site-footer")
    );

    function setHidden() {
      root.classList.toggle("is-doc-hidden", document.hidden);
    }
    document.addEventListener("visibilitychange", setHidden);
    setHidden();

    if (!("IntersectionObserver" in window)) {
      loops.forEach(function (el) {
        el.classList.add("is-inview", "is-lit");
      });
      return;
    }

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          var el = entry.target;
          el.classList.toggle("is-inview", entry.isIntersecting);
          if (!entry.isIntersecting) return;

          if (el.classList.contains("stars")) el.classList.add("is-lit");

          // Peek once when a host scrolls into view (touch has no hover).
          if (el.hasAttribute("data-peek-host") && !el.dataset.peeked && !reduced()) {
            el.dataset.peeked = "true";
            var peek = el.querySelector(":scope > .peek");
            if (peek) {
              window.setTimeout(function () {
                peek.classList.add("is-peeking");
                window.setTimeout(function () {
                  peek.classList.remove("is-peeking");
                }, 3800);
              }, 700);
            }
          }
        });
      },
      { threshold: 0.25 }
    );

    loops.forEach(function (el) {
      observer.observe(el);
    });
  }

  window.PetMotion = {
    reduced: reduced,
    finePointer: finePointer,
    canAnimate: canAnimate,
    spriteIcon: spriteIcon,
    fxLayer: fxLayer,
    centerOf: centerOf,
    burst: burst,
    burstFrom: burstFrom,
    confetti: confetti,
    stamp: stamp,
    flip: flip,
    EASE_OUT: EASE_OUT
  };

  initReveal();
  initInView();
  initTilt();
  initPressFeedback();
})();
