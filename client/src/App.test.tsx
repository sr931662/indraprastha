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

    expect(screen.getByText(/Dream Spaces/i)).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: /primary/i })).toBeInTheDocument();
  });
});
