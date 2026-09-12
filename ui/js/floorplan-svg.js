/* ==========================================================================
   Floor plan renderer — draws CAD-style linework as inline SVG from room data.

   IMPORTANT — how content protection works here:
   When `locked` is true this function does not render dimensions, room labels,
   room areas, door swings, window detail or any of the furniture / electrical /
   plumbing layers. That data never enters the DOM, so it cannot be recovered by
   removing a CSS blur or deleting an overlay element. A locked plan is a
   genuinely different, degraded drawing — plus one crisp sample room.

   In production the watermarked raster must be composited server-side and the
   source DWG served from a signed, expiring URL after payment clears.
   ========================================================================== */
(function (global) {
  "use strict";

  var WALL_OUT = 0.75;   /* exterior wall thickness, feet */
  var WALL_IN = 0.35;    /* partition half-thickness, feet */

  /* ------------------------------------------------------------ helpers -- */
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function n(v) { return Math.round(v * 100) / 100; }

  /* Deterministic PRNG so a given plan always draws identically. */
  function seeded(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return function () {
      h += 0x6d2b79f5;
      var t = h;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ------------------------------------------------------------- layout -- */
  /* Recursive slice: split the rectangle along its longer axis, proportional
     to the cumulative area of each group. Produces plausible orthogonal plans. */
  function slice(items, rect) {
    if (!items.length) return;
    if (items.length === 1) {
      items[0].rect = rect;
      return;
    }

    var total = 0, i;
    for (i = 0; i < items.length; i++) total += items[i].a;

    var acc = 0, cut = 0;
    for (i = 0; i < items.length - 1; i++) {
      acc += items[i].a;
      cut = i;
      if (acc >= total / 2) break;
    }

    var head = items.slice(0, cut + 1);
    var tail = items.slice(cut + 1);
    var headArea = 0;
    for (i = 0; i < head.length; i++) headArea += head[i].a;
    var ratio = headArea / total;

    if (rect.w >= rect.d) {
      var wA = rect.w * ratio;
      slice(head, { x: rect.x, y: rect.y, w: wA, d: rect.d });
      slice(tail, { x: rect.x + wA, y: rect.y, w: rect.w - wA, d: rect.d });
    } else {
      var dA = rect.d * ratio;
      slice(head, { x: rect.x, y: rect.y, w: rect.w, d: dA });
      slice(tail, { x: rect.x, y: rect.y + dA, w: rect.w, d: rect.d - dA });
    }
  }

  function layout(plan) {
    var W = plan.dim.w, D = plan.dim.d;
    var rooms = plan.rooms.map(function (r, i) {
      return { n: r.n, a: r.a, t: r.t || "generic", i: i };
    });
    slice(rooms, { x: 0, y: 0, w: W, d: D });
    return rooms;
  }

  /* --------------------------------------------------------- primitives -- */
  function edgeInsets(r, W, D) {
    /* Thicker wall where a room meets the building envelope. */
    var e = 0.35;
    return {
      l: r.rect.x <= e ? WALL_OUT : WALL_IN,
      t: r.rect.y <= e ? WALL_OUT : WALL_IN,
      r: r.rect.x + r.rect.w >= W - e ? WALL_OUT : WALL_IN,
      b: r.rect.y + r.rect.d >= D - e ? WALL_OUT : WALL_IN
    };
  }

  function inner(r, W, D) {
    var ins = edgeInsets(r, W, D);
    return {
      x: r.rect.x + ins.l,
      y: r.rect.y + ins.t,
      w: Math.max(0.5, r.rect.w - ins.l - ins.r),
      d: Math.max(0.5, r.rect.d - ins.t - ins.b),
      ins: ins
    };
  }

  /* Door: cut the wall and draw a leaf + swing arc. */
  function door(box, side, at, width) {
    var x, y, path = "", leaf = "";
    var w = width || 3;
    if (side === "l" || side === "r") {
      x = side === "l" ? box.x : box.x + box.w;
      y = box.y + box.d * at - w / 2;
      path += '<rect x="' + n(x - WALL_OUT) + '" y="' + n(y) + '" width="' + n(WALL_OUT * 2) +
        '" height="' + n(w) + '" fill="#fff"/>';
      var dir = side === "l" ? 1 : -1;
      leaf = '<path d="M' + n(x) + ' ' + n(y) + ' L' + n(x + dir * w) + ' ' + n(y) +
        ' A' + n(w) + ' ' + n(w) + ' 0 0 ' + (side === "l" ? 1 : 0) + ' ' + n(x) + ' ' + n(y + w) + '"/>';
    } else {
      y = side === "t" ? box.y : box.y + box.d;
      x = box.x + box.w * at - w / 2;
      path += '<rect x="' + n(x) + '" y="' + n(y - WALL_OUT) + '" width="' + n(w) +
        '" height="' + n(WALL_OUT * 2) + '" fill="#fff"/>';
      var dy = side === "t" ? 1 : -1;
      leaf = '<path d="M' + n(x) + ' ' + n(y) + ' L' + n(x) + ' ' + n(y + dy * w) +
        ' A' + n(w) + ' ' + n(w) + ' 0 0 ' + (side === "t" ? 0 : 1) + ' ' + n(x + w) + ' ' + n(y) + '"/>';
    }
    return path + '<g class="fp-door">' + leaf + "</g>";
  }

  /* Window: three parallel lines set into the exterior wall. */
  function windowMark(box, side, at, len) {
    var L = len || 5, out = [];
    if (side === "t" || side === "b") {
      var y = side === "t" ? box.y : box.y + box.d;
      var x0 = box.x + box.w * at - L / 2;
      out.push('<rect x="' + n(x0) + '" y="' + n(y - WALL_OUT) + '" width="' + n(L) +
        '" height="' + n(WALL_OUT * 2) + '" fill="#fff"/>');
      [-WALL_OUT * 0.55, 0, WALL_OUT * 0.55].forEach(function (o) {
        out.push('<line x1="' + n(x0) + '" y1="' + n(y + o) + '" x2="' + n(x0 + L) +
          '" y2="' + n(y + o) + '"/>');
      });
    } else {
      var x = side === "l" ? box.x : box.x + box.w;
      var y0 = box.y + box.d * at - L / 2;
      out.push('<rect x="' + n(x - WALL_OUT) + '" y="' + n(y0) + '" width="' + n(WALL_OUT * 2) +
        '" height="' + n(L) + '" fill="#fff"/>');
      [-WALL_OUT * 0.55, 0, WALL_OUT * 0.55].forEach(function (o) {
        out.push('<line x1="' + n(x + o) + '" y1="' + n(y0) + '" x2="' + n(x + o) +
          '" y2="' + n(y0 + L) + '"/>');
      });
    }
    return out.join("");
  }

  /* ---------------------------------------------------------- furniture -- */
  function furniture(type, b) {
    var cx = b.x + b.w / 2, cy = b.y + b.d / 2;
    var g = [];
    var R = function (x, y, w, h, rx) {
      return '<rect x="' + n(x) + '" y="' + n(y) + '" width="' + n(w) + '" height="' + n(h) +
        '" rx="' + (rx || 0.3) + '"/>';
    };
    var C = function (x, y, r) {
      return '<circle cx="' + n(x) + '" cy="' + n(y) + '" r="' + n(r) + '"/>';
    };

    switch (type) {
      case "bed":
        g.push(R(cx - 3.2, b.y + 1, 6.4, 7.2, 0.4));
        g.push(R(cx - 3.2, b.y + 1, 6.4, 1.8, 0.3));
        g.push(R(cx - 4.6, b.y + 1.2, 1.2, 1.6, 0.2));
        g.push(R(cx + 3.4, b.y + 1.2, 1.2, 1.6, 0.2));
        g.push(R(b.x + b.w - 2.2, b.y + b.d - 5, 1.6, 4, 0.2));
        break;
      case "living":
        g.push(R(cx - 4, b.y + b.d - 4.4, 8, 2.6, 0.5));
        g.push(R(cx - 2.2, cy - 0.9, 4.4, 2.2, 0.4));
        g.push(R(b.x + 1, cy - 1.6, 2.2, 3.4, 0.4));
        g.push(R(cx - 3.4, b.y + 0.9, 6.8, 0.9, 0.2));
        break;
      case "dining":
        g.push(R(cx - 3, cy - 1.9, 6, 3.8, 0.5));
        [-2, 0, 2].forEach(function (o) {
          g.push(C(cx + o, cy - 2.9, 0.7));
          g.push(C(cx + o, cy + 2.9, 0.7));
        });
        break;
      case "kitchen":
        g.push(R(b.x + 0.4, b.y + 0.4, b.w - 0.8, 2, 0.2));
        g.push(R(b.x + 0.4, b.y + 0.4, 2, b.d - 0.8, 0.2));
        g.push(C(b.x + 1.4, b.y + 4.4, 0.75));
        g.push(C(b.x + 4.4, b.y + 1.4, 0.7));
        break;
      case "bath":
        g.push(R(b.x + 0.5, b.y + 0.5, 2.4, 5, 0.4));
        g.push(C(b.x + b.w - 1.6, b.y + 1.4, 0.85));
        g.push(R(b.x + b.w - 2.6, b.y + b.d - 2.4, 2, 1.5, 0.5));
        break;
      case "office":
        g.push(R(cx - 3.4, cy - 1.4, 6.8, 2.8, 0.3));
        g.push(C(cx, cy + 2.6, 0.8));
        g.push(R(b.x + 0.5, b.y + 0.5, 1.4, b.d - 1, 0.2));
        break;
      case "meeting":
        g.push(R(cx - 4, cy - 2, 8, 4, 1.6));
        [-2.4, 0, 2.4].forEach(function (o) {
          g.push(C(cx + o, cy - 3, 0.75));
          g.push(C(cx + o, cy + 3, 0.75));
        });
        break;
      case "retail":
        g.push(R(b.x + 0.6, b.y + 0.6, 1.6, b.d - 1.2, 0.2));
        g.push(R(b.x + b.w - 2.2, b.y + 0.6, 1.6, b.d - 1.2, 0.2));
        g.push(R(cx - 2.5, b.y + b.d - 3, 5, 1.8, 0.3));
        break;
      case "storage":
      case "utility":
        g.push(R(b.x + 0.5, b.y + 0.5, b.w - 1, 1.6, 0.2));
        g.push(R(b.x + 0.5, b.y + b.d - 2.1, b.w - 1, 1.6, 0.2));
        break;
      default:
        return "";
    }
    return '<g class="fp-furn">' + g.join("") + "</g>";
  }

  /* ----------------------------------------------------------- services -- */
  function electrical(b) {
    var cx = b.x + b.w / 2, cy = b.y + b.d / 2;
    return '<g class="fp-elec">' +
      '<circle cx="' + n(cx) + '" cy="' + n(cy) + '" r="0.75"/>' +
      '<line x1="' + n(cx - 1.1) + '" y1="' + n(cy) + '" x2="' + n(cx + 1.1) + '" y2="' + n(cy) + '"/>' +
      '<line x1="' + n(cx) + '" y1="' + n(cy - 1.1) + '" x2="' + n(cx) + '" y2="' + n(cy + 1.1) + '"/>' +
      '<rect x="' + n(b.x + 0.7) + '" y="' + n(b.y + 0.7) + '" width="1.3" height="0.7" rx="0.2"/>' +
      "</g>";
  }

  function plumbing(b) {
    return '<g class="fp-plumb">' +
      '<path d="M' + n(b.x + 0.6) + ' ' + n(b.y + b.d - 0.6) + ' L' + n(b.x + b.w - 0.6) + ' ' +
      n(b.y + b.d - 0.6) + '"/>' +
      '<circle cx="' + n(b.x + 1.2) + '" cy="' + n(b.y + b.d - 0.6) + '" r="0.45"/>' +
      "</g>";
  }

  /* --------------------------------------------------------- dimensions -- */
  function dimLine(x1, y1, x2, y2, text, flip) {
    var mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
    var vertical = Math.abs(x2 - x1) < 0.01;
    var tick = 1.1;
    var out = '<line x1="' + n(x1) + '" y1="' + n(y1) + '" x2="' + n(x2) + '" y2="' + n(y2) + '"/>';
    if (vertical) {
      out += '<line x1="' + n(x1 - tick) + '" y1="' + n(y1) + '" x2="' + n(x1 + tick) + '" y2="' + n(y1) + '"/>' +
        '<line x1="' + n(x2 - tick) + '" y1="' + n(y2) + '" x2="' + n(x2 + tick) + '" y2="' + n(y2) + '"/>' +
        '<text x="' + n(mx + (flip ? 2.2 : -2.2)) + '" y="' + n(my) +
        '" text-anchor="middle" transform="rotate(-90 ' + n(mx + (flip ? 2.2 : -2.2)) + ' ' + n(my) + ')">' +
        esc(text) + "</text>";
    } else {
      out += '<line x1="' + n(x1) + '" y1="' + n(y1 - tick) + '" x2="' + n(x1) + '" y2="' + n(y1 + tick) + '"/>' +
        '<line x1="' + n(x2) + '" y1="' + n(y2 - tick) + '" x2="' + n(x2) + '" y2="' + n(y2 + tick) + '"/>' +
        '<text x="' + n(mx) + '" y="' + n(my + (flip ? 3 : -1.6)) + '" text-anchor="middle">' +
        esc(text) + "</text>";
    }
    return out;
  }

  function ft(v) {
    var whole = Math.floor(v);
    var inches = Math.round((v - whole) * 12);
    if (inches === 12) { whole += 1; inches = 0; }
    return whole + "'" + (inches ? "-" + inches + '"' : "");
  }

  /* ------------------------------------------------------------- render -- */
  /**
   * @param {Object} plan   record from DATA.floorPlans
   * @param {Object} opts   { locked, layers, mode: 'full'|'thumb', sampleRoom }
   * @returns {String} SVG markup
   */
  function render(plan, opts) {
    opts = opts || {};
    var locked = !!opts.locked;
    var thumb = opts.mode === "thumb";
    var L = opts.layers || {};
    var show = function (k, def) { return L[k] === undefined ? def !== false : !!L[k]; };

    var rooms = layout(plan);
    var W = plan.dim.w, D = plan.dim.d;
    var rand = seeded(plan.id);

    /* Which room stays crisp in the locked preview. */
    var sampleIdx = opts.sampleRoom !== undefined
      ? opts.sampleRoom
      : (plan.sampleRoom !== undefined ? plan.sampleRoom : 0);

    var m = thumb ? 3 : 13;                       /* margin, feet */
    var vb = [-m, -m, W + m * 2, D + m * 2].map(n).join(" ");

    var out = [];

    out.push('<svg class="fp-svg" viewBox="' + vb + '" role="img" xmlns="http://www.w3.org/2000/svg" ' +
      'aria-label="' + esc(locked ? "Locked preview of " + plan.name : plan.name + " floor plan") + '">');

    /* defs: wall hatch + watermark */
    out.push("<defs>" +
      '<pattern id="fpHatch-' + plan.id + '" width="1.6" height="1.6" patternUnits="userSpaceOnUse" ' +
      'patternTransform="rotate(45)">' +
      '<rect width="1.6" height="1.6" fill="#e4ebe1"/>' +
      '<line x1="0" y1="0" x2="0" y2="1.6" stroke="#9fb39c" stroke-width="0.45"/>' +
      "</pattern>" +
      '<pattern id="fpGrid-' + plan.id + '" width="5" height="5" patternUnits="userSpaceOnUse">' +
      '<path d="M5 0H0V5" fill="none" stroke="#2e5a32" stroke-opacity=".13" stroke-width="0.12"/>' +
      "</pattern>" +
      "</defs>");

    /* Grid under everything */
    if (show("grid", !thumb)) {
      out.push('<rect x="' + n(-m) + '" y="' + n(-m) + '" width="' + n(W + m * 2) +
        '" height="' + n(D + m * 2) + '" fill="url(#fpGrid-' + plan.id + ')"/>');
    }

    /* ---- structure: envelope filled with wall hatch, rooms punched out ---- */
    out.push('<g class="fp-walls">');
    out.push('<rect x="0" y="0" width="' + n(W) + '" height="' + n(D) +
      '" fill="url(#fpHatch-' + plan.id + ')" stroke="#1f2a22" stroke-width="0.28"/>');

    rooms.forEach(function (r) {
      var b = inner(r, W, D);
      r.box = b;
      out.push('<rect x="' + n(b.x) + '" y="' + n(b.y) + '" width="' + n(b.w) +
        '" height="' + n(b.d) + '" fill="#ffffff" stroke="#1f2a22" stroke-width="0.14"/>');
    });
    out.push("</g>");

    /* ---- openings: withheld while locked ---- */
    if (!locked && show("openings", !thumb)) {
      out.push('<g class="fp-open">');
      rooms.forEach(function (r) {
        var b = r.box, ins = b.ins;
        /* door on the side most likely to face circulation */
        var side = ins.l === WALL_IN ? "l" : (ins.t === WALL_IN ? "t" :
          (ins.r === WALL_IN ? "r" : "b"));
        out.push(door(b, side, 0.3 + rand() * 0.4, r.t === "bath" ? 2.5 : 3));

        /* windows wherever the room meets the outside */
        if (ins.t === WALL_OUT && b.w > 7) out.push(windowMark(b, "t", 0.5, Math.min(b.w * 0.45, 7)));
        if (ins.b === WALL_OUT && b.w > 7) out.push(windowMark(b, "b", 0.5, Math.min(b.w * 0.45, 7)));
        if (ins.l === WALL_OUT && b.d > 7) out.push(windowMark(b, "l", 0.5, Math.min(b.d * 0.45, 7)));
        if (ins.r === WALL_OUT && b.d > 7) out.push(windowMark(b, "r", 0.5, Math.min(b.d * 0.45, 7)));
      });
      out.push("</g>");
    }

    /* ---- furniture / services: paid layers ---- */
    if (!locked && show("furniture", !thumb)) {
      rooms.forEach(function (r) {
        if (r.box.w > 6 && r.box.d > 6) out.push(furniture(r.t, r.box));
      });
    }
    if (!locked && show("electrical", false)) {
      rooms.forEach(function (r) { out.push(electrical(r.box)); });
    }
    if (!locked && show("plumbing", false)) {
      rooms.forEach(function (r) {
        if (r.t === "bath" || r.t === "kitchen" || r.t === "utility") out.push(plumbing(r.box));
      });
    }

    /* ---- labels: withheld while locked, except the sample room ---- */
    out.push('<g class="fp-labels">');
    rooms.forEach(function (r, i) {
      var b = r.box;
      var cx = b.x + b.w / 2, cy = b.y + b.d / 2;
      var isSample = locked && i === sampleIdx;

      if (locked && !isSample) {
        /* Generic marker only — no name, no area, no dimensions. */
        if (b.w > 5 && b.d > 5) {
          out.push('<text class="fp-redacted" x="' + n(cx) + '" y="' + n(cy + 0.6) +
            '" text-anchor="middle">' + (i + 1) + "</text>");
        }
        return;
      }
      if (thumb) return;
      if (b.w < 5 || b.d < 4) return;

      out.push('<text class="fp-room" x="' + n(cx) + '" y="' + n(cy - 0.4) +
        '" text-anchor="middle">' + esc(r.n.toUpperCase()) + "</text>");
      out.push('<text class="fp-area" x="' + n(cx) + '" y="' + n(cy + 2.2) +
        '" text-anchor="middle">' + ft(b.w) + " × " + ft(b.d) + "</text>");
    });
    out.push("</g>");

    /* Sample room gets its own crisp frame so the buyer can judge quality. */
    if (locked && rooms[sampleIdx] && !thumb) {
      var sb = rooms[sampleIdx].box;
      out.push('<g class="fp-sample">');
      out.push('<rect x="' + n(sb.x - 0.5) + '" y="' + n(sb.y - 0.5) + '" width="' + n(sb.w + 1) +
        '" height="' + n(sb.d + 1) + '" fill="none" stroke="#2e5a32" stroke-width="0.35" ' +
        'stroke-dasharray="1.6 1.1"/>');
      out.push(furniture(rooms[sampleIdx].t, sb));
      out.push('<text class="fp-sample-tag" x="' + n(sb.x + sb.w / 2) + '" y="' + n(sb.y - 1.6) +
        '" text-anchor="middle">SAMPLE ROOM — UNLOCKED</text>');
      out.push("</g>");
    }

    /* ---- dimensions: entirely withheld while locked ---- */
    if (!locked && show("dimensions", !thumb)) {
      out.push('<g class="fp-dim">');
      out.push(dimLine(0, -6, W, -6, ft(W)));
      out.push(dimLine(-6, 0, -6, D, ft(D)));

      /* per-bay dimensions along the top edge */
      var xs = [];
      rooms.forEach(function (r) {
        if (r.rect.y < 0.5) xs.push(r.rect.x, r.rect.x + r.rect.w);
      });
      xs = xs.filter(function (v, i, a) { return a.indexOf(v) === i; })
        .sort(function (a, b) { return a - b; });
      for (var k = 0; k < xs.length - 1; k++) {
        if (xs[k + 1] - xs[k] > 4) out.push(dimLine(xs[k], -2.2, xs[k + 1], -2.2, ft(xs[k + 1] - xs[k])));
      }
      out.push("</g>");
    }

    /* ---- north arrow, scale bar, title block ---- */
    if (!thumb) {
      out.push('<g class="fp-anno">');

      var nx = W + 6, ny = 4;
      out.push('<circle cx="' + n(nx) + '" cy="' + n(ny) + '" r="4" fill="none" stroke-width="0.2"/>');
      out.push('<path d="M' + n(nx) + ' ' + n(ny - 3.2) + ' L' + n(nx + 1.5) + ' ' + n(ny + 2.2) +
        ' L' + n(nx) + ' ' + n(ny + 0.9) + ' L' + n(nx - 1.5) + ' ' + n(ny + 2.2) + ' Z" fill="#1f2a22"/>');
      out.push('<text class="fp-anno-t" x="' + n(nx) + '" y="' + n(ny - 5) + '" text-anchor="middle">N</text>');

      var sx = 0, sy = D + 7;
      out.push('<g class="fp-scale">');
      [0, 1, 2, 3].forEach(function (i2) {
        out.push('<rect x="' + n(sx + i2 * 5) + '" y="' + n(sy) + '" width="5" height="1.1" fill="' +
          (i2 % 2 ? "#fff" : "#1f2a22") + '" stroke="#1f2a22" stroke-width="0.12"/>');
      });
      out.push('<text class="fp-anno-t" x="' + n(sx) + '" y="' + n(sy + 3.6) + '">0</text>');
      out.push('<text class="fp-anno-t" x="' + n(sx + 20) + '" y="' + n(sy + 3.6) + '" text-anchor="middle">20 ft</text>');
      out.push("</g>");

      out.push('<text class="fp-title" x="' + n(W) + '" y="' + n(D + 8.4) + '" text-anchor="end">' +
        esc(plan.code) + (locked ? "  ·  PREVIEW — NOT FOR CONSTRUCTION" : "  ·  " + esc(plan.name.toUpperCase())) +
        "</text>");
      out.push('<text class="fp-anno-t" x="' + n(W) + '" y="' + n(D + 11.4) +
        '" text-anchor="end">SCALE 1:100  ·  ALL DIMENSIONS IN FEET  ·  LEVEL 01</text>');
      out.push("</g>");
    }

    out.push("</svg>");
    return out.join("");
  }

  global.FLOORPLAN = { render: render, layout: layout, ft: ft };
})(window);
