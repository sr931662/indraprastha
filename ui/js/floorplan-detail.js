/* ==========================================================================
   Floor plan detail — CAD viewer, licence selection, simulated purchase.

   Locked and unlocked are two different renders, not one render with things
   hidden. Re-rendering on unlock is what makes the protection meaningful.
   ========================================================================== */
(function () {
  "use strict";

  var D = window.DATA, C = window.CARDS, U = window.UI, F = window.FLOORPLAN, icon = window.icon;

  var root = document.querySelector("[data-plan-detail]");
  if (!root) return;

  var id = U.param("id") || D.floorPlans[0].id;
  var p = D.byId(D.floorPlans, id);

  if (!p) {
    root.innerHTML =
      '<section class="section" style="padding-top:calc(var(--nav-h) + 80px)"><div class="container">' +
      '<h1 class="sr-only">Not found</h1>' +
      C.emptyState("Plan not found", "That drawing set may have been retired or renamed.", null, null, 2) +
      '<div class="text-center mt-8"><a class="btn btn--primary" href="floor-plans.html">' +
      "Browse the marketplace" + icon("arrow-right") + "</a></div></div></section>";
    return;
  }

  document.title = p.name + " — " + p.code + " — Floor Plan Marketplace";
  var metaDesc = document.querySelector('meta[name="description"]');
  if (metaDesc) metaDesc.setAttribute("content", p.excerpt);

  /* ------------------------------------------------------------- state --- */
  var selectedTier = "commercial";
  var zoom = 1;
  var pan = { x: 0, y: 0 };

  /* Paid layers stay off until the plan is owned. */
  var LAYERS = [
    { id: "grid", name: "Reference grid", free: true, on: true, colour: "#9fb39c" },
    { id: "walls", name: "Walls & structure", free: true, on: true, colour: "#1f2a22" },
    { id: "openings", name: "Doors & windows", free: false, on: true, colour: "#6b7a70" },
    { id: "dimensions", name: "Dimensions", free: false, on: true, colour: "#9aa89d" },
    { id: "furniture", name: "Furniture layout", free: false, on: true, colour: "#7d8f80" },
    { id: "electrical", name: "Electrical points", free: false, on: false, colour: "#b0761f" },
    { id: "plumbing", name: "Plumbing runs", free: false, on: false, colour: "#3a6ea8" }
  ];

  function owned() { return D.isOwned(p.id); }
  function licence() { return D.ownedPlans()[p.id]; }

  function layerState() {
    var out = {};
    LAYERS.forEach(function (l) {
      out[l.id] = owned() ? l.on : (l.free && l.on);
    });
    return out;
  }

  /* ------------------------------------------------------------ drawing -- */
  function drawing() {
    return F.render(p, { locked: !owned(), layers: layerState() });
  }

  function paintStage() {
    var canvas = root.querySelector("[data-viewer-canvas]");
    if (!canvas) return;
    canvas.innerHTML = drawing();
    var stage = root.querySelector("[data-viewer-stage]");
    if (stage) stage.classList.toggle("is-locked", !owned());
  }

  function applyTransform(animate) {
    var canvas = root.querySelector("[data-viewer-canvas]");
    if (!canvas) return;
    canvas.classList.toggle("is-dragging", !animate);
    canvas.style.transform = "translate(" + pan.x + "px," + pan.y + "px) scale(" + zoom + ")";
    var label = root.querySelector("[data-zoom-label]");
    if (label) label.textContent = Math.round(zoom * 100) + "%";
  }

  var MAX_ZOOM_LOCKED = 1.3;

  function setZoom(next) {
    var cap = owned() ? 4 : MAX_ZOOM_LOCKED;
    var clamped = Math.max(0.5, Math.min(cap, next));
    if (!owned() && next > cap) {
      U.toast("Zoom is limited on previews", "Licence the plan to inspect it at full scale.", "security");
    }
    zoom = clamped;
    applyTransform(true);
  }

  function resetView() {
    zoom = 1;
    pan = { x: 0, y: 0 };
    applyTransform(true);
  }

  /* -------------------------------------------------------------- price -- */
  function tier(tid) {
    return D.LICENSE_TIERS.filter(function (t) { return t.id === tid; })[0];
  }

  function priceFor(tid) { return D.planPrice(p, tid); }

  /* ------------------------------------------------------------ markup --- */
  function viewerMarkup() {
    var isOwned = owned();

    var layersMarkup = LAYERS.map(function (l) {
      var locked = !l.free && !isOwned;
      var on = locked ? false : l.on;
      return '<button class="layer-toggle' + (on ? " is-on" : "") + '" type="button" ' +
        'data-layer="' + l.id + '"' + (locked ? " disabled" : "") +
        ' style="color:' + l.colour + '" aria-pressed="' + on + '">' +
        '<span class="layer-toggle__swatch"></span>' +
        "<span>" + l.name + "</span>" +
        (locked ? '<span class="layer-toggle__lock">' + icon("security") + "</span>" : "") +
        "</button>";
    }).join("");

    return (
      '<h2 class="sr-only">Drawing viewer</h2>' +
      '<div class="viewer">' +
      '<div class="viewer__main">' +

      '<div class="viewer__bar">' +
      '<span class="viewer__file">' + icon("layers") + C.esc(p.code) +
      '<span class="ext">DWG</span></span>' +
      '<button class="viewer__tool" type="button" data-zoom-out aria-label="Zoom out">' + icon("minus") + "</button>" +
      '<span class="viewer__zoom" data-zoom-label aria-live="polite">100%</span>' +
      '<button class="viewer__tool" type="button" data-zoom-in aria-label="Zoom in">' + icon("plus") + "</button>" +
      '<button class="viewer__tool" type="button" data-reset-view aria-label="Reset view">' + icon("target") + "</button>" +
      '<button class="viewer__tool" type="button" data-print aria-label="Print drawing"' +
      (isOwned ? "" : " disabled") + ">" + icon("download") + "</button>" +
      "</div>" +

      '<div class="viewer__stage fp-sheet' + (isOwned ? "" : " fp-protected") + '" data-viewer-stage>' +
      '<div class="viewer__canvas" data-viewer-canvas></div>' +
      (isOwned ? "" :
        '<div class="fp-watermark" data-mark="' + C.esc(p.code) + " PREVIEW ONLY  " + '"></div>' +
        '<div class="lock-strip">' +
        '<span class="lock-strip__icon">' + icon("security") + "</span>" +
        '<span class="lock-strip__text"><strong>Preview — ' +
        (p.rooms.length - 1) + " of " + p.rooms.length + " rooms withheld</strong>" +
        "<span>Dimensions, door and window detail, furniture and MEP layers unlock with a licence.</span></span>" +
        '<button class="btn btn--primary" type="button" data-open-buy>Unlock full plan' +
        icon("arrow-right") + "</button>" +
        "</div>") +
      "</div></div>" +

      '<div class="viewer__side">' +
      "<div><h3>Layers</h3>" +
      '<div class="layer-list">' + layersMarkup + "</div></div>" +
      '<div class="viewer__legend">' +
      "<div><span>Scale</span><span class=\"v\">1 : 100</span></div>" +
      "<div><span>Units</span><span class=\"v\">Feet &amp; inches</span></div>" +
      "<div><span>Level</span><span class=\"v\">01 of " + p.floors + "</span></div>" +
      "<div><span>Rooms</span><span class=\"v\">" + p.rooms.length + "</span></div>" +
      "<div><span>Drawn by</span><span class=\"v\">" + C.esc(p.author) + "</span></div>" +
      "</div></div>" +
      "</div>"
    );
  }

  function buyPanelMarkup() {
    var isOwned = owned();

    if (isOwned) {
      var lic = licence();
      var t = tier(lic.tier);
      return (
        '<div class="buy-panel" data-buy-panel>' +
        '<div class="cert">' +
        '<div class="cert__head">' + icon("shield-check") + "Licence active</div>" +
        '<div class="cert__rows">' +
        '<div><span class="k">Plan</span><span class="v">' + C.esc(p.code) + "</span></div>" +
        '<div><span class="k">Licence</span><span class="v">' + C.esc(t.name) + "</span></div>" +
        '<div><span class="k">Licensee</span><span class="v">' + C.esc(lic.buyer) + "</span></div>" +
        '<div><span class="k">Licence ID</span><span class="v mono">' + C.esc(lic.licenseId) + "</span></div>" +
        '<div><span class="k">Issued</span><span class="v">' +
        new Date(lic.purchasedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) +
        "</span></div>" +
        "</div></div>" +

        '<h3 class="mt-8" style="font-size:.72rem;letter-spacing:.14em;text-transform:uppercase;color:var(--text-faint)">Your files</h3>' +
        '<div class="download-list mt-4">' +
        p.formats.map(function (f) {
          var sizes = { DWG: "4.2 MB", DXF: "6.8 MB", PDF: "1.9 MB", RVT: "18.4 MB" };
          var names = {
            DWG: "Editable CAD drawing set",
            DXF: "Universal CAD exchange",
            PDF: "Printable sheets at 1:100",
            RVT: "Revit model with families"
          };
          return '<button class="download-item" type="button" data-download="' + f + '">' +
            '<span class="download-item__ext">' + f + "</span>" +
            '<span class="download-item__meta"><strong>' + p.code + "." + f.toLowerCase() + "</strong>" +
            "<span>" + names[f] + " · " + sizes[f] + "</span></span>" +
            icon("download") + "</button>";
        }).join("") +
        "</div>" +

        '<div class="buy-panel__trust mt-8">' +
        "<div>" + icon("check-circle") + "All layers unlocked in the viewer</div>" +
        "<div>" + icon("check-circle") + "Free revisions for 12 months</div>" +
        "<div>" + icon("check-circle") + "Adaptation to your plot available</div>" +
        "</div>" +
        '<a class="btn btn--ghost btn--block mt-6" href="contact.html?enquiry=Architecture&project=' +
        encodeURIComponent(p.name) + '">Request an adaptation</a>' +
        '<button class="btn btn--ghost btn--sm btn--block mt-4" type="button" data-revoke>' +
        "Reset demo licence</button>" +
        "</div>"
      );
    }

    var t2 = tier(selectedTier);
    var price = priceFor(selectedTier);
    var mrp = Math.round(p.mrp * t2.mult);

    return (
      '<div class="buy-panel" data-buy-panel>' +
      '<span class="eyebrow no-rule">Licence this plan</span>' +
      '<div class="buy-panel__price">' +
      '<span class="amount">' + D.formatINR(price) + "</span>" +
      '<span class="mrp">' + D.formatINR(mrp) + "</span>" +
      "</div>" +
      '<span class="buy-panel__save">Save ' + Math.round((1 - price / mrp) * 100) + "%</span>" +
      '<p class="small mt-4" style="margin-bottom:18px">One-time payment. The licence never expires.</p>' +

      '<div class="license-tiers" data-tiers>' +
      D.LICENSE_TIERS.map(function (t3) {
        var on = t3.id === selectedTier;
        return '<button class="license-tier' + (on ? " is-selected" : "") + '" type="button" ' +
          'data-tier="' + t3.id + '" aria-pressed="' + on + '">' +
          (t3.popular ? '<span class="license-tier__popular">Most chosen</span>' : "") +
          '<span class="license-tier__head">' +
          '<span class="license-tier__name">' + t3.name + "</span>" +
          '<span class="license-tier__price">' + D.formatINR(priceFor(t3.id)) + "</span></span>" +
          '<p class="license-tier__blurb">' + t3.blurb + "</p></button>";
      }).join("") +
      "</div>" +

      '<button class="btn btn--primary btn--lg btn--block mt-6" type="button" data-open-buy>' +
      "Unlock full plan" + icon("arrow-right") + "</button>" +

      '<div class="buy-panel__trust">' +
      "<div>" + icon("check-circle") + "Instant download after payment</div>" +
      "<div>" + icon("check-circle") + p.formats.join(", ") + " included</div>" +
      "<div>" + icon("check-circle") + "Free revisions for 12 months</div>" +
      "<div>" + icon("shield-check") + "Watermark removed on your copy</div>" +
      "</div>" +

      '<ul class="license-detail mt-6">' +
      t2.includes.map(function (x) {
        return '<li class="yes">' + icon("check") + "<span>" + C.esc(x) + "</span></li>";
      }).join("") +
      t2.excludes.map(function (x) {
        return '<li class="no">' + icon("close") + "<span>" + C.esc(x) + "</span></li>";
      }).join("") +
      "</ul></div>"
    );
  }

  function specMarkup() {
    var items = [
      ["Total surface area", p.builtUpArea.toLocaleString("en-IN") + " sq.ft."],
      ["Carpet area", p.carpetArea.toLocaleString("en-IN") + " sq.ft."],
      ["Overall dimensions", p.dim.w + " × " + p.dim.d + " ft"],
      ["Infrastructure type", p.infrastructure],
      ["Category", p.category],
      ["Design style", p.style],
      ["Levels", p.floors + (p.floors > 1 ? " storeys" : " storey")],
      ["Configuration", p.bedrooms ? p.bedrooms + " bed · " + p.bathrooms + " bath" : p.bathrooms + " washrooms"],
      ["Recommended facing", p.facing],
      ["Flooring", p.flooring.join(", ")],
      ["Formats included", p.formats.join(", ")],
      ["Published", D.formatDate(p.released)]
    ];
    return '<dl class="spec-grid">' + items.map(function (it) {
      return "<div><dt>" + it[0] + "</dt><dd>" + C.esc(it[1]) + "</dd></div>";
    }).join("") + "</dl>";
  }

  function relatedMarkup() {
    var rel = D.floorPlans.filter(function (o) {
      return o.id !== p.id && (o.category === p.category || o.infrastructure === p.infrastructure);
    });
    if (rel.length < 3) {
      rel = rel.concat(D.floorPlans.filter(function (o) {
        return o.id !== p.id && rel.indexOf(o) === -1;
      }));
    }
    rel = rel.slice(0, 3);
    return (
      '<section class="section"><div class="container">' +
      '<div class="section-head section-head--split reveal"><div class="section-head__copy">' +
      '<span class="eyebrow">Similar plans</span><h2>You may also license</h2></div>' +
      '<a class="btn btn--ghost" href="floor-plans.html">All plans' + icon("arrow-right") + "</a></div>" +
      '<div class="plan-grid">' + rel.map(function (r, i) { return C.planCard(r, i * 60); }).join("") +
      "</div></div></section>"
    );
  }

  /* ------------------------------------------------------------- shell --- */
  function shell() {
    return (
      '<section class="section" style="padding-top:calc(var(--nav-h) + 34px);padding-bottom:0">' +
      '<div class="container container--wide">' +
      '<nav class="breadcrumbs" aria-label="Breadcrumb"><a href="index.html">Home</a>' +
      icon("chevron-right") + '<a href="floor-plans.html">Floor Plan Marketplace</a>' +
      icon("chevron-right") + '<span aria-current="page">' + C.esc(p.name) + "</span></nav>" +

      '<div class="flex-between flex-wrap gap-6 mb-8">' +
      "<div style=\"max-width:720px\">" +
      '<div class="chip-row mb-4">' +
      '<span class="tag">' + C.esc(p.category) + "</span>" +
      '<span class="tag tag--plain">' + C.esc(p.infrastructure) + "</span>" +
      '<span class="tag tag--plain">' + C.esc(p.code) + "</span>" +
      '<span class="plan-rating">' + icon("star") + p.rating.toFixed(1) +
      " <span>(" + p.reviews + " reviews · " + p.sales + " sold)</span></span>" +
      "</div>" +
      '<h1 style="font-size:clamp(1.9rem,3.6vw,2.9rem);margin-bottom:12px">' + C.esc(p.name) + "</h1>" +
      '<p class="lead" style="margin:0">' + C.esc(p.excerpt) + "</p>" +
      "</div></div>" +
      "</div></section>" +

      '<section class="section" style="padding-top:26px">' +
      '<div class="container container--wide">' +
      '<div class="detail-layout" style="grid-template-columns:minmax(0,1fr) 340px">' +
      '<div style="min-width:0">' +
      '<div data-viewer-mount></div>' +

      '<h2 class="mt-12" style="font-size:clamp(1.4rem,2.2vw,1.85rem)">About this plan</h2>' +
      '<p class="detail-body" style="max-width:70ch">' + C.esc(p.description) + "</p>" +

      '<h2 class="mt-10" style="font-size:clamp(1.4rem,2.2vw,1.85rem)">Specifications</h2>' +
      '<div class="mt-6">' + specMarkup() + "</div>" +

      '<h2 class="mt-10" style="font-size:clamp(1.4rem,2.2vw,1.85rem)">What you receive</h2>' +
      '<ul class="detail-body" style="max-width:70ch">' +
      ["Fully dimensioned floor plans for every level at 1:100",
        "Wall, door and window schedules with opening sizes",
        "Furniture layout and flooring specification per room",
        "Electrical points and plumbing run drawings",
        "Editable CAD source so your engineer can adapt it",
        "Compliance notes: " + p.compliance.join(", ")]
        .map(function (x) { return "<li>" + C.esc(x) + "</li>"; }).join("") +
      "</ul>" +

      '<h2 class="mt-10" style="font-size:clamp(1.4rem,2.2vw,1.85rem)">Licence &amp; usage</h2>' +
      '<div class="table-wrap mt-6"><table class="data-table"><thead><tr>' +
      "<th>Permission</th>" +
      D.LICENSE_TIERS.map(function (t) { return "<th>" + t.name + "</th>"; }).join("") +
      "</tr></thead><tbody>" +
      [["Build on one plot", [1, 1, 1]],
       ["Use in a client project", [0, 1, 1]],
       ["Unlimited builds", [0, 0, 1]],
       ["Modify and rebrand", [0, 0, 1]],
       ["Editable source files", [0, 1, 1]],
       ["Resell the plan set itself", [0, 0, 0]]]
        .map(function (row) {
          return "<tr><td><strong>" + row[0] + "</strong></td>" +
            row[1].map(function (v) {
              return "<td>" + (v
                ? '<span style="color:var(--green)">' + icon("check") + "</span>"
                : '<span style="color:var(--text-faint)">' + icon("close") + "</span>") + "</td>";
            }).join("") + "</tr>";
        }).join("") +
      "</tbody></table></div>" +

      '<h2 class="mt-10" style="font-size:clamp(1.4rem,2.2vw,1.85rem)">Questions</h2>' +
      '<div class="accordion mt-6">' +
      [{ q: "Why can I only see part of the plan?",
         a: "The preview is a genuinely reduced drawing — room names, dimensions, door and window detail and the furniture, electrical and plumbing layers are never sent to your browser until a licence is issued. One sample room is drawn in full so you can judge the quality of the drafting before paying." },
       { q: "Can this plan be built as-is?",
         a: "It has been built at least once. That said, every plot has its own setbacks, orientation and local bylaws, so a licensed engineer should review the set against your site before submission. We offer that as a fixed-fee adaptation." },
       { q: "What happens after payment?",
         a: "The viewer unlocks every layer immediately and all included formats become downloadable. Your copy carries your licence ID in the title block rather than a preview watermark." },
       { q: "Can I get a refund?",
         a: "Because the files are delivered instantly, licences are non-refundable once downloaded. If a set has an error we will correct it or refund in full — that has happened twice in four years." },
       { q: "Do I own the copyright?",
         a: "No. You hold a licence to build from the drawings under the terms of the tier you chose. Copyright stays with the author. Even the Extended licence does not permit reselling the plan set itself." }]
        .map(function (f, i) {
          return '<div class="accordion__item' + (i === 0 ? " is-open" : "") + '">' +
            '<button class="accordion__trigger" type="button" aria-expanded="' + (i === 0) + '">' +
            C.esc(f.q) + '<span class="accordion__icon"></span></button>' +
            '<div class="accordion__panel"' + (i === 0 ? ' style="max-height:400px"' : "") + '>' +
            '<div class="accordion__panel-inner">' + C.esc(f.a) + "</div></div></div>";
        }).join("") +
      "</div>" +
      "</div>" +

      '<aside data-buy-mount></aside>' +
      "</div></div></section>" +

      relatedMarkup()
    );
  }

  /* ------------------------------------------------------------ mounts --- */
  function mountViewer() {
    root.querySelector("[data-viewer-mount]").innerHTML = viewerMarkup();
    paintStage();
    resetView();
    bindViewer();
  }

  function mountBuy() {
    root.querySelector("[data-buy-mount]").innerHTML = buyPanelMarkup();
  }

  function refresh() {
    mountViewer();
    mountBuy();
  }

  /* ------------------------------------------------------------- binds --- */
  function bindViewer() {
    var stage = root.querySelector("[data-viewer-stage]");

    root.querySelectorAll("[data-zoom-in]").forEach(function (b) {
      b.addEventListener("click", function () { setZoom(zoom + 0.25); });
    });
    root.querySelectorAll("[data-zoom-out]").forEach(function (b) {
      b.addEventListener("click", function () { setZoom(zoom - 0.25); });
    });
    root.querySelectorAll("[data-reset-view]").forEach(function (b) {
      b.addEventListener("click", resetView);
    });
    root.querySelectorAll("[data-print]").forEach(function (b) {
      b.addEventListener("click", function () {
        if (!owned()) return;
        U.toast("Preparing sheets", "Your 1:100 sheet set is being generated.", "download");
      });
    });

    /* Layer toggles */
    root.querySelectorAll("[data-layer]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var l = LAYERS.filter(function (x) { return x.id === btn.dataset.layer; })[0];
        if (!l || (!l.free && !owned())) return;
        l.on = !l.on;
        btn.classList.toggle("is-on", l.on);
        btn.setAttribute("aria-pressed", String(l.on));
        paintStage();
      });
    });

    /* Drag to pan */
    if (stage) {
      var dragging = false, start = null;

      stage.addEventListener("pointerdown", function (e) {
        if (e.button !== 0) return;
        dragging = true;
        start = { x: e.clientX - pan.x, y: e.clientY - pan.y };
        stage.classList.add("is-panning");
        stage.setPointerCapture(e.pointerId);
      });

      stage.addEventListener("pointermove", function (e) {
        if (!dragging) return;
        pan.x = e.clientX - start.x;
        pan.y = e.clientY - start.y;
        applyTransform(false);
      });

      var end = function (e) {
        if (!dragging) return;
        dragging = false;
        stage.classList.remove("is-panning");
        try { stage.releasePointerCapture(e.pointerId); } catch (err) { /* already released */ }
      };
      stage.addEventListener("pointerup", end);
      stage.addEventListener("pointercancel", end);

      /* Discourage casual lifting of the preview drawing. */
      stage.addEventListener("contextmenu", function (e) {
        if (owned()) return;
        e.preventDefault();
        U.toast("Preview is protected", "Licence the plan to download the drawing set.", "security");
      });
      stage.addEventListener("dragstart", function (e) { e.preventDefault(); });
    }

    root.querySelectorAll("[data-open-buy]").forEach(function (b) {
      b.addEventListener("click", openCheckout);
    });
  }

  function bindPanel() {
    root.addEventListener("click", function (e) {
      var t = e.target.closest("[data-tier]");
      if (t) {
        selectedTier = t.dataset.tier;
        mountBuy();
        return;
      }
      if (e.target.closest("[data-open-buy]")) {
        openCheckout();
        return;
      }
      var dl = e.target.closest("[data-download]");
      if (dl) {
        U.toast("Download started", p.code + "." + dl.dataset.download.toLowerCase() + " — licensed copy.", "download");
        return;
      }
      if (e.target.closest("[data-revoke]")) {
        D.revokeAllPlans();
        U.toast("Demo licences cleared", "Every plan is locked again.", "info");
        refresh();
      }
    });
  }

  /* ---------------------------------------------------------- checkout --- */
  function openCheckout() {
    var t = tier(selectedTier);
    var price = priceFor(selectedTier);

    U.openModal(
      '<div class="modal__head"><div><h3>Unlock ' + C.esc(p.name) + "</h3>" +
      "<p>" + C.esc(p.code) + " · " + C.esc(t.name) + " licence</p></div>" +
      '<button class="modal__close" type="button" data-modal-close aria-label="Close">' + icon("close") + "</button></div>" +
      '<div class="modal__body">' +

      '<div class="aside-list" style="margin-bottom:22px">' +
      '<ul class="aside-list">' +
      '<li><span class="k">Plan set</span><span class="v">' + C.esc(p.name) + "</span></li>" +
      '<li><span class="k">Licence</span><span class="v">' + C.esc(t.name) + "</span></li>" +
      '<li><span class="k">Formats</span><span class="v">' + p.formats.join(", ") + "</span></li>" +
      '<li><span class="k">Total</span><span class="v" style="font-size:1.05rem;color:var(--green-dark)">' +
      D.formatINR(price) + "</span></li>" +
      "</ul></div>" +

      '<form class="form" data-checkout novalidate>' +
      '<div class="field"><label for="buyName">Licensee name <span class="req">*</span></label>' +
      '<input id="buyName" name="name" type="text" required placeholder="Name to print on the licence" autocomplete="name">' +
      '<span class="field__error">' + icon("alert") + "Enter the name for the licence</span></div>" +
      '<div class="field"><label for="buyEmail">Email <span class="req">*</span></label>' +
      '<input id="buyEmail" name="email" type="email" required placeholder="Where we send the files" autocomplete="email">' +
      '<span class="field__error">' + icon("alert") + "Enter a valid email address</span></div>" +
      '<label class="filter-check" style="padding:6px 0">' +
      '<input type="checkbox" id="buyTerms" required>' +
      '<span class="filter-check__box">' + icon("check") + "</span>" +
      '<span style="font-size:.84rem">I accept the ' + C.esc(t.name) +
      " licence terms and understand the files are non-refundable once downloaded.</span></label>" +
      '<span class="field__error" data-terms-error>' + icon("alert") + "Please accept the licence terms</span>" +
      '<button class="btn btn--primary btn--lg btn--block" type="submit">Pay ' + D.formatINR(price) +
      icon("arrow-right") + "</button>" +
      '<p class="small text-center" style="margin:0">Demonstration prototype — no payment is taken and no data leaves your browser.</p>' +
      "</form></div>",
      "Unlock " + p.name
    );

    var form = document.querySelector("[data-checkout]");
    if (!form) return;

    var termsError = form.querySelector("[data-terms-error]");
    if (termsError) termsError.style.display = "none";

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var terms = form.querySelector("#buyTerms");
      var ok = window.FORMS ? window.FORMS.validate(form) : true;
      if (!terms.checked) {
        if (termsError) termsError.style.display = "flex";
        ok = false;
      } else if (termsError) {
        termsError.style.display = "none";
      }
      if (!ok) return;

      var btn = form.querySelector('button[type="submit"]');
      btn.classList.add("is-loading");

      setTimeout(function () {
        D.grantPlan(p.id, selectedTier, form.querySelector("#buyName").value.trim());
        U.closeModal();
        refresh();
        U.toast("Licence issued", "All layers unlocked. Your files are ready to download.", "check-circle");
        var mount = root.querySelector("[data-viewer-mount]");
        if (mount) {
          window.scrollTo({
            top: mount.getBoundingClientRect().top + window.scrollY - 120,
            behavior: U.reduceMotion ? "auto" : "smooth"
          });
        }
      }, 1100);
    });
  }

  /* -------------------------------------------------------------- boot --- */
  root.innerHTML = shell();
  mountViewer();
  mountBuy();
  bindPanel();

  U.observeReveals(root);
  U.initAccordions(root);
  U.guardImages(root);
})();
