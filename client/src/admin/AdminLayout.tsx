import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";

import { adminApi } from "./api";
import { hasPermission, useAuth } from "./auth";
import { NAV_GROUPS, QUICK_CREATE, navFor } from "./nav";
import { AIcon, AdminToaster } from "./ui";
import "./admin-views.css";

/**
 * The console shell: a collapsible drafting rail, a quiet top bar, and the page.
 *
 * Menu items are filtered by permission so an editor does not see an ERP link
 * that would 403 — a menu that offers what the API refuses reads as a bug, not
 * as a boundary. The server still checks every request; this is only about not
 * lying to the user.
 */

const COLLAPSE_KEY = "ind.admin.sidebar";

function initials(name: string | undefined): string {
  if (!name) return "·";
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("");
}

export function AdminLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const reduced = useReducedMotion();
  const { user, permissions, setIdentity, signOut } = useAuth();

  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSE_KEY) === "1");
  const [drawer, setDrawer] = useState(false);
  const [creating, setCreating] = useState(false);
  const createRef = useRef<HTMLDivElement>(null);

  // Identity is re-fetched on mount rather than trusted from storage: roles
  // change, accounts get deactivated, and the cached copy would still draw a
  // menu the server no longer honours.
  const me = useQuery({
    queryKey: ["admin", "me"],
    queryFn: adminApi.auth.me,
    staleTime: 60_000,
    retry: false,
  });

  useEffect(() => {
    if (me.data) setIdentity(me.data.user, me.data.permissions);
  }, [me.data, setIdentity]);

  useEffect(() => {
    localStorage.setItem(COLLAPSE_KEY, collapsed ? "1" : "0");
  }, [collapsed]);

  // Close the create menu on outside click or Escape.
  useEffect(() => {
    if (!creating) return;
    const onDown = (event: MouseEvent) => {
      if (!createRef.current?.contains(event.target as Node)) setCreating(false);
    };
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setCreating(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [creating]);

  const groups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => hasPermission(permissions, item.permission)),
  })).filter((group) => group.items.length > 0);
  const quick = QUICK_CREATE.filter((item) => hasPermission(permissions, item.permission));
  const current = navFor(location.pathname);
  const name = user?.full_name ?? me.data?.user.full_name;
  const today = new Date().toLocaleDateString(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  async function handleSignOut() {
    try {
      await adminApi.auth.logout();
    } finally {
      // Sign out locally even if the request failed — the user asked to leave.
      signOut();
      navigate("/admin/login", { replace: true });
    }
  }

  return (
    <div className="adm" data-collapsed={collapsed}>
      <aside className="adm-side" data-open={drawer} aria-label="Console navigation">
        <Link to="/admin" className="adm-side__brand" aria-label="Indraprastha console home">
          <span className="adm-side__mark">
            <img src={`${import.meta.env.BASE_URL}brand/logo-mark-reversed.png`} alt="" />
          </span>
          <span className="adm-side__wordmark">
            <span className="adm-side__name">Indraprastha</span>
            <span className="adm-side__sub">Studio Console</span>
          </span>
        </Link>

        <nav className="adm-side__nav" aria-label="Console">
          {groups.map((group) => (
            <div key={group.label} className="adm-side__group">
              <span className="adm-side__grouplabel">{group.label}</span>
              <ul>
                {group.items.map((item) => {
                  const active = current?.to === item.to;
                  return (
                    <li key={item.to}>
                      <NavLink
                        to={item.to}
                        end={item.to === "/admin"}
                        className={`adm-nav-link${active ? " is-active" : ""}`}
                        aria-current={active ? "page" : undefined}
                        title={collapsed ? item.label : undefined}
                        onClick={() => setDrawer(false)}
                      >
                        {active ? (
                          <motion.span
                            layoutId="adm-nav-indicator"
                            className="adm-nav-indicator"
                            transition={
                              reduced
                                ? { duration: 0 }
                                : { type: "spring", stiffness: 480, damping: 38 }
                            }
                          />
                        ) : null}
                        <AIcon name={item.icon} className="adm-nav-link__icon" />
                        <span className="adm-nav-link__label">{item.label}</span>
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="adm-side__foot">
          <button
            type="button"
            className="adm-side__collapse"
            onClick={() => setCollapsed((value) => !value)}
            aria-pressed={collapsed}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            <AIcon name="chevron-left" />
            <span>Collapse</span>
          </button>
          <div className="adm-side__user">
            <span className="adm-avatar" aria-hidden="true">
              {initials(name)}
            </span>
            <span className="adm-side__userinfo">
              <span className="adm-side__username">{name ?? "—"}</span>
              <span className="adm-side__role">
                {user?.is_superuser ? "Superadmin" : "Team member"}
              </span>
            </span>
            <button
              type="button"
              className="adm-side__iconbtn"
              onClick={handleSignOut}
              title="Sign out"
              aria-label="Sign out"
            >
              <AIcon name="logout" />
            </button>
          </div>
        </div>
      </aside>

      <AnimatePresence>
        {drawer ? (
          <motion.div
            className="adm-scrim"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setDrawer(false)}
          />
        ) : null}
      </AnimatePresence>

      <div className="adm-body">
        <header className="adm-top">
          <button
            type="button"
            className="adm-btn adm-btn--ghost adm-btn--icon adm-top__menu"
            onClick={() => setDrawer(true)}
            aria-label="Open navigation"
          >
            <AIcon name="menu" />
          </button>
          <div className="adm-top__crumbs">
            <span>Console</span>
            <AIcon name="chevron-right" />
            <strong>{current?.label ?? "Overview"}</strong>
          </div>
          <span className="adm-top__date">{today}</span>
          <div className="adm-top__actions">
            {quick.length ? (
              <div className="adm-menuwrap" ref={createRef}>
                <button
                  type="button"
                  className="adm-btn adm-btn--primary adm-btn--sm"
                  aria-haspopup="menu"
                  aria-expanded={creating}
                  onClick={() => setCreating((open) => !open)}
                >
                  <AIcon name="plus" />
                  Create
                </button>
                <AnimatePresence>
                  {creating ? (
                    <motion.div
                      className="adm-menu"
                      role="menu"
                      initial={reduced ? false : { opacity: 0, scale: 0.96, y: -4 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.97 }}
                      transition={{ duration: 0.16 }}
                    >
                      <span className="adm-menu__label">Quick create</span>
                      {quick.map((item) => (
                        <Link
                          key={item.label}
                          to={item.to}
                          role="menuitem"
                          onClick={() => setCreating(false)}
                        >
                          <AIcon name={item.icon} />
                          {item.label}
                        </Link>
                      ))}
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </div>
            ) : null}
          </div>
        </header>

        <motion.main
          key={location.pathname}
          className="adm-main"
          initial={reduced ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
        >
          <Outlet />
        </motion.main>
      </div>

      <AdminToaster />
    </div>
  );
}
