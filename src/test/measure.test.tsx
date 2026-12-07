import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  CARD_MM,
  RULER_KEY,
  bucketsForRange,
  distance,
  estimateWidth,
  loadRuler,
  pxPerMmFromCard,
  referenceMm,
  saveRuler,
} from "../lib/measure";
import { hashFor, parseHash } from "../lib/routes";
import { Measure } from "../screens/Measure";

describe("print-size maths", () => {
  it("refuses to give a number without a scale", () => {
    const r = estimateWidth({ referenceLength: null, referenceMm: 25.75, printLength: 120 });
    expect(r.kind).toBe("no-scale");
    if (r.kind !== "estimate") expect(r.message).toMatch(/will not guess/);
  });

  it("asks for the print once the scale is set", () => {
    const r = estimateWidth({ referenceLength: 200, referenceMm: 25.75, printLength: null });
    expect(r.kind).toBe("no-scale");
  });

  it("rejects a reference that is too small in the photo", () => {
    const r = estimateWidth({ referenceLength: 12, referenceMm: 25.75, printLength: 40 });
    expect(r.kind).toBe("too-small");
  });

  it("scales the print by the reference and returns a range around it", () => {
    // A 2 euro coin (25.75 mm) is 206 px; the print is 400 px, so about 5.0 cm.
    const r = estimateWidth({ referenceLength: 206, referenceMm: 25.75, printLength: 400 });
    expect(r.kind).toBe("estimate");
    if (r.kind !== "estimate") return;
    expect(r.cm).toBe(5);
    expect(r.lowCm).toBeLessThan(r.cm);
    expect(r.highCm).toBeGreaterThan(r.cm);
    // At least the 10 % perspective margin either side.
    expect(r.lowCm).toBeLessThanOrEqual(4.5);
    expect(r.highCm).toBeGreaterThanOrEqual(5.5);
    expect(r.buckets).toEqual(["4-to-6"]);
  });

  it("widens the range when the reading is less precise", () => {
    const precise = estimateWidth({
      referenceLength: 300,
      referenceMm: 85.6,
      printLength: 150,
      pointError: 1,
    });
    const rough = estimateWidth({
      referenceLength: 300,
      referenceMm: 85.6,
      printLength: 150,
      pointError: 10,
    });
    if (precise.kind !== "estimate" || rough.kind !== "estimate")
      throw new Error("expected estimates");
    expect(rough.highCm - rough.lowCm).toBeGreaterThan(precise.highCm - precise.lowCm);
  });

  it("offers both buckets when the range crosses a border", () => {
    expect(bucketsForRange(3.6, 4.4)).toEqual(["under-4", "4-to-6"]);
    expect(bucketsForRange(5.5, 6.6)).toEqual(["4-to-6", "over-6"]);
    expect(bucketsForRange(2, 3)).toEqual(["under-4"]);
    expect(bucketsForRange(7, 9)).toEqual(["over-6"]);
  });

  it("uses the official sizes for card and coins", () => {
    expect(referenceMm("card-long")).toBe(85.6);
    expect(referenceMm("coin-5c")).toBe(21.25);
    expect(referenceMm("coin-2e")).toBe(25.75);
    expect(distance({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(5);
    expect(pxPerMmFromCard(CARD_MM * 4)).toBe(4);
  });
});

describe("ruler calibration storage", () => {
  it("writes nothing until the visitor saves, then reads it back", () => {
    expect(loadRuler()).toBeNull();
    expect(localStorage.getItem(RULER_KEY)).toBeNull();
    expect(saveRuler(4.2)?.pxPerMm).toBe(4.2);
    expect(loadRuler()).toEqual({ version: 1, pxPerMm: 4.2 });
  });

  it("backs up an unreadable saved value before overwriting it, never wiping it", () => {
    localStorage.setItem(RULER_KEY, "{broken");
    expect(loadRuler()).toBeNull();
    saveRuler(5, new Date("2026-12-07T08:00:00Z"));
    expect(localStorage.getItem(`${RULER_KEY}.backup.2026-12-07T08:00:00.000Z`)).toBe("{broken");
    expect(loadRuler()?.pxPerMm).toBe(5);
  });

  it("refuses an impossible calibration", () => {
    expect(saveRuler(0.1)).toBeNull();
    expect(localStorage.getItem(RULER_KEY)).toBeNull();
  });
});

describe("Measure screen", () => {
  it("has its own route", () => {
    expect(parseHash("#/measure")).toEqual({ name: "measure" });
    expect(hashFor({ name: "measure" })).toBe("#/measure");
  });

  it("says plainly that there is nothing to measure without a photo", () => {
    render(<Measure onLookup={() => undefined} onHome={() => undefined} />);
    expect(screen.getByText(/No photo yet/)).toBeInTheDocument();
    expect(screen.getByText(/not uploaded and not saved/)).toBeInTheDocument();
  });

  it("estimates from two typed lengths with the keyboard, as a range", async () => {
    const user = userEvent.setup();
    render(<Measure onLookup={() => undefined} onHome={() => undefined} />);
    const results = screen.getAllByTestId("measure-result");
    expect(results[0]).toHaveTextContent(/will not guess/);
    await user.type(screen.getByLabelText("Length of the coin or card on the photo"), "51,5");
    await user.type(screen.getByLabelText("Width of the print on the photo"), "100");
    expect(screen.getAllByTestId("measure-result")[0]).toHaveTextContent(
      /About 5 cm wide, likely 4\.\d–5\.\d cm\./,
    );
    expect(screen.getAllByTestId("measure-result")[0]).toHaveTextContent("4 to 6 cm");
  });

  it("calibrates the on-screen ruler and saves it only on request", async () => {
    const user = userEvent.setup();
    render(<Measure onLookup={() => undefined} onHome={() => undefined} />);
    expect(localStorage.getItem(RULER_KEY)).toBeNull();
    await user.click(screen.getByRole("button", { name: "Save calibration" }));
    expect(loadRuler()).not.toBeNull();
    expect(screen.getByText("Saved on this device.")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /Ruler, \d+ centimetres long/ })).toBeInTheDocument();
  });

  it("shows the photo steps after a file is picked, and revokes nothing early", async () => {
    const user = userEvent.setup();
    const create = vi.fn(() => "blob:local-photo");
    const revoke = vi.fn();
    Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke });
    render(<Measure onLookup={() => undefined} onHome={() => undefined} />);
    const file = new File(["x"], "print.jpg", { type: "image/jpeg" });
    await user.upload(screen.getByLabelText("Photo with a coin or card next to the print"), file);
    expect(create).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/Step 1 of 4/)).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /Your photo of the print/ })).toHaveAttribute(
      "src",
      "blob:local-photo",
    );
    expect(revoke).not.toHaveBeenCalled();
  });
});
