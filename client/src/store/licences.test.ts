import { beforeEach, describe, expect, it } from "vitest";
import { useLicenceStore } from "./licences";
import type { Licence } from "@/types";

const licence: Licence = {
  planId: "fp-aranya-courtyard",
  tier: "commercial",
  buyer: "Asha Menon",
  email: "asha@example.com",
  licenceId: "IND-LIC-ABC123",
  purchasedAt: "2026-09-11T00:00:00.000Z",
};

describe("licence store", () => {
  beforeEach(() => {
    useLicenceStore.getState().revokeAll();
    localStorage.clear();
  });

  it("starts with nothing owned", () => {
    expect(useLicenceStore.getState().isOwned("fp-aranya-courtyard")).toBe(false);
    expect(useLicenceStore.getState().ownedIds()).toHaveLength(0);
  });

  it("records a granted licence", () => {
    useLicenceStore.getState().grant(licence);

    expect(useLicenceStore.getState().isOwned("fp-aranya-courtyard")).toBe(true);
    expect(useLicenceStore.getState().licenceFor("fp-aranya-courtyard")).toEqual(licence);
    expect(useLicenceStore.getState().ownedIds()).toEqual(["fp-aranya-courtyard"]);
  });

  it("leaves other plans locked", () => {
    useLicenceStore.getState().grant(licence);
    expect(useLicenceStore.getState().isOwned("fp-skyline-studio")).toBe(false);
  });

  it("clears everything on revoke", () => {
    useLicenceStore.getState().grant(licence);
    useLicenceStore.getState().revokeAll();
    expect(useLicenceStore.getState().isOwned("fp-aranya-courtyard")).toBe(false);
  });

  it("persists to localStorage so an unlock survives reload", () => {
    useLicenceStore.getState().grant(licence);
    const raw = localStorage.getItem("ind.licences.v1");
    expect(raw).toBeTruthy();
    expect(raw).toContain("IND-LIC-ABC123");
  });
});
