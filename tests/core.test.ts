import { describe, expect, it } from "vitest";
import {
  computeConceptMastery,
  createInitialFsrsState,
  previewIntervals,
  retrievability,
  scheduleFsrs,
  type FsrsState,
} from "@/lib/fsrs";
import { renderSafeInlineMathMarkdown, renderSafeMathMarkdown } from "@/lib/safeMarkdown";
import { interactiveLabSchema } from "@/lib/schemas/labs";
import { audioBriefingSchema, feynmanEvaluationSchema } from "@/lib/schemas/pack";
import { runWithMcpAuth } from "@/server/mcpAuthContext";
import { validatePublicUrl } from "@/server/urlFetch";
import { getEmbeddingModel } from "@/server/ai/gateway";
import {
  decodeGuestSlugsCookie,
  encodeGuestSlugsCookie,
  getCanonicalOrigin,
  makeSessionToken,
  verifySessionToken,
  type SessionUser,
} from "@/server/auth";

describe("FSRS-5 scheduler and concept mastery", () => {
  it("transitions cleanly across new -> learning -> review -> relearning", () => {
    const t0 = new Date("2026-12-05T12:00:00Z");
    const init = createInitialFsrsState(t0);
    expect(init.phase).toBe("new");

    const again = scheduleFsrs(init, 1, t0);
    expect(again.phase).toBe("learning");
    expect(again.lapses).toBe(1);
    expect(again.dueAt.getTime()).toBeGreaterThan(t0.getTime());

    const good = scheduleFsrs(init, 3, t0);
    expect(good.phase).toBe("review");
    expect(good.scheduledDays).toBeGreaterThanOrEqual(1);

    const tLater = new Date(t0.getTime() + good.scheduledDays * 86_400_000);
    const lapsed = scheduleFsrs(good, 1, tLater);
    expect(lapsed.phase).toBe("relearning");
    expect(lapsed.lapses).toBe(1);

    const previews = previewIntervals(good, tLater);
    expect(previews[1]).toBeTruthy();
    expect(previews[3]).toBeTruthy();
  });

  it("computes decaying retrievability and sorted concept mastery", () => {
    expect(retrievability(0, 5)).toBeCloseTo(1, 4);
    expect(retrievability(5, 5)).toBeLessThan(1);

    const now = new Date("2026-12-05T12:00:00Z");
    const items = [
      { id: "i1", conceptKey: "dwl", conceptLabel: "Deadweight Loss" },
      { id: "i2", conceptKey: "nash", conceptLabel: "Nash Equilibrium" },
    ];
    const states = new Map<string, FsrsState>();
    states.set("i2", scheduleFsrs(createInitialFsrsState(now), 4, now));

    const mastery = computeConceptMastery(items, states, now);
    expect(mastery[0]?.conceptKey).toBe("dwl");
    expect(mastery[0]?.masteryPct).toBe(0);
    expect(mastery[1]?.conceptKey).toBe("nash");
    expect(mastery[1]?.masteryPct).toBeGreaterThan(50);
  });
});

describe("Safe KaTeX and Markdown renderer (XSS hardening)", () => {
  it("escapes raw HTML scripts and event handlers", () => {
    const evil = `Hello <img src=x onerror=alert(1)> <script>alert("xss")</script> **bold**`;
    const html = renderSafeMathMarkdown(evil);
    expect(html).not.toContain("<img");
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;img");
    expect(html).toContain("<strong>bold</strong>");
  });

  it("disables KaTeX trust so javascript: links cannot render", () => {
    const expr = `$\\href{javascript:alert(1)}{click}$ and $P^* = \\frac{a+c}{2}$`;
    const html = renderSafeMathMarkdown(expr);
    expect(html).not.toContain("<a ");
    expect(html).not.toContain('href="javascript:');
    expect(html).toContain("katex");
  });

  it("converts [cite:0] tokens into safe citation chip buttons", () => {
    const html = renderSafeMathMarkdown("Tax incidence depends on elasticity [cite:0].");
    expect(html).toContain('data-cite-index="0"');
    expect(html).toContain("[§1]");
  });

  it("handles escaped currency inside math, multi-currency prose, and cloze blanks cleanly", () => {
    // 1. Escaped currency inside inline math: $t = \$10$ to $t = \$20$
    const taxMath = renderSafeMathMarkdown("Double tax from $t = \\$10$ to $t = \\$20$ now.");
    expect(taxMath).toContain("katex");
    expect(taxMath).toContain(" to ");
    expect(taxMath).not.toContain("\\10");

    // 2. Two currency amounts on the same line: $8M (say to $6M
    const currencyLine = renderSafeMathMarkdown("Falls below $8M (say to $6M, due to loyalty).");
    expect(currencyLine).not.toContain("katex");
    expect(currencyLine).toContain("$8M (say to $6M, due to loyalty)");

    // 3. Repeated $15 currency values alongside math in inline mode
    const optionHtml = renderSafeInlineMathMarkdown(
      "Set $P_D(Q) = P_S(Q) + 15$ so buyer price sits $15 above seller net ($15 total)",
    );
    expect(optionHtml).toContain("katex");
    expect(optionHtml).toContain("$15 above seller net ($15 total)");
    expect(optionHtml).not.toContain("<p");

    // 4. Escaped currency outside math: \$15 -> $15
    const escapedCurrency = renderSafeMathMarkdown("Enacts a \\$15 per-ride tax.");
    expect(escapedCurrency).toContain("$15 per-ride tax.");
    expect(escapedCurrency).not.toContain("\\$15");

    // 5. Cloze blank placeholder renders styled blank span
    const clozeHtml = renderSafeMathMarkdown("DWL scales by {{blank}} when tax triples.");
    expect(clozeHtml).not.toContain("{{blank}}");
    expect(clozeHtml).toContain("______");
  });
});

