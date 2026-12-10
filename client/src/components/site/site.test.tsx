import { existsSync } from "node:fs";
import { resolve } from "node:path";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { contactApi } from "@/api";
import { ALL_SCENES, APPROACH_SCENES, SERVICE_SCENE_IDS } from "@/components/maquette/scenes";
import { MODEL_LAYERS, STILLS } from "@/components/maquette/shots";
import { approach, founder, journeys, pillars, segments } from "@/data/company";
import seoPages from "@/data/seo.json";
import services from "@/data/services.json";
import { env } from "@/lib/env";
import Home from "@/pages/Home";
import { fireEvent, renderWithProviders, screen, waitFor } from "@/test/utils";
import { EnquiryForm } from "./EnquiryForm";

const asset = (file: string) => existsSync(resolve(process.cwd(), "public/maquette", file));

describe("the models and the content agree", () => {
  it("has a scene for every stage and every service", () => {
    expect(APPROACH_SCENES).toHaveLength(approach.length);
    expect([...SERVICE_SCENE_IDS].sort()).toEqual(services.map((s) => s.id).sort());
  });

  it("describes every layer of its model, and ships every file it names", () => {
    for (const scene of ALL_SCENES) {
      expect(Object.keys(scene.layers).sort()).toEqual([...MODEL_LAYERS[scene.model]].sort());
      expect(STILLS).toContain(scene.still);
    }
    const files = [
      ...STILLS.map((name) => `${name}.webp`),
      "hero-sm.webp",
      "district-sm.webp",
      "dusk.webp",
      ...["house", "district"].flatMap((m) => [`${m}.glbz`, `${m}.lines.binz`, `${m}.ao.webp`]),
    ];
    for (const file of files) expect(asset(file), file).toBe(true);
  });

  it("links services, pillars and segments without loose ends", () => {
    const ids = services.map((s) => s.id);
    for (const service of services) {
      expect(pillars.map((p) => p.id)).toContain(service.pillar);
      for (const id of service.related) expect(ids).toContain(id);
    }
    for (const segment of segments) {
      for (const id of segment.services) expect(ids).toContain(id);
      expect(seoPages).toHaveProperty([`/who-we-serve/${segment.id}`]);
    }
  });

  it("gives every page its own title and description", () => {
    const all = [
      ...Object.values(seoPages),
      ...services.map((s) => ({ title: s.name, description: s.summary })),
    ];
    expect(new Set(all.map((p) => p.title)).size).toBe(all.length);
    expect(new Set(all.map((p) => p.description)).size).toBe(all.length);
    for (const page of all) expect(page.description.length).toBeLessThan(200);
  });
});

describe("nothing is claimed that has not been given", () => {
  it("leaves unsupplied facts empty", () => {
    expect(founder.message).toBeNull();
    // Set by a deployment or the console, never by the source.
    expect([env.contactPhone, env.contactEmail, env.contactWhatsapp]).toEqual([null, null, null]);
  });

  it("shows no phone number, testimonials or credentials until there are some", async () => {
    const { container } = renderWithProviders(<Home />);
    await waitFor(() =>
      expect(container.querySelector(".stage")).toHaveAttribute("data-mode", "stills"),
    );
    expect(container.querySelector('a[href^="tel:"]')).toBeNull();
    expect(screen.queryByText(/What clients have told us/)).toBeNull();
    expect(screen.queryByText(/Registrations and credentials/)).toBeNull();
  });

  it("marks every demonstration project", async () => {
    const { container } = renderWithProviders(<Home />);
    await waitFor(() => expect(container.querySelectorAll(".tile").length).toBe(5));
    expect(container.querySelectorAll(".tile .sample-tag").length).toBe(5);
  });
});

