import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";

import "./styles/base.css";
// Retunes the token layer to the hero's drafting language. Must follow
// base.css; everything after it inherits the new palette automatically.
import "./styles/theme.css";
import "./styles/components.css";
import "./brand/logo.css";
import "./styles/pages.css";
import "./styles/marketplace.css";
import "./styles/responsive.css";
import "./styles/app.css";
// Line weights, square corners and drafting marks — the things a token
// cannot express. Must follow the prototype stylesheets it corrects.
import "./styles/engineering.css";
import "./components/layout/nav.css";
// The content console. Same tokens as the site, denser layout.
import "./admin/admin.css";
// The corporate site: shared sections, forms, tiles and inner pages. Last, so it
// wins over the prototype stylesheets at equal specificity.
import "./styles/corporate.css";
// The project portfolio page.
import "./styles/project.css";
import { rememberOrigin } from "./lib/origin";

rememberOrigin();

// scripts/prerender.mjs put this page's tags in the HTML for readers without
// JavaScript. From here on the app keeps them itself, one set at a time.
for (const tag of document.head.querySelectorAll("[data-static]")) tag.remove();

const root = document.getElementById("root");
if (!root) throw new Error("Root element #root is missing from index.html");

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
