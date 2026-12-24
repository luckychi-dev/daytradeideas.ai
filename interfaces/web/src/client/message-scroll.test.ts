import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { isNearLatest } from "./message-scroll.js";

describe("chat response scrolling", () => {
  it("keeps the message list shrinkable so its own overflow can scroll", () => {
    const css = readFileSync(new URL("./styles/chat.css", import.meta.url), "utf8");
    const block = css.match(/\.message-list\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(block).toMatch(/min-height:\s*0\s*;/);
    expect(block).toMatch(/overflow-y:\s*auto\s*;/);
    expect(block).toMatch(/overscroll-behavior:\s*contain\s*;/);
  });

  it("follows new output only while the reader is near the latest message", () => {
    expect(isNearLatest({
      scrollHeight: 1200,
      scrollTop: 528,
      clientHeight: 600,
    })).toBe(true);
    expect(isNearLatest({
      scrollHeight: 2400,
      scrollTop: 500,
      clientHeight: 600,
    })).toBe(false);
  });
});
