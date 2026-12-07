import { describe, expect, it } from "vitest";
import { buildModelMessages } from "../domain/prompt.js";

function promptText(): string {
  return buildModelMessages("Question", [], [])
    .map((message) => message.content)
    .join(" ")
    .replace(/\s+/g, " ");
}

describe("Round 2 final release policy", () => {
  it("states both trailing-method gaps without inferring permission", () => {
    const text = promptText();
    expect(text).toContain(
      "whether a trader must select a trailing method before entry",
    );
    expect(text).toContain(
      "whether a trader may switch methods during an open trade",
    );
    expect(text).toContain(
      "Follow-up questions cannot turn current condition matches into permission",
    );
    expect(text).toContain("Never say the trader does not have to choose");
    expect(text).toContain("the choice or decision is theirs");
  });

  it("uses 1-2 percent guidance and monetary-risk position sizing", () => {
    const text = promptText();
    expect(text).toContain("position-sizing guidance is 1-2%");
    expect(text).toContain("never 0.5-2%");
    expect(text).toContain(
      "planned monetary risk divided by the monetary loss per unit at the stop",
    );
    expect(text).toContain(
      "not a separate mandatory position-sizing rule",
    );
  });

  it("separates proposal capacity from actual breach and suspension", () => {
    const text = promptText();
    expect(text).toContain(
      "A proposal exceeding capacity is not itself an actual loss-limit breach",
    );
    expect(text).toContain(
      "entering a trade does not mean the limit has already been reached",
    );
    expect(text).toContain(
      "Only confirmed net actual losses can establish that a limit was reached",
    );
  });

  it("separates the five tools from the Five Pillars and conflict weighting", () => {
    const text = promptText();
    expect(text).toContain("the Five Pillars is a separate framework");
    expect(text).toContain("Do not invent a formal ranking or weighting");
    expect(text).toContain("a rule that a setup must be rejected");
  });

  it("keeps verified psychology terminology and labels practical checks", () => {
    const text = promptText();
    expect(text).toContain("fear and greed as primary emotions");
    expect(text).toContain("impatience, perfectionism");
    expect(text).toContain("never claim its wording comes from the course");
  });
});
