/* ==========================================================================
   Global behaviour — reveal, counters, overlays, gallery, misc interactions.
   Exposes window.UI for page scripts.
   ========================================================================== */
(function (global) {
  "use strict";

  var icon = global.icon;
  var D = global.DATA;

  /* ------------------------------------------------------------ helpers -- */
  function qs(sel, ctx) { return (ctx || document).querySelector(sel); }
  function qsa(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }

  function param(name) {
    var m = new RegExp("[?&]" + name + "=([^&#]*)").exec(window.location.search);
    return m ? decodeURIComponent(m[1].replace(/\+/g, " ")) : null;
  }

  function debounce(fn, wait) {
    var t;
    return function () {
      var args = arguments, ctx = this;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(ctx, args); }, wait || 180);
    };
  }

  var reduceMotion = !!(window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  /* -------------------------------------------------- image fallbacks ---- */
  function guardImages(root) {
    qsa("img", root || document).forEach(function (im) {
      if (im.dataset.guarded) return;
      im.dataset.guarded = "1";
      if (im.complete && im.naturalWidth === 0 && im.getAttribute("src")) {
        im.classList.add("img-failed");
      }
      im.addEventListener("error", function () {
        im.classList.add("img-failed");
      });
    });
  }

  /* ------------------------------------------------------------ reveal --- */
  var revealObserver = null;

  function observeReveals(root) {
    var nodes = qsa(".reveal:not(.is-visible)", root || document);
    if (reduceMotion || !("IntersectionObserver" in window)) {
      nodes.forEach(function (n) { n.classList.add("is-visible"); });
      return;
    }
    if (!revealObserver) {
      revealObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            revealObserver.unobserve(entry.target);
          }
        });
      }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    }
    nodes.forEach(function (n) { revealObserver.observe(n); });
  }

  /* ---------------------------------------------------------- counters --- */
  function animateCounter(el) {
    var target = parseFloat(el.dataset.count);
    if (isNaN(target)) return;
    var suffix = el.dataset.suffix || "";
    if (reduceMotion) { el.textContent = target + suffix; return; }
    var dur = 1400, start = null;
    function step(ts) {
      if (!start) start = ts;
      var p = Math.min((ts - start) / dur, 1);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(target * eased) + suffix;
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  function initCounters(root) {
    var nodes = qsa("[data-count]", root || document);
    if (!nodes.length) return;
    if (!("IntersectionObserver" in window)) { nodes.forEach(animateCounter); return; }
    var obs = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { animateCounter(e.target); obs.unobserve(e.target); }
      });
    }, { threshold: 0.4 });
    nodes.forEach(function (n) { obs.observe(n); });
  }

  /* ------------------------------------------------- progress bar fills -- */
  function initProgressBars(root) {
    var nodes = qsa(".progress-fill[data-value]", root || document);
    if (!nodes.length) return;
    var fill = function (n) { n.style.width = Math.max(0, Math.min(100, +n.dataset.value)) + "%"; };
    if (!("IntersectionObserver" in window)) { nodes.forEach(fill); return; }
    var obs = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { fill(e.target); obs.unobserve(e.target); }
      });
    }, { threshold: 0.3 });
    nodes.forEach(function (n) { obs.observe(n); });
  }

  /* ------------------------------------------------------------- toast --- */
  var toastStack = null;

  function toast(title, message, iconName) {
    if (!toastStack) {
      toastStack = document.createElement("div");
      toastStack.className = "toast-stack";
      toastStack.setAttribute("role", "status");
      toastStack.setAttribute("aria-live", "polite");
      document.body.appendChild(toastStack);
    }
    var el = document.createElement("div");
    el.className = "toast";
    el.innerHTML =
      '<span class="toast__icon">' + icon(iconName || "check") + "</span>" +
      '<span class="toast__msg"><strong>' + title + "</strong>" +
      (message ? "<span>" + message + "</span>" : "") + "</span>";
    toastStack.appendChild(el);
    setTimeout(function () {
      el.classList.add("is-leaving");
      setTimeout(function () { el.remove(); }, 320);
    }, 4200);
  }

  /* ------------------------------------------------------------- modal --- */
  var modalRoot = null;
  var lastFocused = null;

  function ensureModalRoot() {
    if (modalRoot) return modalRoot;
    modalRoot = document.createElement("div");
    modalRoot.className = "modal-backdrop";
    modalRoot.setAttribute("role", "dialog");
    modalRoot.setAttribute("aria-modal", "true");
    modalRoot.innerHTML = '<div class="modal"></div>';
    document.body.appendChild(modalRoot);

    modalRoot.addEventListener("click", function (e) {
      if (e.target === modalRoot) closeModal();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && modalRoot.classList.contains("is-open")) closeModal();
      if (e.key === "Tab" && modalRoot.classList.contains("is-open")) trapFocus(e, modalRoot);
    });
    return modalRoot;
  }

  function trapFocus(e, container) {
    var focusable = qsa(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      container
    ).filter(function (el) { return el.offsetParent !== null; });
    if (!focusable.length) return;
    var first = focusable[0], last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  function openModal(html, labelledBy) {
    var root = ensureModalRoot();
    lastFocused = document.activeElement;
    root.querySelector(".modal").innerHTML = html;
    if (labelledBy) root.setAttribute("aria-label", labelledBy);
    root.classList.add("is-open");
    document.body.classList.add("no-scroll");
    guardImages(root);
    var closeBtn = root.querySelector("[data-modal-close]");
    if (closeBtn) closeBtn.addEventListener("click", closeModal);
    qsa("[data-modal-dismiss]", root).forEach(function (b) {
      b.addEventListener("click", closeModal);
    });
    setTimeout(function () {
      var focusTarget = root.querySelector("input, select, textarea, button");
      if (focusTarget) focusTarget.focus();
    }, 120);
    return root.querySelector(".modal");
  }

  function closeModal() {
    if (!modalRoot) return;
    modalRoot.classList.remove("is-open");
    document.body.classList.remove("no-scroll");
    if (lastFocused && lastFocused.focus) lastFocused.focus();
    setTimeout(function () {
      if (modalRoot && !modalRoot.classList.contains("is-open")) {
        modalRoot.querySelector(".modal").innerHTML = "";
      }
    }, 320);
  }

  /* ---------------------------------------------------------- lightbox --- */
  var lb = null, lbImages = [], lbIndex = 0;

  function ensureLightbox() {
    if (lb) return lb;
    lb = document.createElement("div");
    lb.className = "lightbox";
    lb.setAttribute("role", "dialog");
    lb.setAttribute("aria-modal", "true");
    lb.setAttribute("aria-label", "Image viewer");
    lb.innerHTML =
      '<button class="lightbox__close" type="button" aria-label="Close image viewer">' + icon("close") + "</button>" +
      '<button class="lightbox__nav lightbox__nav--prev" type="button" aria-label="Previous image">' + icon("chevron-left") + "</button>" +
      '<button class="lightbox__nav lightbox__nav--next" type="button" aria-label="Next image">' + icon("chevron-right") + "</button>" +
      '<div><img alt=""><div class="lightbox__caption"></div></div>';
    document.body.appendChild(lb);

    lb.querySelector(".lightbox__close").addEventListener("click", closeLightbox);
    lb.querySelector(".lightbox__nav--prev").addEventListener("click", function () { stepLightbox(-1); });
    lb.querySelector(".lightbox__nav--next").addEventListener("click", function () { stepLightbox(1); });
    lb.addEventListener("click", function (e) { if (e.target === lb) closeLightbox(); });
    document.addEventListener("keydown", function (e) {
      if (!lb.classList.contains("is-open")) return;
      if (e.key === "Escape") closeLightbox();
      if (e.key === "ArrowLeft") stepLightbox(-1);
      if (e.key === "ArrowRight") stepLightbox(1);
    });
    return lb;
  }

  function renderLightbox() {
    var item = lbImages[lbIndex];
    if (!item) return;
    var imgEl = lb.querySelector("img");
    imgEl.src = item.src;
    imgEl.alt = item.alt || "";
    lb.querySelector(".lightbox__caption").textContent =
      (item.alt || "") + "  ·  " + (lbIndex + 1) + " / " + lbImages.length;
    guardImages(lb);
  }

  function stepLightbox(dir) {
    lbIndex = (lbIndex + dir + lbImages.length) % lbImages.length;
    renderLightbox();
  }

  function openLightbox(images, index) {
    ensureLightbox();
    lbImages = images;
    lbIndex = index || 0;
    renderLightbox();
    lb.classList.add("is-open");
    document.body.classList.add("no-scroll");
    lb.querySelector(".lightbox__close").focus();
  }

  function closeLightbox() {
    if (!lb) return;
    lb.classList.remove("is-open");
    document.body.classList.remove("no-scroll");
  }

  /* Any container marked data-lightbox-group wires its images automatically */
  function initLightboxGroups(root) {
    qsa("[data-lightbox-group]", root || document).forEach(function (group) {
      if (group.dataset.lbBound) return;
      group.dataset.lbBound = "1";
      group.addEventListener("click", function (e) {
        var trigger = e.target.closest("[data-lightbox-item]");
        if (!trigger) return;
        var items = qsa("[data-lightbox-item]", group);
        var images = items.map(function (t) {
          var im = t.querySelector("img");
          return { src: (im && (im.dataset.full || im.src)) || "", alt: (im && im.alt) || "" };
        });
        openLightbox(images, items.indexOf(trigger));
      });
    });
  }

  /* --------------------------------------------------------- accordion --- */
  function initAccordions(root) {
    qsa(".accordion", root || document).forEach(function (acc) {
      if (acc.dataset.bound) return;
      acc.dataset.bound = "1";
      qsa(".accordion__trigger", acc).forEach(function (btn) {
        btn.addEventListener("click", function () {
          var item = btn.closest(".accordion__item");
          var panel = item.querySelector(".accordion__panel");
          var isOpen = item.classList.contains("is-open");

          if (!acc.dataset.multi) {
            qsa(".accordion__item.is-open", acc).forEach(function (other) {
              if (other !== item) {
                other.classList.remove("is-open");
                other.querySelector(".accordion__panel").style.maxHeight = null;
                other.querySelector(".accordion__trigger").setAttribute("aria-expanded", "false");
              }
            });
          }

          item.classList.toggle("is-open", !isOpen);
          btn.setAttribute("aria-expanded", String(!isOpen));
          panel.style.maxHeight = isOpen ? null : panel.scrollHeight + "px";
        });
      });
    });
  }

  /* -------------------------------------------------------------- tabs --- */
  function initTabs(root) {
    qsa("[data-tabs]", root || document).forEach(function (group) {
      if (group.dataset.bound) return;
      group.dataset.bound = "1";
      var buttons = qsa("[data-tab]", group);
      buttons.forEach(function (btn) {
        btn.addEventListener("click", function () {
          var target = btn.dataset.tab;
          buttons.forEach(function (b) {
            var on = b === btn;
            b.classList.toggle("is-active", on);
            b.setAttribute("aria-selected", String(on));
          });
          var scope = group.dataset.tabsScope
            ? document.querySelector(group.dataset.tabsScope) : document;
          qsa("[data-tab-panel]", scope).forEach(function (panel) {
            panel.classList.toggle("is-active", panel.dataset.tabPanel === target);
          });
        });
      });
    });
  }

  /* ------------------------------------------------------ to-top button -- */
  function initToTop() {
    var btn = document.createElement("button");
    btn.className = "to-top";
    btn.type = "button";
    btn.setAttribute("aria-label", "Back to top");
    btn.innerHTML = icon("arrow-up");
    document.body.appendChild(btn);
    btn.addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
    });
    window.addEventListener("scroll", function () {
      btn.classList.toggle("is-visible", window.scrollY > 640);
    }, { passive: true });
  }

  /* ------------------------------------------------- reading progress ---- */
  function initReadProgress() {
    var article = qs("[data-read-progress]");
    if (!article) return;
    var bar = document.createElement("div");
    bar.className = "read-progress";
    document.body.appendChild(bar);
    var update = function () {
      var rect = article.getBoundingClientRect();
      var total = rect.height - window.innerHeight;
      var passed = -rect.top;
      var pct = total > 0 ? Math.max(0, Math.min(1, passed / total)) : 0;
      bar.style.width = (pct * 100).toFixed(1) + "%";
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
  }

  /* ------------------------------------------------ table of contents ---- */
  function initToc() {
    var toc = qs("[data-toc]");
    if (!toc) return;
    var links = qsa("a", toc);
    var targets = links.map(function (a) { return qs(a.getAttribute("href")); }).filter(Boolean);
    if (!targets.length) return;
    var onScroll = function () {
      var pos = window.scrollY + 160;
      var activeIndex = 0;
      targets.forEach(function (t, i) { if (t.offsetTop <= pos) activeIndex = i; });
      links.forEach(function (a, i) { a.classList.toggle("is-active", i === activeIndex); });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  /* --------------------------------------------- global enquiry modal ---- */
  function enquiryModal(projectId) {
    var p = D.byId(D.turnkeyProjects, projectId);
    var cta = p ? D.CTA_BY_STATUS[p.status] : null;
    var heading = p ? cta.label : "Enquire";
    var sub = p
      ? p.name + " · " + p.location
      : "Tell us about your project and we will respond within one working day.";

    if (p && p.status === "sold-out") {
      var similar = D.turnkeyProjects.filter(function (o) {
        return o.id !== p.id && o.status !== "sold-out" && o.propertyType === p.propertyType;
      });
      if (!similar.length) {
        similar = D.turnkeyProjects.filter(function (o) {
          return o.id !== p.id && o.status !== "sold-out";
        });
      }
      similar = similar.slice(0, 3);
      openModal(
        '<div class="modal__head"><div><h3>Explore similar projects</h3>' +
        "<p>" + CARDS.esc(p.name) + " is fully sold. These developments are closest in type and location.</p></div>" +
        '<button class="modal__close" type="button" data-modal-close aria-label="Close">' + icon("close") + "</button></div>" +
        '<div class="modal__body"><div class="stack">' +
        similar.map(function (s) {
          return '<a class="result-item" style="grid-template-columns:96px minmax(0,1fr)" href="turnkey-project-detail.html?id=' + s.id + '">' +
            '<div class="result-item__media">' + CARDS.img(s.cover, s.name) + "</div>" +
            '<div class="result-item__body">' + CARDS.statusBadge(s.status) +
            "<h3 style=\"font-size:.98rem\">" + CARDS.esc(s.name) + "</h3>" +
            '<p>' + CARDS.esc(s.location) + " · from " + CARDS.esc(s.priceLabel) + "</p></div></a>";
        }).join("") +
        "</div>" +
        '<a class="btn btn--primary btn--block mt-6" href="turnkey-projects.html">See all turn-key projects' +
        icon("arrow-right") + "</a></div>",
        "Similar projects"
      );
      return;
    }

    openModal(
      '<div class="modal__head"><div><h3>' + CARDS.esc(heading) + "</h3><p>" + CARDS.esc(sub) + "</p></div>" +
      '<button class="modal__close" type="button" data-modal-close aria-label="Close">' + icon("close") + "</button></div>" +
      '<div class="modal__body">' +
      '<form class="form" data-quick-enquiry novalidate>' +
      (p ? '<input type="hidden" name="project" value="' + CARDS.esc(p.name) + '">' : "") +
      '<div class="form-row">' +
      '<div class="field"><label for="qName">Full name <span class="req">*</span></label>' +
      '<input id="qName" name="name" type="text" required placeholder="Your name" autocomplete="name">' +
      '<span class="field__error">' + icon("alert") + "Please enter your name</span></div>" +
      '<div class="field"><label for="qPhone">Phone <span class="req">*</span></label>' +
      '<input id="qPhone" name="phone" type="tel" required placeholder="+91 90000 00000" autocomplete="tel">' +
      '<span class="field__error">' + icon("alert") + "Enter a valid 10-digit number</span></div>" +
      "</div>" +
      '<div class="field"><label for="qEmail">Email <span class="req">*</span></label>' +
      '<input id="qEmail" name="email" type="email" required placeholder="you@company.com" autocomplete="email">' +
      '<span class="field__error">' + icon("alert") + "Enter a valid email address</span></div>" +
      '<div class="field"><label for="qMsg">Message</label>' +
      '<textarea id="qMsg" name="message" rows="3" placeholder="Anything you would like us to know"></textarea></div>' +
      '<button class="btn btn--primary btn--block" type="submit">' + CARDS.esc(heading) + icon("arrow-right") + "</button>" +
      '<p class="small text-center" style="margin:0">Prototype only — nothing is submitted anywhere.</p>' +
      "</form>" +
      '<div class="form-success" data-success>' +
      '<span class="form-success__check">' + icon("check") + "</span>" +
      "<h3>Thank you — we have your enquiry</h3>" +
      "<p>A member of our team will call you within one working day. For anything urgent, reach us on +91 124 456 7890.</p>" +
      '<button class="btn btn--ghost btn--sm" type="button" data-modal-dismiss>Close</button></div>' +
      "</div>",
      heading
    );

    var form = qs("[data-quick-enquiry]");
    if (form && global.FORMS) global.FORMS.bind(form, function () {
      form.classList.add("hidden");
      qs("[data-success]", form.parentNode).classList.add("is-visible");
      toast("Enquiry received", "We will be in touch within one working day.");
    });
  }

  function initEnquiryTriggers() {
    document.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-enquire]");
      if (!btn) return;
      e.preventDefault();
      enquiryModal(btn.dataset.enquire);
    });
  }

  /* --------------------------------------------- newsletter (in footer) -- */
  function initNewsletter() {
    document.addEventListener("submit", function (e) {
      var form = e.target.closest("[data-newsletter]");
      if (!form) return;
      e.preventDefault();
      var input = form.querySelector("input");
      var valid = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(input.value.trim());
      if (!valid) {
        toast("Check your email", "That address does not look right.", "alert");
        input.focus();
        return;
      }
      toast("You are subscribed", "Our journal arrives once a month.");
      form.reset();
    });
  }

  /* -------------------------------------------------- smooth in-page ----- */
  function initAnchors() {
    document.addEventListener("click", function (e) {
      var a = e.target.closest('a[href^="#"]');
      if (!a) return;
      var id = a.getAttribute("href");
      if (id === "#" || id.length < 2) return;
      var target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      var top = target.getBoundingClientRect().top + window.scrollY - 100;
      window.scrollTo({ top: top, behavior: reduceMotion ? "auto" : "smooth" });
      history.replaceState(null, "", id);
    });
  }

  /* ------------------------------------------------------------- boot ---- */
  function boot() {
    guardImages();
    observeReveals();
    initCounters();
    initProgressBars();
    initAccordions();
    initTabs();
    initLightboxGroups();
    initToTop();
    initReadProgress();
    initToc();
    initEnquiryTriggers();
    initNewsletter();
    initAnchors();
  }

  global.UI = {
    qs: qs,
    qsa: qsa,
    param: param,
    debounce: debounce,
    reduceMotion: reduceMotion,
    guardImages: guardImages,
    observeReveals: observeReveals,
    initCounters: initCounters,
    initProgressBars: initProgressBars,
    initAccordions: initAccordions,
    initTabs: initTabs,
    initLightboxGroups: initLightboxGroups,
    openLightbox: openLightbox,
    toast: toast,
    openModal: openModal,
    closeModal: closeModal,
    enquiryModal: enquiryModal
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})(window);