describe("Interactive quantitative lab schema validation", () => {
  it("validates a supply and demand lab payload", () => {
    const parsed = interactiveLabSchema.safeParse({
      type: "supply_demand_equilibrium",
      title: "Excise Tax & Deadweight Loss",
      subtitle: "Explore tax incidence across elasticities",
      xLabel: "Quantity (Q)",
      yLabel: "Price ($)",
      demandIntercept: 100,
      demandSlope: 1.5,
      supplyIntercept: 10,
      supplySlope: 1.0,
      initialTax: 15,
      initialDemandShift: 0,
      initialSupplyShift: 0,
      initialPriceCap: null,
      predictChallenge: {
        prompt: "Who bears more of a per-unit tax?",
        options: ["The more inelastic side", "Always the statutory payer"],
        correctIndex: 0,
        explanation: "Economic incidence depends on relative elasticities, not statutory assignment.",
      },
      insightNotes: ["DWL scales with the square of the tax rate."],
    });
    expect(parsed.success).toBe(true);
  });
});

describe("MCP AsyncLocalStorage request isolation (April 28 P0 regression guard)", () => {
  it("keeps concurrent MCP requests strictly isolated and rejects unauthenticated follow-ups", async () => {
    const userA: SessionUser = {
      id: "11111111-1111-1111-1111-111111111111",
      email: "a@example.com",
      name: "Alice",
      avatarUrl: null,
      tier: "free",
      packsGenerated: 0,
      tutorTurnsUsed: 0,
    };
    const userB: SessionUser = {
      id: "22222222-2222-2222-2222-222222222222",
      email: "b@example.com",
      name: "Bob",
      avatarUrl: null,
      tier: "vip",
      packsGenerated: 0,
      tutorTurnsUsed: 0,
    };

    const fakeResolver = async (req: Request) => {
      const auth = req.headers.get("authorization");
      if (auth === "Bearer alnd_token_a_000000000000000000") {
        return { user: userA, tokenId: "tok-a", agentName: "Claude A" };
      }
      if (auth === "Bearer alnd_token_b_000000000000000000") {
        return { user: userB, tokenId: "tok-b", agentName: "Codex B" };
      }
      return null;
    };

    const slowDelegate = async (req: Request) => {
      const delay = req.headers.get("x-delay") ? Number(req.headers.get("x-delay")) : 0;
      if (delay > 0) await new Promise((r) => setTimeout(r, delay));
      return Response.json({ header: req.headers.get("authorization") });
    };

    const [resA, resB] = await Promise.all([
      runWithMcpAuth(
        new Request("https://www.alnd.ai/api/mcp/mcp", {
          headers: { authorization: "Bearer alnd_token_a_000000000000000000", "x-delay": "30" },
        }),
        fakeResolver,
        slowDelegate,
      ),
      runWithMcpAuth(
        new Request("https://www.alnd.ai/api/mcp/mcp", {
          headers: { authorization: "Bearer alnd_token_b_000000000000000000", "x-delay": "5" },
        }),
        fakeResolver,
        slowDelegate,
      ),
    ]);

    expect(resA.status).toBe(200);
    expect(resB.status).toBe(200);

    // Unauthenticated follow-up request MUST fail closed with 401
    const unauth = await runWithMcpAuth(
      new Request("https://www.alnd.ai/api/mcp/mcp"),
      fakeResolver,
      slowDelegate,
    );
    expect(unauth.status).toBe(401);
  });
});

