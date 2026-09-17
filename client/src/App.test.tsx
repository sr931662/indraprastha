import { describe, expect, it } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import App from "./App";

/**
 * Boot smoke test. If the app throws on mount, this fails with the real error
 * instead of leaving a blank page in the browser.
 */
describe("App boot", () => {
  it("mounts and renders the home page", async () => {
    render(<App />);

    await waitFor(
      () => {
        expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
      },
      { timeout: 5000 },
    );

    // The hero headline, split across two lines in the markup, so match the
    // heading's text content rather than a single text node.
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/We build\s*what lasts\./i);
    expect(screen.getByRole("navigation", { name: /primary/i })).toBeInTheDocument();

    // Placeholders must survive: the studio has not supplied these yet, and
    // inventing a founding year on a page about built work would be a lie.
    expect(screen.getByText(/Est\. \[YEAR\]/)).toBeInTheDocument();
  });
});
