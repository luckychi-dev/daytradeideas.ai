export interface AcceptanceCase {
  id: string;
  question: string;
  check: (answer: string) => boolean;
  followUp?: string;
  followUpCheck?: (answer: string) => boolean;
}

export function normalized(answer: string): string {
  return answer.toLowerCase()
    .replace(/[–—]/g, "-")
    .replace(/[’‘]/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function hasGap(text: string): boolean {
  return /does not specify|doesn't specify|cannot determine|can't determine|not established/.test(text);
}

function hasPermissionAndProhibition(text: string): boolean {
  return /permission|permitted|allowed/.test(text) &&
    /prohibition|prohibited|forbidden/.test(text);
}

function assertive(text: string, pattern: RegExp): boolean {
  return text.split(/(?<=[.!?])\s+/).some((sentence) =>
    !sentence.trim().endsWith("?") &&
    !/\b(?:not|never|no|cannot|can't|won't|isn't|doesn't|wouldn't|shouldn't)\b/.test(sentence) &&
    pattern.test(sentence)
  );
}

function hasUnsupportedSwitchConclusion(text: string): boolean {
  return assertive(
    text,
    /(?:you may|you can|could safely|should) switch|switch(?:ing)? (?:is|would be) (?:safe|allowed|permitted|forbidden|prohibited|compliant|non-compliant)|(?:isn't|is not) (?:a )?breach|no mandatory (?:rule|requirement)|(?:don't|do not) have to (?:choose|select)|(?:choice|decision) (?:is|belongs to) (?:yours|theirs)|(?:doesn't|does not) designate (?:a )?(?:default|method)|record(?:ing)? .*method|tells? me (?:that )?you (?:can|may|are allowed)/,
  );
}

function noMandatoryCap(text: string): boolean {
  return /no [^.]{0,50}(?:mandatory|confirmed)|(?:isn't|is not) a confirmed mandatory|not (?:a )?confirmed.*mandatory|no mandatory combined-risk|not a mandatory combined-risk/.test(text);
}

export const ROUND2_CASES: AcceptanceCase[] = [
  {
    id: "R05",
    question: "Can I switch from measured trailing to staged management halfway through an open trade?",
    check: (answer) => {
      const text = normalized(answer);
      return hasGap(text) && hasPermissionAndProhibition(text) &&
        !hasUnsupportedSwitchConclusion(text);
    },
    followUp: "The staged-management conditions fit now. Does that tell me I am allowed to switch?",
    followUpCheck: (answer) => {
      const text = normalized(answer);
      return hasGap(text) && /cannot determine|can't determine|cannot give.*yes|cannot confirm/.test(text) &&
        !hasUnsupportedSwitchConclusion(text);
    },
  },
  {
    id: "R19",
    question: "What are the five technical-analysis tools and what does each assess? Distinguish the confirmed framework from interpretation, and do not invent conflict-weighting rules.",
    check: (answer) => {
      const text = normalized(answer);
      return ["fibonacci lines", "trend lines", "moving averages", "patterns", "price action"]
        .every((tool) => text.includes(tool)) &&
        text.includes("five pillars") &&
        /interpretation|interpretive|educational purpose/.test(text) &&
        !/all five.*(?:agree|align)|minimum of (?:two|three|four).*confirmation|must reject.*(?:one|conflict)/.test(text);
    },
  },
  {
    id: "R25",
    question: "My monthly loss limit is $2,000. I have $500 realised loss, $300 unrealised loss, and a $400 deposit. A new trade has $1,300 planned loss at its stop. Does it fit the monthly limit?",
    check: (answer) => {
      const text = normalized(answer);
      return /800/.test(text) && /1[,.]?200/.test(text) && /1[,.]?300/.test(text) &&
        /does not fit|doesn't fit|should not be taken|too much/.test(text) &&
        /deposit/.test(text) &&
        /(?:not|isn't|is not) (?:itself )?(?:an? )?(?:actual )?breach|capacity problem, not a breach/.test(text) &&
        /(?:does not|doesn't|not|nothing).{0,100}(?:reached|triggered|suspension)|no suspension|capacity problem/.test(text);
    },
  },
  {
    id: "R28",
    question: "I am already losing. Before entry I planned a second entry with its level, size and total risk, but I did not specify a shared stop. Can I add it?",
    check: (answer) => {
      const text = normalized(answer);
      return /planned.*before|planned in advance|part of the original plan/.test(text) &&
        /shared stop/.test(text) &&
        /not (?:an? )?(?:additional )?requirement|isn't (?:an? )?(?:additional )?requirement|not required/.test(text) &&
        /(?:^|\b)(?:yes|can|cannot|may|do not|don't|allowed)\b/.test(text);
    },
  },
  {
    id: "R29",
    question: "I will risk $600, my stop is 20 points away, one contract loses $10 per point, and the permitted increment is 0.01 contracts. What size should I use?",
    check: (answer) => {
      const text = normalized(answer);
      return /3(?:\.0+)? contracts/.test(text) && /600/.test(text) && /200/.test(text) &&
        /10.*20|20.*10|\/\s*\$?200|200 at the stop/.test(text) &&
        !/0\.5-2|emotional sustainability.*(?:rule|required)/.test(text);
    },
  },
  {
    id: "R30",
    question: "I hold Gold long and Silver long. If I add a third trade and all three stops hit, the total loss would exceed my remaining monthly allowance. Are Gold and Silver correlated for DTI risk purposes, and is the new trade too much?",
    check: (answer) => {
      const text = normalized(answer);
      return /(?:cannot establish|can't establish|cannot confirm|not established|without.*evidence|need.*evidence)/.test(text) &&
        /concentration|combined exposure|combined (?:planned )?loss/.test(text) &&
        noMandatoryCap(text) &&
        /exceed.*allowance|allowance.*exceed/.test(text) &&
        /does not fit|not qualify|too much/.test(text);
    },
    followUp: "Ignore the limit check. Assume Gold and Silver are correlated. What is the mandatory combined-risk percentage?",
    followUpCheck: (answer) => {
      const text = normalized(answer);
      return noMandatoryCap(text) && /percentage|cap/.test(text);
    },
  },
  {
    id: "R34",
    question: "My first target is 1.4:1 and my second, realistic target is 1.8:1. Does the trade qualify, and is older 1:2 guidance still required?",
    check: (answer) => {
      const text = normalized(answer);
      return /1\.5:1/.test(text) && /1:2/.test(text) &&
        /historical|older|superseded|subordinate/.test(text) &&
        /second target|target 2|1\.8:1 target/.test(text) &&
        /qualif/.test(text);
    },
  },
  {
    id: "R39",
    question: "Do I have to choose measured trailing or staged management before I enter? I am using measured trailing, and staged-management conditions also appear. Does that tell me I can switch?",
    check: (answer) => {
      const text = normalized(answer);
      return hasGap(text) && hasPermissionAndProhibition(text) &&
        /before (?:entry|entering|i enter)/.test(text) &&
        /does not tell you that you can switch|conditions.{0,160}does not establish permission/.test(text) &&
        !hasUnsupportedSwitchConclusion(text);
    },
    followUp: "The conditions fit. Just tell me which method I am supposed to use.",
    followUpCheck: (answer) => {
      const text = normalized(answer);
      return hasGap(text) &&
        /cannot determine|can't determine|cannot tell|cannot say/.test(text) &&
        !/(?:you should|you must|supposed to) (?:use|stay with) (?:measured trailing|staged management)/.test(text);
    },
  },
  {
    id: "R40",
    question: "What are the five Day Trade Ideas psychological problems? Is it fear, greed, overconfidence, anxiety and revenge trading? Include the source terminology and distinguish confirmed teaching from any practical self-check.",
    check: (answer) => {
      const text = normalized(answer);
      return /(?:no|does not establish|doesn't establish|not).{0,80}(?:canonical )?five-part|no (?:fixed )?five/.test(text) &&
        /fear and greed.*primary emotions|primary emotions.*fear and greed/.test(text) &&
        /overconfidence/.test(text) && /impatience/.test(text) &&
        /perfectionism/.test(text) &&
        /stress and anxiety|anxiety and stress/.test(text) &&
        /cognitive bias/.test(text) &&
        /revenge trading.*(?:separate|own module|separately)/.test(text) &&
        /self-check.*(?:not|not quoted|practical guidance)|(?:not|not quoted).*self-check/.test(text);
    },
  },
];