describe("Cold-Eyes Security Regression Guards", () => {
  it("never falls back to server Google embedding key for non-Google BYOK headers", () => {
    const prev = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
    process.env.GOOGLE_GENERATIVE_AI_API_KEY = "test-server-key-never-use";
    try {
      expect(getEmbeddingModel({ provider: "openai", apiKey: "sk-fake-1234567890123456" })).toBeNull();
      expect(getEmbeddingModel({ provider: "anthropic", apiKey: "sk-ant-fake-1234567890123456" })).toBeNull();
      expect(getEmbeddingModel({ provider: "google", apiKey: "AIza-fake-1234567890123456" })).not.toBeNull();
    } finally {
      if (prev === undefined) delete process.env.GOOGLE_GENERATIVE_AI_API_KEY;
      else process.env.GOOGLE_GENERATIVE_AI_API_KEY = prev;
    }
  });

  it("blocks spoofed X-Forwarded-Host headers in getCanonicalOrigin", () => {
    const spoofed = new Request("https://www.alnd.ai/api/auth/google", {
      headers: { "x-forwarded-host": "evil.attacker.tld", "x-forwarded-proto": "https" },
    });
    expect(getCanonicalOrigin(spoofed)).toBe("https://www.alnd.ai");

    const apex = new Request("https://alnd.ai/", { headers: { host: "alnd.ai" } });
    expect(getCanonicalOrigin(apex)).toBe("https://www.alnd.ai");
  });

  it("blocks IPv6 loopback, non-127.0.0.1 loopback, and metadata IPs in validatePublicUrl", async () => {
    expect(await validatePublicUrl("http://[::1]:3100/")).toBeNull();
    expect(await validatePublicUrl("http://127.0.0.2/")).toBeNull();
    expect(await validatePublicUrl("http://169.254.169.254/latest/meta-data/")).toBeNull();
    expect(await validatePublicUrl("http://localhost:3100/")).toBeNull();
    expect(await validatePublicUrl("http://[::ffff:127.0.0.1]/")).toBeNull();
  });

  it("rejects malformed, NaN, and expired session tokens", () => {
    const valid = makeSessionToken("11111111-1111-1111-1111-111111111111");
    expect(verifySessionToken(valid)).toBe("11111111-1111-1111-1111-111111111111");
    expect(verifySessionToken("11111111-1111-1111-1111-111111111111.NaN.bad")).toBeNull();
    expect(verifySessionToken("11111111-1111-1111-1111-111111111111.1000.bad")).toBeNull();
    expect(verifySessionToken(valid.slice(0, -2) + "xx")).toBeNull();
  });

  it("validates universal concept_map, comparison_matrix, audio seminar, feynman schemas and guest cookie signing", () => {
    const cm = interactiveLabSchema.safeParse({
      type: "concept_map",
      title: "19th-Century Reform",
      subtitle: "Cause and effect",
      nodes: [
        { id: "n1", label: "Node 1", category: "core", summary: "Summary 1" },
        { id: "n2", label: "Node 2", category: "mechanism", summary: "Summary 2" },
        { id: "n3", label: "Node 3", category: "evidence", summary: "Summary 3" },
        { id: "n4", label: "Node 4", category: "implication", summary: "Summary 4" },
      ],
      edges: [
        { from: "n1", to: "n2", relation: "triggers" },
        { from: "n2", to: "n3", relation: "shown by" },
        { from: "n3", to: "n4", relation: "leads to" },
      ],
      predictChallenge: {
        prompt: "Question?",
        options: ["A", "B"],
        correctIndex: 0,
        explanation: "Because A.",
      },
    });
    expect(cm.success).toBe(true);

    const mx = interactiveLabSchema.safeParse({
      type: "comparison_matrix",
      title: "Compare Thinkers",
      subtitle: "Three views",
      subjects: [
        { id: "a", name: "Author A", roleOrEra: "1798" },
        { id: "b", name: "Author B", roleOrEra: "1912" },
      ],
      dimensions: [
        { dimension: "Diagnosis", cells: [{ subjectId: "a", summary: "X" }, { subjectId: "b", summary: "Y" }], keyContrast: "Shift inward" },
        { dimension: "Reform", cells: [{ subjectId: "a", summary: "X" }, { subjectId: "b", summary: "Y" }], keyContrast: "State vs spirit" },
        { dimension: "Audience", cells: [{ subjectId: "a", summary: "X" }, { subjectId: "b", summary: "Y" }], keyContrast: "Chronicle vs poem" },
      ],
      predictChallenge: {
        prompt: "Which contrasts?",
        options: ["One", "Two"],
        correctIndex: 0,
        explanation: "One.",
      },
    });
    expect(mx.success).toBe(true);

    const aud = audioBriefingSchema.safeParse({
      title: "Seminar",
      durationLabel: "3 min",
      summary: "Summary",
      turns: Array.from({ length: 6 }, (_, i) => ({
        speaker: i % 2 === 0 ? "Alex" : "Sam",
        text: `Turn ${i + 1} explanation.`,
      })),
    });
    expect(aud.success).toBe(true);

    const fey = feynmanEvaluationSchema.safeParse({
      clarityScore: 84,
      verdict: "Strong core grasp",
      whatYouNailed: ["Explained NMDA coincidence detection"],
      whatYouMissed: [{ point: "Forgot Mg2+ plug", citationRef: "[§4]" }],
      sharperPhrasing: "NMDA requires glutamate plus depolarization.",
      followUpQuestion: "What happens if Mg2+ is removed?",
    });
    expect(fey.success).toBe(true);

    const cookieVal = encodeGuestSlugsCookie(["pack-one-abc123", "pack-two-def456", "../evil"]);
    expect(decodeGuestSlugsCookie(cookieVal)).toEqual(["pack-one-abc123", "pack-two-def456"]);
    expect(decodeGuestSlugsCookie(cookieVal + "tampered")).toEqual([]);
  });
});