describe("enquiry form", () => {
  const originals = { useMocks: env.useMocks };
  const set = (patch: Partial<typeof env>) => Object.assign(env, patch);
  afterEach(() => {
    set(originals);
    vi.restoreAllMocks();
  });

  const fill = async (journey: "services" | "corporate" = "services") => {
    await userEvent.type(
      screen.getByLabelText(journey === "corporate" ? /Contact person/ : /Full name/),
      "Asha Verma",
    );
    await userEvent.type(screen.getByLabelText(/^Phone/), "+91 98765 43210");
    await userEvent.type(screen.getByLabelText(/^Email/), "asha@example.org");
    await userEvent.type(screen.getByLabelText(/Project location/), "Lucknow");
  };

  it("asks each visitor only what their conversation needs", async () => {
    renderWithProviders(<EnquiryForm />);
    expect(screen.getByLabelText(/^Service/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Organisation/)).toBeNull();

    await userEvent.click(screen.getByRole("radio", { name: /Real Estate/ }));
    expect(screen.getByLabelText(/visit the site/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Documents/)).toBeNull();

    await userEvent.click(screen.getByRole("radio", { name: /Corporate/ }));
    expect(screen.getByLabelText(/Organisation/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Documents/)).toBeInTheDocument();
  });

  it("says nothing was sent when there is nowhere to send it", async () => {
    const enquire = vi.spyOn(contactApi, "enquire");
    renderWithProviders(<EnquiryForm journey="property" fixed />);
    await userEvent.type(screen.getByLabelText(/Full name/), "Asha Verma");
    await userEvent.type(screen.getByLabelText(/^Phone/), "+91 98765 43210");
    await userEvent.type(screen.getByLabelText(/^Email/), "asha@example.org");
    await userEvent.click(screen.getByRole("button", { name: /Send enquiry/ }));
    expect(await screen.findByText(/not connected yet/)).toBeInTheDocument();
    expect(enquire).not.toHaveBeenCalled();
  });

  it("sends one journey's answers once, then its documents", async () => {
    set({ useMocks: false });
    const enquire = vi
      .spyOn(contactApi, "enquire")
      .mockResolvedValue({ ok: true, reference: "LEAD-2026-0001", receivedAt: "" });
    const attach = vi
      .spyOn(contactApi, "attach")
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValue({ ok: true, name: "" });

    renderWithProviders(<EnquiryForm journey="corporate" fixed />);
    await userEvent.type(screen.getByLabelText(/Organisation/), "Example Trust");
    await fill("corporate");
    await userEvent.selectOptions(screen.getByLabelText(/Project category/), "Education");
    await userEvent.type(screen.getByLabelText(/Requirement/), "A classroom block on our campus.");
    await userEvent.upload(screen.getByLabelText(/Documents/), [
      new File(["a"], "scope.pdf", { type: "application/pdf" }),
      new File(["b"], "site.jpg", { type: "image/jpeg" }),
    ]);
    const form = screen.getByRole("form");
    fireEvent.submit(form);
    fireEvent.submit(form);

    expect(await screen.findByText(/LEAD-2026-0001/)).toBeInTheDocument();
    expect(enquire).toHaveBeenCalledTimes(1);
    expect(enquire.mock.calls[0]![0].submissionId).toMatch(/^[\w-]{36}$/);
    const payload = enquire.mock.calls[0]![0];
    expect(payload).toMatchObject({
      company: "Example Trust",
      projectType: "Education",
      enquiryType: journeys.find((j) => j.id === "corporate")!.enquiryType,
    });
    expect(payload).not.toHaveProperty("siteVisit");
    expect(payload.origin).toHaveProperty("page");
    expect(attach).toHaveBeenCalledTimes(2);
    expect(screen.getByText(/did not upload: scope.pdf/)).toBeInTheDocument();
  });

  it("refuses a file the server would refuse", async () => {
    renderWithProviders(<EnquiryForm journey="services" fixed />);
    fireEvent.change(screen.getByLabelText(/Documents/), {
      target: { files: [new File(["x"], "run.exe")] },
    });
    expect(screen.getByText(/run\.exe is not a PDF/)).toBeInTheDocument();
  });
});
