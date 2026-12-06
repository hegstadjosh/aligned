import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import postgres from "postgres";

function loadEnv() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split("\n")) {
    const s = line.trim();
    if (!s || s.startsWith("#") || !s.includes("=")) continue;
    const idx = s.indexOf("=");
    const k = s.slice(0, idx).trim();
    const v = s.slice(idx + 1).trim().replace(/^["']|["']$/g, "");
    if (!(k in process.env)) process.env[k] = v;
  }
}

loadEnv();

const BASE = process.env.E2E_BASE_URL || "http://127.0.0.1:3119";
const TEST_EMAIL = `e2e-verify-${Date.now()}@alnd.ai`;
const TEST_PASSWORD = "VerifyPassword2026!";

function extractCookie(res: Response): string {
  const setCookie = res.headers.get("set-cookie");
  assert.ok(setCookie && setCookie.includes("alnd_session="), "Expected alnd_session Set-Cookie");
  return setCookie.split(";")[0]!;
}

async function parseMcpResponse(res: Response): Promise<Record<string, unknown>> {
  const ct = res.headers.get("content-type") || "";
  const text = await res.text();
  if (ct.includes("text/event-stream")) {
    const dataLines = text
      .split("\n")
      .filter((l) => l.startsWith("data:"))
      .map((l) => l.slice(5).trim())
      .filter(Boolean);
    assert.ok(dataLines.length > 0, `Expected SSE data line, got: ${text.slice(0, 300)}`);
    return JSON.parse(dataLines[dataLines.length - 1]!) as Record<string, unknown>;
  }
  return JSON.parse(text) as Record<string, unknown>;
}

async function main() {
  const dbUrl = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  assert.ok(dbUrl, "DATABASE_URL must be set");
  const sql = postgres(dbUrl, { ssl: dbUrl.includes("localhost") ? false : "require", max: 1 });

  let userId: string | null = null;
  let sourceIdToClean: string | null = null;

  try {
    console.log("1. Email signup + folder context...");
    const signupRes = await fetch(`${BASE}/api/auth/email`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "signup",
        email: TEST_EMAIL,
        password: TEST_PASSWORD,
        name: "E2E Verifier",
      }),
    });
    assert.equal(signupRes.status, 200, `Signup failed: ${await signupRes.clone().text()}`);
    const cookie = extractCookie(signupRes);
    const signupJson = (await signupRes.json()) as { user: { id: string; email: string } };
    userId = signupJson.user.id;
    assert.equal(signupJson.user.email, TEST_EMAIL);

    const foldersRes = await fetch(`${BASE}/api/folders`, { headers: { Cookie: cookie } });
    assert.equal(foldersRes.status, 200);
    const foldersJson = (await foldersRes.json()) as { folders: Array<{ id: string; name: string }> };
    assert.ok(foldersJson.folders.length >= 1, "Expected starter folder");
    const folderId = foldersJson.folders[0]!.id;

    const patchFolder = await fetch(`${BASE}/api/folders`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({
        id: folderId,
        contextNote: "Undergraduate intermediate microeconomics: emphasize best-response functions and Cournot equilibrium.",
      }),
    });
    assert.equal(patchFolder.status, 200);
    console.log("   OK: user created, starter folder updated");

    console.log("2. Live custom pack creation (gemini-3.5-flash-lite + gemini-embedding-001)...");
    const cournotPassage = `Section 4.1: Cournot Duopoly and Best-Response Functions
Consider two symmetric firms producing a homogeneous good with zero fixed costs and constant marginal cost c = 20. Market inverse demand is P(Q) = 140 - Q, where Q = q1 + q2 is total industry output.
Each firm chooses its quantity simultaneously to maximize profit pi_1(q1, q2) = (140 - q1 - q2 - 20) * q1 = (120 - q2) * q1 - q1^2.
Taking the first-order condition d(pi_1)/d(q1) = 120 - q2 - 2*q1 = 0 gives Firm 1's best-response function: q1*(q2) = 60 - 0.5*q2.
By symmetry, Firm 2's best-response function is q2*(q1) = 60 - 0.5*q1.

Section 4.2: Cournot-Nash Equilibrium and Welfare Comparison
At the intersection of both reaction curves, q1* = q2* = 40, total output is Q_C = 80, market price is P_C = 60, and each firm earns profit pi_i = (60 - 20) * 40 = 1600.
Compared to the competitive outcome (Q_comp = 120, P_comp = 20, zero profit) and monopoly (Q_M = 60, P_M = 80, total profit 3600), Cournot duopoly sits strictly between monopoly and perfect competition. Because each firm ignores the negative price externality its extra output imposes on its rival, Cournot firms overproduce relative to the joint-profit-maximizing cartel level (q_cartel = 30 each), reducing total industry profit from 3600 to 3200 while raising consumer surplus.`;

    const createRes = await fetch(`${BASE}/api/packs/create`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({
        title: "Cournot Duopoly & Best-Response Dynamics",
        folderId,
        kind: "paste",
        pages: [{ pageNumber: 1, text: cournotPassage }],
      }),
    });
    const createText = await createRes.text();
    assert.equal(createRes.status, 201, `Create pack failed (${createRes.status}): ${createText}`);
    const createJson = JSON.parse(createText) as { slug: string; packId: string; status: string };
    assert.equal(createJson.status, "ready");
    const slug = createJson.slug;
    const packId = createJson.packId;

    const packPage = await fetch(`${BASE}/pack/${slug}`, { headers: { Cookie: cookie } });
    assert.equal(packPage.status, 200, "Pack page should return 200");

    const packRows = await sql`
      SELECT id, source_id, status FROM aligned_v2.packs WHERE id = ${packId}::uuid
    `;
    assert.equal(packRows[0]?.status, "ready");
    sourceIdToClean = String(packRows[0]?.source_id);

    const artifactRows = await sql`
      SELECT kind, content_json FROM aligned_v2.artifacts WHERE pack_id = ${packId}::uuid
    `;
    assert.equal(artifactRows.length, 3, `Expected 3 artifacts, got ${artifactRows.length}`);

    const chunkCheck = await sql`
      SELECT count(*)::int AS total,
             count(embedding)::int AS embedded,
             min(vector_dims(embedding))::int AS min_dims,
             count(search_tsv)::int AS tsv_cnt
      FROM aligned_v2.source_chunks
      WHERE source_id = ${sourceIdToClean}::uuid
    `;
    console.log("   Chunk DB verification:", chunkCheck[0]);
    assert.ok(Number(chunkCheck[0]?.total) >= 1, "Expected >= 1 chunk");
    assert.equal(Number(chunkCheck[0]?.embedded), Number(chunkCheck[0]?.total), "Expected all chunks embedded");
    assert.equal(Number(chunkCheck[0]?.min_dims), 768, "Expected 768-dim pgvector embeddings");
    assert.equal(Number(chunkCheck[0]?.tsv_cnt), Number(chunkCheck[0]?.total), "Expected search_tsv populated");

    const reviewRows = await sql`
      SELECT id FROM aligned_v2.review_items WHERE pack_id = ${packId}::uuid ORDER BY order_index ASC
    `;
    assert.ok(reviewRows.length >= 4, `Expected >= 4 review items, got ${reviewRows.length}`);

    const userStats = await sql`
      SELECT packs_generated FROM aligned_v2.users WHERE id = ${userId}::uuid
    `;
    assert.equal(Number(userStats[0]?.packs_generated), 1);

    const spendAfterPack = await sql`
      SELECT spent_microdollars, reserved_microdollars FROM aligned_v2.global_spend_guard WHERE id = 1
    `;
    console.log("   Spend guard after pack:", spendAfterPack[0]);
    assert.ok(Number(spendAfterPack[0]?.spent_microdollars) > 0, "Expected spent_microdollars > 0");
    assert.equal(Number(spendAfterPack[0]?.reserved_microdollars), 0, "Expected reserved_microdollars settled to 0");

    console.log("3. Grounded Socratic Tutor stream + Rubric Grade + FSRS-5 review...");
    const chatRes = await fetch(`${BASE}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({
        packSlug: slug,
        mode: "socratic",
        messages: [{ role: "user", content: "Why do Cournot firms produce more than the cartel quantity?" }],
      }),
    });
    assert.equal(chatRes.status, 200, `Chat failed (${chatRes.status}): ${await chatRes.clone().text()}`);
    const chatReply = await chatRes.text();
    assert.ok(chatReply.trim().length > 40, `Expected non-empty streamed chat reply, got: ${chatReply}`);
    assert.ok(!chatReply.includes("\u2014") && !chatReply.includes("\u2013"), "Tutor reply contained em/en-dash");
    console.log("   OK: Tutor streamed", chatReply.length, "chars");

    const problemArtifact = artifactRows.find((a) => a.kind === "problem_set");
    const problemSetJson = problemArtifact?.content_json as { problems: Array<{ id: string }> };
    const firstProblemId = problemSetJson.problems[0]!.id;

    const gradeRes = await fetch(`${BASE}/api/packs/${encodeURIComponent(slug)}/grade`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({
        problemId: firstProblemId,
        answer:
          "Each Cournot firm maximizes its own profit taking rival output as fixed, ignoring the negative price externality on its rival, so each produces 40 rather than the cartel quantity 30, yielding total output 80 and lower joint profit.",
      }),
    });
    const gradeText = await gradeRes.text();
    assert.equal(gradeRes.status, 200, `Grade failed (${gradeRes.status}): ${gradeText}`);
    const gradeJson = JSON.parse(gradeText) as { grade: { totalScore: number; criterionResults: unknown[] } };
    assert.equal(typeof gradeJson.grade.totalScore, "number");
    assert.ok(gradeJson.grade.criterionResults.length >= 1);
    console.log("   OK: Rubric graded score =", gradeJson.grade.totalScore);

    const reviewRes = await fetch(`${BASE}/api/review`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ reviewItemId: reviewRows[0]!.id, rating: 3 }),
    });
    assert.equal(reviewRes.status, 200, `Review failed: ${await reviewRes.clone().text()}`);
    const stateRows = await sql`
      SELECT reps FROM aligned_v2.review_states WHERE user_id = ${userId}::uuid AND review_item_id = ${reviewRows[0]!.id}::uuid
    `;
    assert.equal(Number(stateRows[0]?.reps), 1);
    console.log("   OK: FSRS-5 review persisted (reps=1)");

    console.log("4. MCP pairing, auth rejection, & authenticated JSON-RPC tool calls...");
    const unauthMcp = await fetch(`${BASE}/api/mcp/mcp`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} }),
    });
    assert.equal(unauthMcp.status, 401, "Unauthenticated MCP call must return 401");

    const pairRes = await fetch(`${BASE}/api/agent/pair`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ agentName: "E2E Agent" }),
    });
    assert.equal(pairRes.status, 200);
    const pairJson = (await pairRes.json()) as { pairing: { code: string } };
    assert.equal(pairJson.pairing.code.replace(/[^A-Z0-9]/gi, "").length, 8);

    const claimRes = await fetch(`${BASE}/api/agent/claim`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: pairJson.pairing.code, deviceName: "E2E CLI" }),
    });
    assert.equal(claimRes.status, 200);
    const claimJson = (await claimRes.json()) as { token: string };
    assert.ok(claimJson.token.startsWith("alnd_"));

    const mcpHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      Authorization: `Bearer ${claimJson.token}`,
    };

    const initRes = await fetch(`${BASE}/api/mcp/mcp`, {
      method: "POST",
      headers: mcpHeaders,
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: {
          protocolVersion: "2025-03-26",
          capabilities: {},
          clientInfo: { name: "e2e-verifier", version: "1.0.0" },
        },
      }),
    });
    assert.equal(initRes.status, 200, `MCP initialize failed: ${await initRes.clone().text()}`);
    const sessionId = initRes.headers.get("mcp-session-id");
    const mcpSessionHeaders = sessionId ? { ...mcpHeaders, "mcp-session-id": sessionId } : mcpHeaders;
    await initRes.text();

    const listToolsRes = await fetch(`${BASE}/api/mcp/mcp`, {
      method: "POST",
      headers: mcpSessionHeaders,
      body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} }),
    });
    assert.equal(listToolsRes.status, 200);
    const listToolsJson = (await parseMcpResponse(listToolsRes)) as {
      result: { tools: Array<{ name: string }> };
    };
    const toolNames = listToolsJson.result.tools.map((t) => t.name);
    console.log("   MCP tools:", toolNames.join(", "));
    assert.equal(toolNames.length, 10, `Expected 10 MCP tools, got ${toolNames.length}`);

    const listPacksRes = await fetch(`${BASE}/api/mcp/mcp`, {
      method: "POST",
      headers: mcpSessionHeaders,
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 3,
        method: "tools/call",
        params: { name: "list_packs", arguments: {} },
      }),
    });
    assert.equal(listPacksRes.status, 200);
    const listPacksJson = await parseMcpResponse(listPacksRes);
    const listPacksStr = JSON.stringify(listPacksJson);
    assert.ok(listPacksStr.includes(slug), "MCP list_packs should return the test user's pack");

    const strugglingRes = await fetch(`${BASE}/api/mcp/mcp`, {
      method: "POST",
      headers: mcpSessionHeaders,
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 4,
        method: "tools/call",
        params: { name: "get_struggling_concepts", arguments: { limit: 5 } },
      }),
    });
    assert.equal(strugglingRes.status, 200);
    const strugglingJson = await parseMcpResponse(strugglingRes);
    assert.ok(!("error" in strugglingJson), `get_struggling_concepts returned error: ${JSON.stringify(strugglingJson)}`);
    console.log("   OK: MCP initialize, tools/list (9), list_packs, get_struggling_concepts all passed");

    console.log("5. Share link + Fork loop...");
    const shareRes = await fetch(`${BASE}/api/share`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ packId, permission: "fork" }),
    });
    assert.equal(shareRes.status, 200);
    const shareJson = (await shareRes.json()) as { token: string };
    assert.ok(shareJson.token);

    const sharePage = await fetch(`${BASE}/s/${shareJson.token}`);
    assert.equal(sharePage.status, 200, "Shared pack route should return 200");

    const forkRes = await fetch(`${BASE}/api/share/${shareJson.token}/fork`, {
      method: "POST",
      headers: { Cookie: cookie },
    });
    assert.ok(forkRes.status === 200 || forkRes.status === 201, `Fork failed (${forkRes.status}): ${await forkRes.clone().text()}`);
    const forkJson = (await forkRes.json()) as { slug: string };
    assert.ok(forkJson.slug && forkJson.slug !== slug);
    console.log("   OK: Share + Fork succeeded ->", forkJson.slug);

    const finalSpend = await sql`
      SELECT cap_microdollars, spent_microdollars, reserved_microdollars, dev_spent_microdollars
      FROM aligned_v2.global_spend_guard WHERE id = 1
    `;
    const spentUsd = Number(finalSpend[0]?.spent_microdollars ?? 0) / 1_000_000;
    console.log("6. Final global_spend_guard snapshot:", finalSpend[0], `($${spentUsd.toFixed(4)} spent)`);
    assert.ok(spentUsd < 0.25, `Expected E2E spend < $0.25, got $${spentUsd}`);
    console.log("ALL E2E LIVE CHECKS PASSED!");
  } finally {
    if (userId) {
      await sql`DELETE FROM aligned_v2.users WHERE id = ${userId}::uuid`;
      console.log("Cleaned up E2E test user:", TEST_EMAIL);
    }
    if (sourceIdToClean) {
      await sql`DELETE FROM aligned_v2.sources WHERE id = ${sourceIdToClean}::uuid`;
    }
    await sql.end();
  }
}

main().catch((err) => {
  console.error("E2E LIVE VERIFY FAILED:", err);
  process.exit(1);
});
