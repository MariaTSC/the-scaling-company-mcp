// Smoke tests for every endpoint and MCP JSON-RPC method.
// Usage: node scripts/smoke-test.mjs [baseUrl]   (default http://127.0.0.1:8787)
const base = (process.argv[2] || process.env.BASE_URL || "http://127.0.0.1:8787").replace(/\/+$/, "");
let pass = 0, fail = 0;
const results = [];
function check(name, cond, detail = "") {
  if (cond) { pass++; results.push(`PASS  ${name}`); }
  else { fail++; results.push(`FAIL  ${name} ${detail}`); }
}
async function get(path) {
  const r = await fetch(base + path);
  const body = await r.text();
  return { status: r.status, type: r.headers.get("content-type") || "", body, cors: r.headers.get("access-control-allow-origin") };
}
let rpcId = 0;
async function rpc(method, params, opts = {}) {
  const msg = { jsonrpc: "2.0", method, ...(opts.notification ? {} : { id: ++rpcId }), ...(params !== undefined ? { params } : {}) };
  const r = await fetch(base + "/mcp", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream", ...(opts.headers || {}) }, body: opts.raw ?? JSON.stringify(opts.batch ?? msg) });
  const txt = await r.text();
  let data = null; try { data = txt ? JSON.parse(txt) : null; } catch { data = txt; }
  return { status: r.status, data, headers: r.headers };
}

// --- HTTP endpoints ---
{
  const r = await get("/");
  check("GET / returns 200 HTML", r.status === 200 && r.type.includes("text/html"), `${r.status} ${r.type}`);
  check("GET / is branded (obsidian/cream/gold)", ["#121212", "#F9F8F3", "#E5A93C"].every((c) => r.body.includes(c)));
  check("GET / shows company name and /mcp", r.body.includes("The Scaling Company") && r.body.includes("/mcp"));
  check("GET / founder name not misspelled", !new RegExp("mari" + "ha", "i").test(r.body));
}
{
  const r = await get("/health");
  const j = JSON.parse(r.body);
  check("GET /health", r.status === 200 && j.status === "ok");
  check("CORS header on GET", r.cors === "*");
}
for (const p of ["/.well-known/mcp/server-card.json", "/.well-known/mcp.json"]) {
  const r = await get(p);
  const j = JSON.parse(r.body);
  check(`GET ${p}`, r.status === 200 && j.transport?.endpoint?.endsWith("/mcp") && j.tools?.length === 4);
}
{
  const r = await get("/llms.txt");
  check("GET /llms.txt", r.status === 200 && r.body.startsWith("# The Scaling Company") && r.body.includes("## Services") && r.body.includes("## Service areas"));
}
{
  const r = await get("/llms-full.txt");
  check("GET /llms-full.txt", r.status === 200 && r.body.includes("## Frequently asked questions") && r.body.includes("## Contact") && r.body.length > 5000);
  check("llms-full.txt includes EOS wording (six companies)", r.body.includes("installed EOS® in six companies"));
  check("llms files mention only The Scaling Company brand", r.body.includes("The Scaling Company") && !new RegExp("mari" + "ha", "i").test(r.body));
}
{
  const r = await get("/openapi.json");
  const j = JSON.parse(r.body);
  check("GET /openapi.json", r.status === 200 && j.openapi?.startsWith("3.") && ["/api/services", "/api/service-areas", "/api/faq", "/api/overview", "/mcp"].every((p) => j.paths[p]));
}
{
  const r = await get("/privacy");
  check("GET /privacy", r.status === 200 && r.type.includes("text/html") && /privacy/i.test(r.body));
}
{
  const r = await get("/api/services"); const j = JSON.parse(r.body);
  check("GET /api/services", r.status === 200 && j.services.length === 7);
  const f = await get("/api/services?q=sales"); const fj = JSON.parse(f.body);
  check("GET /api/services?q=sales filters", f.status === 200 && fj.services.length >= 1 && fj.services.length < 7);
}
{
  const r = await get("/api/service-areas"); const j = JSON.parse(r.body);
  check("GET /api/service-areas", r.status === 200 && j.serviceAreas.length === 9);
  const f = await get("/api/service-areas?q=polson"); const fj = JSON.parse(f.body);
  check("GET /api/service-areas?q=polson filters", fj.serviceAreas.some((a) => a.name.includes("Flathead")));
}
{
  const r = await get("/api/faq"); const j = JSON.parse(r.body);
  check("GET /api/faq", r.status === 200 && j.faqs.length >= 50 && j.faqs.every((f) => f.question && f.answer && f.sourceUrl));
  const f = await get("/api/faq?q=refund"); const fj = JSON.parse(f.body);
  check("GET /api/faq?q=refund filters", fj.faqs.length >= 1 && fj.faqs.length < j.faqs.length);
}
for (const p of ["/api/overview", "/api/overview-and-contact"]) {
  const r = await get(p); const j = JSON.parse(r.body);
  check(`GET ${p}`, r.status === 200 && j.company.name === "The Scaling Company" && j.contact.phone === "+1 (406) 607-2981" && j.contact.address.formatted.includes("704 13th St E"));
  check(`${p} founders spelled correctly`, j.company.founders.some((f) => f.name === "Maria Indenbosch") && !new RegExp("mari" + "ha", "i").test(r.body));
}
{
  const r = await get("/does-not-exist");
  check("Unknown path returns 404", r.status === 404);
}
{
  const r = await fetch(base + "/api/services", { method: "POST" });
  check("POST /api/services returns 405", r.status === 405);
}

// --- MCP ---
{
  const r = await fetch(base + "/mcp", { method: "OPTIONS", headers: { Origin: "https://example.com", "Access-Control-Request-Method": "POST" } });
  check("OPTIONS /mcp preflight 204 with CORS", (r.status === 204 || r.status === 200) && r.headers.get("access-control-allow-origin") === "*" && /POST/.test(r.headers.get("access-control-allow-methods") || ""));
}
{
  const r = await fetch(base + "/mcp");
  check("GET /mcp returns 405", r.status === 405);
}
for (const v of ["2025-03-26", "2024-11-05"]) {
  const r = await rpc("initialize", { protocolVersion: v, capabilities: {}, clientInfo: { name: "smoke", version: "1" } });
  check(`MCP initialize ${v}`, r.status === 200 && r.data?.result?.protocolVersion === v && r.data.result.capabilities?.tools && r.data.result.serverInfo?.name);
}
{
  const r = await rpc("initialize", { protocolVersion: "1999-01-01", capabilities: {}, clientInfo: { name: "smoke", version: "1" } });
  check("MCP initialize unknown version falls back to 2025-03-26", r.data?.result?.protocolVersion === "2025-03-26");
}
{
  const r = await rpc("notifications/initialized", undefined, { notification: true });
  check("MCP notifications/initialized returns 202 empty", r.status === 202 && r.data === null);
}
{
  const r = await rpc("ping");
  check("MCP ping", r.status === 200 && r.data?.result && Object.keys(r.data.result).length === 0);
}
{
  const r = await rpc("tools/list");
  const names = (r.data?.result?.tools || []).map((t) => t.name).sort();
  check("MCP tools/list returns 4 tools", JSON.stringify(names) === JSON.stringify(["get_business_faq", "get_business_overview_and_contact", "get_service_areas", "get_services"]), names.join(","));
  check("All tools are read-only", (r.data?.result?.tools || []).every((t) => t.annotations?.readOnlyHint === true && t.inputSchema?.type === "object"));
}
for (const [tool, key] of [["get_services", "services"], ["get_service_areas", "serviceAreas"], ["get_business_faq", "faqs"], ["get_business_overview_and_contact", "contact"]]) {
  const r = await rpc("tools/call", { name: tool, arguments: {} });
  const res = r.data?.result;
  let parsed = null; try { parsed = JSON.parse(res.content[0].text); } catch {}
  check(`MCP tools/call ${tool}`, r.status === 200 && res && res.isError === false && res.content?.[0]?.type === "text" && parsed && key in parsed && res.structuredContent && key in res.structuredContent);
}
{
  const r = await rpc("tools/call", { name: "get_business_faq", arguments: { query: "EOS" } });
  const faqs = r.data?.result?.structuredContent?.faqs || [];
  check("MCP tools/call get_business_faq query filter", faqs.length >= 1 && faqs.some((f) => f.answer.includes("six companies")));
}
{
  const r = await rpc("tools/call", { name: "get_service_areas", arguments: { query: "tampa" } });
  const areas = r.data?.result?.structuredContent?.serviceAreas || [];
  check("MCP tools/call get_service_areas query filter", areas.length === 1 && areas[0].name.includes("Tampa"));
}
{
  const r = await rpc("tools/call", { name: "no_such_tool", arguments: {} });
  check("MCP tools/call unknown tool -> -32602", r.data?.error?.code === -32602);
}
{
  const r = await rpc("resources/list");
  check("MCP unknown method -> -32601", r.data?.error?.code === -32601);
}
{
  const r = await rpc("x", undefined, { raw: "{not json" });
  check("MCP invalid JSON -> -32700", r.status === 400 && r.data?.error?.code === -32700);
}
{
  const r = await rpc("x", undefined, { raw: JSON.stringify({ hello: "world" }) });
  check("MCP invalid request -> -32600", r.data?.error?.code === -32600);
}
{
  const r = await rpc("x", undefined, { batch: [{ jsonrpc: "2.0", id: 100, method: "ping" }, { jsonrpc: "2.0", method: "notifications/initialized" }, { jsonrpc: "2.0", id: 101, method: "tools/list" }] });
  check("MCP batch request", Array.isArray(r.data) && r.data.length === 2 && r.data[0].id === 100 && r.data[1].id === 101);
}
{
  const r = await rpc("ping", undefined, { headers: { "MCP-Protocol-Version": "2025-03-26" } });
  check("MCP-Protocol-Version header accepted", r.status === 200 && r.data?.result);
}

console.log(results.join("\n"));
console.log(`\n${pass} passed, ${fail} failed (base ${base})`);
process.exit(fail ? 1 : 0);
