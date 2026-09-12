/* ==========================================================================
   Shared layout — header, dropdown, mobile menu, footer.
   Injected from one template so all 15 pages stay in sync.
   Mark the active item with <body data-page="projects"> etc.
   ========================================================================== */
(function () {
  "use strict";

  var NAV = [
    { label: "Home", href: "index.html", key: "home" },
    {
      label: "Projects",
      href: "completed-projects.html",
      key: "projects",
      children: [
        {
          label: "Completed Projects",
          href: "completed-projects.html",
          desc: "Case studies from contracted client work",
          icon: "award"
        },
        {
          label: "Turn-Key Projects",
          href: "turnkey-projects.html",
          desc: "Our own developments, available to buy",
          icon: "building"
        },
        {
          label: "Floor Plan Marketplace",
          href: "floor-plans.html",
          desc: "Licence ready-to-build DWG plan sets",
          icon: "drafting"
        }
      ]
    },
    { label: "Services", href: "services.html", key: "services" },
    { label: "About", href: "about.html", key: "about" },
    { label: "Journal", href: "blogs.html", key: "journal" },
    { label: "Careers", href: "careers.html", key: "careers" },
    { label: "Contact", href: "contact.html", key: "contact" }
  ];

  var BRAND_MARK =
    '<svg class="brand__mark" viewBox="0 0 48 48" fill="none" aria-hidden="true">' +
    '<path d="M6 40V19l7-4v25" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/>' +
    '<path d="M17 40V12l8-5v33" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/>' +
    '<path d="M29 40V17l8 5v18" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/>' +
    '<path d="M3 40h42" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>' +
    '<path d="M10.5 23.5v4M10.5 31v4M21.5 16v4M21.5 24v4M21.5 32v4M32.5 25v4M32.5 32.5v3" ' +
    'stroke="currentColor" stroke-width="1.6" stroke-linecap="round" opacity=".55"/>' +
    "</svg>";

  function brand(extraClass) {
    return (
      '<a class="brand' + (extraClass ? " " + extraClass : "") + '" href="index.html" aria-label="Indraprastha Engineers and Architects — home">' +
      BRAND_MARK +
      "<span><span class=\"brand__name\">Indraprastha</span>" +
      '<span class="brand__tag">Engineers &amp; Architects</span></span></a>'
    );
  }

  function buildHeader(active) {
    var items = NAV.map(function (item) {
      var isActive = item.key === active;
      if (item.children) {
        var sub = item.children
          .map(function (c) {
            return (
              '<a class="dropdown__link" href="' + c.href + '">' +
              '<span class="dropdown__icon">' + window.icon(c.icon) + "</span>" +
              "<span><span class=\"dropdown__title\">" + c.label + "</span>" +
              '<span class="dropdown__desc">' + c.desc + "</span></span></a>"
            );
          })
          .join("");
        return (
          '<li class="nav__item" data-dropdown>' +
          '<button type="button" class="nav__link' + (isActive ? " is-active" : "") + '" ' +
          'aria-expanded="false" aria-haspopup="true">' + item.label + window.icon("chevron-down") + "</button>" +
          '<div class="dropdown" role="menu">' + sub + "</div></li>"
        );
      }
      return (
        '<li class="nav__item"><a class="nav__link' + (isActive ? " is-active" : "") + '" href="' +
        item.href + '"' + (isActive ? ' aria-current="page"' : "") + ">" + item.label + "</a></li>"
      );
    }).join("");

    return (
      '<div class="container container--wide">' +
      '<div class="site-header__inner">' +
      brand() +
      '<nav class="nav" aria-label="Primary"><ul style="display:contents;list-style:none;margin:0;padding:0">' +
      items +
      "</ul></nav>" +
      '<div class="header__actions">' +
      '<a class="header__search" href="search.html" aria-label="Search the site">' + window.icon("search") + "</a>" +
      '<a class="btn btn--primary btn--sm btn--nav-cta" href="contact.html">Discuss Your Project' +
      window.icon("arrow-right") + "</a>" +
      '<button class="burger" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="mobileMenu">' +
      "<span></span><span></span><span></span></button>" +
      "</div></div></div>"
    );
  }

  function buildMobileMenu(active) {
    var rows = NAV.map(function (item) {
      if (item.children) {
        var subs = item.children
          .map(function (c) { return '<a href="' + c.href + '">' + c.label + "</a>"; })
          .join("");
        return (
          '<div class="mobile-nav__row" data-mobile-group>' +
          '<button type="button" class="mobile-nav__link' + (item.key === active ? " is-active" : "") + '" aria-expanded="false">' +
          item.label + window.icon("chevron-down") + "</button>" +
          '<div class="mobile-nav__sub">' + subs + "</div></div>"
        );
      }
      return (
        '<div class="mobile-nav__row"><a class="mobile-nav__link' +
        (item.key === active ? " is-active" : "") + '" href="' + item.href + '">' + item.label +
        window.icon("arrow-up-right") + "</a></div>"
      );
    }).join("");

    return (
      '<div class="mobile-menu__inner">' +
      '<a class="mobile-menu__search" href="search.html">' + window.icon("search") +
      "Search projects, services, journal</a>" +
      '<nav class="mobile-nav" aria-label="Mobile">' + rows + "</nav>" +
      '<div class="mobile-menu__footer">' +
      '<a class="btn btn--primary btn--block" href="contact.html">Discuss Your Project' + window.icon("arrow-right") + "</a>" +
      '<div class="mobile-menu__contact">' +
      '<a href="tel:+911244567890">+91 124 456 7890</a>' +
      '<a href="mailto:hello@indraprastha.design">hello@indraprastha.design</a>' +
      "<span>Sector 44 Business Centre, Gurugram</span></div>" +
      "</div></div>"
    );
  }

  function buildFooter() {
    function col(title, links) {
      return (
        '<div class="footer__col"><h2>' + title + "</h2><ul>" +
        links.map(function (l) { return '<li><a href="' + l[1] + '">' + l[0] + "</a></li>"; }).join("") +
        "</ul></div>"
      );
    }

    var social = [
      ["linkedin", "LinkedIn"], ["instagram", "Instagram"],
      ["facebook", "Facebook"], ["youtube", "YouTube"]
    ].map(function (s) {
      return '<a href="#" aria-label="' + s[1] + '" rel="noopener">' + window.icon(s[0]) + "</a>";
    }).join("");

    return (
      '<div class="container container--wide">' +
      '<div class="footer__top">' +
      '<div class="footer__brand">' + brand() +
      '<p class="footer__blurb">Civil engineering precision and architectural creativity, delivered end to end — ' +
      "from feasibility studies to the keys in your hand.</p>" +
      '<div class="footer__socials">' + social + "</div>" +
      "</div>" +
      col("Explore", [
        ["Completed Projects", "completed-projects.html"],
        ["Turn-Key Projects", "turnkey-projects.html"],
        ["Floor Plan Marketplace", "floor-plans.html"],
        ["Services", "services.html"],
        ["About Us", "about.html"],
        ["Journal", "blogs.html"],
        ["Careers", "careers.html"]
      ]) +
      col("Services", [
        ["Architecture", "service-detail.html?id=architecture"],
        ["Civil Engineering", "service-detail.html?id=civil-engineering"],
        ["Construction", "service-detail.html?id=construction"],
        ["Turn-Key Development", "service-detail.html?id=turnkey-development"],
        ["Project Management", "service-detail.html?id=project-management"],
        ["Consultancy", "service-detail.html?id=consultancy"]
      ]) +
      '<div class="footer__col"><h2>Get in touch</h2>' +
      '<div class="footer__contact-item">' + window.icon("map-pin") +
      "<span>4th Floor, Sector 44 Business Centre,<br>Gurugram, Haryana 122003</span></div>" +
      '<div class="footer__contact-item">' + window.icon("phone") +
      '<a href="tel:+911244567890">+91 124 456 7890</a></div>' +
      '<div class="footer__contact-item">' + window.icon("mail") +
      '<a href="mailto:hello@indraprastha.design">hello@indraprastha.design</a></div>' +
      '<form class="footer__newsletter" data-newsletter novalidate>' +
      '<label class="sr-only" for="footerEmail">Email address for the newsletter</label>' +
      '<input id="footerEmail" type="email" name="email" placeholder="Email for our journal" required>' +
      '<button type="submit">Join</button></form>' +
      "</div></div>" +
      '<div class="footer__bottom">' +
      "<span>© 2026 Indraprastha Engineers &amp; Architects. Demonstration prototype.</span>" +
      '<div class="footer__legal"><a href="#">Privacy Policy</a><a href="#">Terms of Use</a>' +
      '<a href="search.html">Search</a><a href="404.html">Style reference</a></div>' +
      "</div></div>"
    );
  }

  /* ---------------------------------------------------------------- init -- */
  function init() {
    var active = document.body.getAttribute("data-page") || "";

    var header = document.querySelector("[data-site-header]");
    if (header) {
      header.className = "site-header";
      header.innerHTML = buildHeader(active);
    }

    var mobile = document.querySelector("[data-mobile-menu]");
    if (mobile) {
      mobile.className = "mobile-menu";
      mobile.id = "mobileMenu";
      mobile.innerHTML = buildMobileMenu(active);
    }

    var footer = document.querySelector("[data-site-footer]");
    if (footer) {
      footer.className = "site-footer";
      footer.innerHTML = buildFooter();
    }

    bindHeader(header, mobile);
  }

  function bindHeader(header, mobile) {
    if (!header) return;

    /* Sticky / glass transition */
    var onScroll = function () {
      header.classList.toggle("is-stuck", window.scrollY > 18);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    /* Desktop dropdown — hover on pointer devices, click/keyboard everywhere */
    var dd = header.querySelector("[data-dropdown]");
    if (dd) {
      var trigger = dd.querySelector(".nav__link");
      var close = function () {
        dd.classList.remove("is-open");
        trigger.setAttribute("aria-expanded", "false");
      };
      var open = function () {
        dd.classList.add("is-open");
        trigger.setAttribute("aria-expanded", "true");
      };

      trigger.addEventListener("click", function (e) {
        e.preventDefault();
        dd.classList.contains("is-open") ? close() : open();
      });
      dd.addEventListener("mouseenter", open);
      dd.addEventListener("mouseleave", close);
      dd.addEventListener("focusout", function (e) {
        if (!dd.contains(e.relatedTarget)) close();
      });
      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape") close();
      });
      document.addEventListener("click", function (e) {
        if (!dd.contains(e.target)) close();
      });
    }

    /* Mobile menu */
    var burger = header.querySelector(".burger");
    if (burger && mobile) {
      var setOpen = function (state) {
        document.body.classList.toggle("menu-open", state);
        document.body.classList.toggle("no-scroll", state);
        mobile.classList.toggle("is-open", state);
        burger.setAttribute("aria-expanded", String(state));
        burger.setAttribute("aria-label", state ? "Close menu" : "Open menu");
      };

      burger.addEventListener("click", function () {
        setOpen(!mobile.classList.contains("is-open"));
      });

      mobile.addEventListener("click", function (e) {
        var link = e.target.closest("a");
        if (link) setOpen(false);
      });

      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && mobile.classList.contains("is-open")) setOpen(false);
      });

      window.addEventListener("resize", function () {
        if (window.innerWidth > 1024 && mobile.classList.contains("is-open")) setOpen(false);
      });

      /* Mobile accordion groups */
      mobile.querySelectorAll("[data-mobile-group]").forEach(function (group) {
        var btn = group.querySelector(".mobile-nav__link");
        btn.addEventListener("click", function () {
          var open = group.classList.toggle("is-open");
          btn.setAttribute("aria-expanded", String(open));
        });
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
