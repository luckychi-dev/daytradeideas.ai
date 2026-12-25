import { describe, expect, it } from "vitest";
import { findSupportedImages } from "./media.js";

describe("image attachment selection", () => {
  it("accepts every PNG or JPEG among other dropped files", () => {
    const text = new File(["notes"], "notes.txt", { type: "text/plain" });
    const daily = new File(["daily"], "daily.png", { type: "image/png" });
    const hourly = new File(["hourly"], "hourly.jpg", { type: "image/jpeg" });

    expect(findSupportedImages([text, daily, hourly])).toEqual([daily, hourly]);
  });

  it("ignores unsupported file types", () => {
    const svg = new File(["<svg />"], "chart.svg", { type: "image/svg+xml" });
    expect(findSupportedImages([svg])).toEqual([]);
  });
});
