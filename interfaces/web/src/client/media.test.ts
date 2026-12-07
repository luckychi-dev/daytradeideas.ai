import { describe, expect, it } from "vitest";
import { findSupportedImage } from "./media.js";

describe("image attachment selection", () => {
  it("accepts a PNG or JPEG dropped among other files", () => {
    const text = new File(["notes"], "notes.txt", { type: "text/plain" });
    const chart = new File(["chart"], "chart.png", { type: "image/png" });

    expect(findSupportedImage([text, chart])).toBe(chart);
  });

  it("ignores unsupported file types", () => {
    const svg = new File(["<svg />"], "chart.svg", { type: "image/svg+xml" });
    expect(findSupportedImage([svg])).toBeUndefined();
  });
});
