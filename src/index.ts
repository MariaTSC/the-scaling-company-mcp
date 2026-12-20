/**
 * The Scaling Company: zero-dependency Remote MCP server, llms.txt and OpenAPI public data feed.
 * Runs on Cloudflare Workers (free tier). All content is generated from ./business-config.json.
 */
import config from "./business-config.json";

interface Env {
  PUBLIC_BASE_URL?: string;
}

type Json = Record<string, unknown>;

const SERVER_NAME = "the-scaling-company-mcp";
const SERVER_VERSION = "1.0.0";
const SUPPORTED_PROTOCOL_VERSIONS = ["2025-06-18", "2025-03-26", "2024-11-05"];
const DEFAULT_PROTOCOL_VERSION = "2025-03-26";

const C = config as any;

const CORS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS, DELETE",
  "Access-Control-Allow-Headers": "Content-Type, Accept, Authorization, Mcp-Session-Id, MCP-Protocol-Version, Last-Event-ID",
  "Access-Control-Expose-Headers": "Mcp-Session-Id, MCP-Protocol-Version",
  "Access-Control-Max-Age": "86400",
};

function baseUrl(req: Request, env: Env): string {
  if (env && env.PUBLIC_BASE_URL) return env.PUBLIC_BASE_URL.replace(/\/+$/, "");
  return new URL(req.url).origin;
}

function json(data: unknown, status = 200, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=300", ...CORS, ...extra },
  });
}

function text(body: string, type = "text/plain; charset=utf-8", status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": type, "Cache-Control": "public, max-age=300", ...CORS } });
}

function esc(s: unknown): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// ---------- Data views ----------

function overview() {
  return {
    company: C.company,
    contact: C.contact,
    brand: C.brand,
    highlights: C.highlights,
    keyPages: C.keyPages,
    freeResources: C.freeResources,
    engagementsUrl: C.engagementsUrl,
    lastVerified: C.lastVerified,
  };
}

function filterByQuery<T extends Json>(items: T[], q: string | null | undefined, fields: string[]): T[] {
  if (!q || !q.trim()) return items;
  const needle = q.trim().toLowerCase();
  return items.filter((it) =>
    fields.some((f) => {
      const v = (it as any)[f];
      return Array.isArray(v) ? v.join(" ").toLowerCase().includes(needle) : String(v ?? "").toLowerCase().includes(needle);
    }),
  );
}

function servicesData(q?: string | null) {
  return {
    company: C.company.name,
    engagementsUrl: C.engagementsUrl,
    pricingCurrency: C.pricingCurrency,
    services: filterByQuery(C.services, q, ["name", "summary", "typicalScope", "category"]),
  };
}

function areasData(q?: string | null) {
  return {
    company: C.company.name,
    summary: "Serving Montana, Alberta, Florida and beyond, with clients across the United States, Canada and Europe.",
    serviceAreas: filterByQuery(C.serviceAreas, q, ["name", "region", "towns", "summary"]),
  };
}

function faqData(q?: string | null) {
  return {
    company: C.company.name,
    faqs: filterByQuery(C.faqs, q, ["question", "answer", "category"]),
  };
}

// ---------- llms.txt ----------

function llmsTxt(base: string): string {
  const c = C.company, ct = C.contact;
  const L: string[] = [];
  L.push(`# ${c.name}`);
  L.push("");
  L.push(`> ${c.tagline}. ${c.description}`);
  L.push("");
  L.push(`- Legal name: ${c.legalName} (${c.entityType})`);
  L.push(`- Website: ${c.website}`);
  L.push(`- Co-founders: ${c.founders.map((f: any) => `${f.name} (${f.title})`).join("; ")}`);
  L.push(`- Phone (Montana): ${ct.phone}`);
  for (const p of ct.phones.slice(1)) L.push(`- Phone (${p.region}): ${p.phone}`);
  L.push(`- Email (sales): ${ct.emails.find((e: any) => e.label === "Sales").email}`);
  L.push(`- Email (operations): ${ct.emails.find((e: any) => e.label === "Operations").email}`);
  if (ct.email) L.push(`- Email (co-founder): ${ct.email}`);
  L.push(`- Mailing address: ${ct.address.formatted}`);
  L.push(`- Contact and booking: ${ct.contactUrl}`);
  L.push(`- Response time: ${ct.responseTime}`);
  L.push("");
  L.push("## Services");
  L.push("");
  for (const s of C.services) L.push(`- [${s.name}](${s.url}): ${s.summary} Scope and pricing: ${s.typicalScope}`);
  L.push("");
  L.push("## Service areas");
  L.push("");
  for (const a of C.serviceAreas) L.push(`- [${a.name}](${a.url}): ${a.summary}`);
  L.push("");
  L.push("## Key pages");
  L.push("");
  for (const p of C.keyPages) L.push(`- [${p.name}](${p.url})`);
  L.push("");
  L.push("## Machine-readable access");
  L.push("");
  L.push(`- [Full details (llms-full.txt)](${base}/llms-full.txt)`);
  L.push(`- [MCP endpoint (Streamable HTTP)](${base}/mcp)`);
  L.push(`- [MCP server card](${base}/.well-known/mcp/server-card.json)`);
  L.push(`- [OpenAPI specification](${base}/openapi.json)`);
  L.push(`- [Services JSON](${base}/api/services)`);
  L.push(`- [Service areas JSON](${base}/api/service-areas)`);
  L.push(`- [FAQ JSON](${base}/api/faq)`);
  L.push(`- [Overview and contact JSON](${base}/api/overview)`);
  L.push("");
  return L.join("\n");
}

function llmsFullTxt(base: string): string {
  const c = C.company, ct = C.contact;
  const L: string[] = [];
  L.push(`# ${c.name}: ${c.tagline}`);
  L.push("");
  L.push(`> ${c.description}`);
  L.push("");
  L.push(`Last verified from ${c.website}: ${C.lastVerified}.`);
  L.push("");
  L.push("## Company");
  L.push("");
  L.push(`- Name: ${c.name}`);
  L.push(`- Legal name: ${c.legalName} (${c.entityType})`);
  L.push(`- Tagline: ${c.tagline}`);
  L.push(`- Founded: ${c.foundingDate}`);
  L.push(`- Website: ${c.website}`);
  for (const f of c.founders) L.push(`- ${f.title}: ${f.name} (${f.url})`);
  L.push(`- Ideal client: ${c.idealClient}`);
  L.push(`- Industries served: ${c.industries.join(", ")} (${c.industriesUrl})`);
  L.push("");
  L.push("## Contact");
  L.push("");
  for (const p of ct.phones) L.push(`- Phone, ${p.region}: ${p.phone}`);
  for (const e of ct.emails) L.push(`- Email, ${e.label}: ${e.email}`);
  L.push(`- Mailing address: ${ct.address.formatted}`);
  L.push(`- Hours: ${ct.hours ?? "Not published"}. ${ct.hoursNote}`);
  L.push(`- Booking: ${ct.bookingNote}`);
  L.push("");
  L.push("## Services and engagements");
  L.push("");
  L.push(`All prices are in ${C.pricingCurrency}. Full pricing: ${C.engagementsUrl}`);
  L.push("");
  for (const s of C.services) {
    L.push(`### ${s.name}`);
    L.push("");
    L.push(s.summary);
    L.push("");
    L.push(`Typical scope: ${s.typicalScope}`);
    L.push("");
    L.push(`Page: ${s.url}`);
    L.push("");
  }
  L.push("## Service areas");
  L.push("");
  for (const a of C.serviceAreas) {
    L.push(`### ${a.name}`);
    L.push("");
    L.push(a.summary);
    if (a.towns && a.towns.length) L.push(`\nCommunities: ${a.towns.join(", ")}.`);
    L.push("");
    L.push(`Page: ${a.url}`);
    L.push("");
  }
  L.push("## Highlights");
  L.push("");
  for (const h of C.highlights) L.push(`- ${h.text} (Source: ${h.sourceUrl}; ${h.asOf})`);
  L.push("");
  L.push("## Frequently asked questions");
  L.push("");
  let cat = "";
  for (const f of C.faqs) {
    if (f.category !== cat) {
      cat = f.category;
      L.push(`### ${cat}`);
      L.push("");
    }
    L.push(`**${f.question}**`);
    L.push("");
    L.push(f.answer);
    L.push("");
    L.push(`Source: ${f.sourceUrl}`);
    L.push("");
  }
  L.push("## Free resources");
  L.push("");
  for (const r of C.freeResources) L.push(`- [${r.name}](${r.url})`);
  L.push("");
  L.push("## Key pages");
  L.push("");
  for (const p of C.keyPages) L.push(`- [${p.name}](${p.url})`);
  L.push("");
  L.push("## Machine-readable access");
  L.push("");
  L.push(`- MCP endpoint (Streamable HTTP, JSON-RPC 2.0): ${base}/mcp`);
  L.push(`- OpenAPI specification: ${base}/openapi.json`);
  L.push(`- Short summary: ${base}/llms.txt`);
  L.push("");
  return L.join("\n");
}

// ---------- OpenAPI ----------

function openapi(base: string) {
  const getOp = (id: string, summary: string, desc: string, withQ: boolean) => ({
    operationId: id,
    summary,
    description: desc,
    ...(withQ ? { parameters: [{ name: "q", in: "query", required: false, description: "Optional case-insensitive text filter.", schema: { type: "string" } }] } : {}),
    responses: { "200": { description: "Successful response", content: { "application/json": { schema: { type: "object" } } } } },
  });
  return {
    openapi: "3.1.0",
    info: {
      title: `${C.company.name} Public Business Data API`,
      version: SERVER_VERSION,
      description: `Read-only public data about ${C.company.name}, ${C.company.tagline}: services, service areas, FAQs and contact details. No authentication required.`,
      contact: { name: C.company.name, url: C.contact.contactUrl, email: C.contact.emails[0].email },
    },
    servers: [{ url: base }],
    paths: {
      "/api/overview": { get: getOp("getOverviewAndContact", "Business overview and contact details", "Company facts, founders, contact details, highlights and key pages.", false) },
      "/api/services": { get: getOp("getServices", "Services and engagements", "Services with summaries, typical scope and pricing, and page links.", true) },
      "/api/service-areas": { get: getOp("getServiceAreas", "Service areas", "Regions and towns served, with summaries and page links.", true) },
      "/api/faq": { get: getOp("getBusinessFaq", "Frequently asked questions", "Verified FAQs with source URLs.", true) },
      "/llms.txt": { get: { operationId: "getLlmsTxt", summary: "llms.txt summary", responses: { "200": { description: "Markdown summary", content: { "text/plain": { schema: { type: "string" } } } } } } },
      "/llms-full.txt": { get: { operationId: "getLlmsFullTxt", summary: "llms-full.txt full details", responses: { "200": { description: "Full Markdown details", content: { "text/plain": { schema: { type: "string" } } } } } } },
      "/mcp": { post: { operationId: "mcpEndpoint", summary: "MCP Streamable HTTP endpoint (JSON-RPC 2.0)", description: "Model Context Protocol endpoint exposing read-only tools: get_services, get_service_areas, get_business_faq, get_business_overview_and_contact.", responses: { "200": { description: "JSON-RPC response" } } } },
      "/health": { get: { operationId: "getHealth", summary: "Health check", responses: { "200": { description: "OK" } } } },
    },
  };
}

// ---------- MCP ----------

const querySchema = {
  type: "object",
  properties: { query: { type: "string", description: "Optional case-insensitive text filter." } },
  additionalProperties: false,
};

const TOOLS = [
  {
    name: "get_services",
    title: "Get services and engagements",
    description: `List ${C.company.name} services and engagements with summaries, typical scope and pricing, and page links. Optional 'query' filters results.`,
    inputSchema: querySchema,
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "get_service_areas",
    title: "Get service areas",
    description: `List the regions and towns served by ${C.company.name}, with summaries and page links. Optional 'query' filters by region, town or text.`,
    inputSchema: querySchema,
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "get_business_faq",
    title: "Get frequently asked questions",
    description: `Return verified frequently asked questions and answers about ${C.company.name}, each with its source URL. Optional 'query' filters by keyword or category.`,
    inputSchema: querySchema,
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "get_business_overview_and_contact",
    title: "Get business overview and contact details",
    description: `Return an overview of ${C.company.name} (${C.company.tagline}): founders, description, phone numbers, emails, mailing address, booking link, highlights and key pages.`,
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
];

function rpcResult(id: unknown, result: unknown) {
  return { jsonrpc: "2.0", id: id ?? null, result };
}
function rpcError(id: unknown, code: number, message: string, data?: unknown) {
  return { jsonrpc: "2.0", id: id ?? null, error: { code, message, ...(data !== undefined ? { data } : {}) } };
}

function callTool(name: string, args: Json): { data: unknown } | null {
  const q = typeof args?.query === "string" ? (args.query as string) : null;
  switch (name) {
    case "get_services": return { data: servicesData(q) };
    case "get_service_areas": return { data: areasData(q) };
    case "get_business_faq": return { data: faqData(q) };
    case "get_business_overview_and_contact": return { data: overview() };
    default: return null;
  }
}

/** Handle one JSON-RPC message. Returns undefined for notifications (no response). */
function handleRpc(msg: any): unknown | undefined {
  if (!msg || typeof msg !== "object" || Array.isArray(msg) || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") {
    return rpcError(msg && typeof msg === "object" ? msg.id : null, -32600, "Invalid Request");
  }
  const isNotification = !("id" in msg) || msg.id === undefined;
  const { id, method } = msg;
  const params = msg.params ?? {};

  if (method.startsWith("notifications/")) return undefined;
  if (isNotification) return undefined;

  switch (method) {
    case "initialize": {
      const requested = typeof params.protocolVersion === "string" ? params.protocolVersion : "";
      const protocolVersion = SUPPORTED_PROTOCOL_VERSIONS.includes(requested) ? requested : DEFAULT_PROTOCOL_VERSION;
      return rpcResult(id, {
        protocolVersion,
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: SERVER_NAME, title: `${C.company.name} MCP Server`, version: SERVER_VERSION },
        instructions: `Read-only information about ${C.company.name}, ${C.company.tagline}: services, service areas, FAQs, overview and contact details. All facts come from ${C.company.website}.`,
      });
    }
    case "ping":
      return rpcResult(id, {});
    case "tools/list":
      return rpcResult(id, { tools: TOOLS });
    case "tools/call": {
      const name = params.name;
      const out = typeof name === "string" ? callTool(name, params.arguments ?? {}) : null;
      if (!out) return rpcError(id, -32602, `Unknown tool: ${String(name)}`);
      return rpcResult(id, {
        content: [{ type: "text", text: JSON.stringify(out.data, null, 2) }],
        structuredContent: out.data,
        isError: false,
      });
    }
    default:
      return rpcError(id, -32601, `Method not found: ${method}`);
  }
}

async function handleMcp(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method === "DELETE") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") {
    return json(rpcError(null, -32000, "Method not allowed. Use POST for JSON-RPC messages."), 405, { Allow: "POST, OPTIONS, DELETE" });
  }
  let body: any;
  try {
    body = await req.json();
  } catch {
    return json(rpcError(null, -32700, "Parse error"), 400);
  }
  const proto = req.headers.get("MCP-Protocol-Version");
  const extra: Record<string, string> = proto ? { "MCP-Protocol-Version": proto } : {};

  if (Array.isArray(body)) {
    if (body.length === 0) return json(rpcError(null, -32600, "Invalid Request"), 400);
    const responses = body.map(handleRpc).filter((r) => r !== undefined);
    if (responses.length === 0) return new Response(null, { status: 202, headers: { ...CORS, ...extra } });
    return json(responses, 200, extra);
  }
  const res = handleRpc(body);
  if (res === undefined) return new Response(null, { status: 202, headers: { ...CORS, ...extra } });
  return json(res, 200, extra);
}

// ---------- Server card ----------

function serverCard(base: string) {
  return {
    serverInfo: { name: SERVER_NAME, title: `${C.company.name} MCP Server`, version: SERVER_VERSION },
    description: `Read-only MCP server for ${C.company.name}, ${C.company.tagline}: services, service areas, FAQs and contact details.`,
    websiteUrl: C.company.website,
    documentationUrl: `${base}/`,
    transport: { type: "streamable-http", endpoint: `${base}/mcp` },
    protocolVersions: SUPPORTED_PROTOCOL_VERSIONS,
    capabilities: { tools: { listChanged: false } },
    authentication: { required: false },
    tools: TOOLS.map((t) => ({ name: t.name, description: t.description })),
    resources: {
      llmsTxt: `${base}/llms.txt`,
      llmsFullTxt: `${base}/llms-full.txt`,
      openapi: `${base}/openapi.json`,
      privacy: `${base}/privacy`,
    },
    publisher: { name: C.company.legalName, url: C.company.website },
  };
}

// ---------- HTML ----------

function page(title: string, bodyHtml: string): string {
  const col = C.brand.colors;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="${col.obsidian}">
<title>${esc(title)}</title>
<link rel="icon" href="${C.company.logo}">
<style>
:root{--obsidian:${col.obsidian};--cream:${col.cream};--gold:${col.gold}}
*{box-sizing:border-box}
body{margin:0;background:var(--obsidian);color:var(--cream);font-family:Inter,ui-sans-serif,system-ui,sans-serif;line-height:1.6}
h1,h2,h3{font-family:Marcellus,Georgia,serif;font-weight:400;line-height:1.2}
h1{font-size:2.4rem;margin:.2em 0}
h2{color:var(--gold);margin-top:2.2em;border-bottom:1px solid rgba(229,169,60,.35);padding-bottom:.3em}
a{color:var(--gold)}
.wrap{max-width:960px;margin:0 auto;padding:40px 20px 64px}
.eyebrow{letter-spacing:.18em;text-transform:uppercase;color:var(--gold);font-size:.8rem}
.muted{opacity:.8}
.card{border:1px solid rgba(249,248,243,.15);border-radius:12px;padding:18px 20px;margin:14px 0;background:rgba(249,248,243,.03)}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px}
code,pre{font-family:ui-monospace,Menlo,monospace;font-size:.88rem}
code{background:rgba(249,248,243,.08);padding:2px 6px;border-radius:4px}
pre{background:#0b0b0b;border:1px solid rgba(249,248,243,.12);padding:14px;border-radius:8px;overflow:auto}
.btn{display:inline-block;background:var(--gold);color:var(--obsidian);padding:10px 18px;border-radius:6px;text-decoration:none;font-weight:600;margin:6px 8px 6px 0}
table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid rgba(249,248,243,.12);padding:8px;text-align:left;vertical-align:top}
footer{margin-top:48px;opacity:.7;font-size:.9rem}
</style>
</head>
<body><div class="wrap">
${bodyHtml}
</div></body></html>`;
}

function landing(base: string): string {
  const c = C.company, ct = C.contact;
  const endpoint = `${base}/mcp`;
  const body = `
<p class="eyebrow">${esc(c.tagline)}</p>
<h1>${esc(c.name)} MCP Server</h1>
<p class="muted">${esc(c.description)}</p>
<p><a class="btn" href="${esc(ct.contactUrl)}">Book a free Growth Accelerator Session</a><a class="btn" href="${esc(c.website)}" style="background:transparent;color:var(--gold);border:1px solid var(--gold)">Visit thescalingcompany.co</a></p>

<h2>Connect an AI assistant</h2>
<p>Remote MCP endpoint (Streamable HTTP, JSON-RPC 2.0): <code>${esc(endpoint)}</code></p>
<pre>${esc(JSON.stringify({ mcpServers: { [SERVER_NAME]: { url: endpoint } } }, null, 2))}</pre>

<h2>Tools (all read-only)</h2>
<div class="grid">
${TOOLS.map((t) => `<div class="card"><h3><code>${esc(t.name)}</code></h3><p>${esc(t.description)}</p></div>`).join("\n")}
</div>

<h2>Endpoints</h2>
<table>
<tr><th>Method</th><th>Path</th><th>Description</th></tr>
<tr><td>POST / OPTIONS</td><td><a href="${esc(base)}/mcp"><code>/mcp</code></a></td><td>MCP Streamable HTTP JSON-RPC endpoint</td></tr>
<tr><td>GET</td><td><a href="${esc(base)}/llms.txt"><code>/llms.txt</code></a></td><td>Summary for AI assistants</td></tr>
<tr><td>GET</td><td><a href="${esc(base)}/llms-full.txt"><code>/llms-full.txt</code></a></td><td>Full details for AI assistants</td></tr>
<tr><td>GET</td><td><a href="${esc(base)}/openapi.json"><code>/openapi.json</code></a></td><td>OpenAPI 3.1 specification</td></tr>
<tr><td>GET</td><td><a href="${esc(base)}/api/services"><code>/api/services</code></a></td><td>Services JSON (optional <code>?q=</code>)</td></tr>
<tr><td>GET</td><td><a href="${esc(base)}/api/service-areas"><code>/api/service-areas</code></a></td><td>Service areas JSON (optional <code>?q=</code>)</td></tr>
<tr><td>GET</td><td><a href="${esc(base)}/api/faq"><code>/api/faq</code></a></td><td>FAQ JSON (optional <code>?q=</code>)</td></tr>
<tr><td>GET</td><td><a href="${esc(base)}/api/overview"><code>/api/overview</code></a></td><td>Overview and contact JSON</td></tr>
<tr><td>GET</td><td><a href="${esc(base)}/.well-known/mcp/server-card.json"><code>/.well-known/mcp/server-card.json</code></a></td><td>MCP server card</td></tr>
<tr><td>GET</td><td><a href="${esc(base)}/health"><code>/health</code></a></td><td>Health check</td></tr>
<tr><td>GET</td><td><a href="${esc(base)}/privacy"><code>/privacy</code></a></td><td>Privacy notice for this server</td></tr>
</table>

<h2>Services</h2>
${C.services.map((s: any) => `<div class="card"><h3><a href="${esc(s.url)}">${esc(s.name)}</a></h3><p>${esc(s.summary)}</p><p class="muted">${esc(s.typicalScope)}</p></div>`).join("\n")}

<h2>Service areas</h2>
<div class="grid">
${C.serviceAreas.map((a: any) => `<div class="card"><h3><a href="${esc(a.url)}">${esc(a.name)}</a></h3><p>${esc(a.summary)}</p></div>`).join("\n")}
</div>

<h2>Contact</h2>
<div class="card">
${ct.phones.map((p: any) => `<div>${esc(p.region)}: <a href="tel:${esc(p.tel)}">${esc(p.phone)}</a></div>`).join("\n")}
${ct.emails.map((e: any) => `<div>${esc(e.label)}: <a href="mailto:${esc(e.email)}">${esc(e.email)}</a></div>`).join("\n")}
<div>Mailing address: ${esc(ct.address.formatted)}</div>
<div>${esc(ct.responseTime)}</div>
</div>

<footer>${esc(c.legalName)}. Facts last verified from <a href="${esc(c.website)}">${esc(c.website)}</a> on ${esc(C.lastVerified)}. This server is read-only and stores no personal data.</footer>`;
  return page(`${c.name} MCP Server | ${c.tagline}`, body);
}

function privacyPage(): string {
  const c = C.company;
  const body = `
<p class="eyebrow">${esc(c.name)}</p>
<h1>Privacy notice for this MCP server</h1>
<p>This server publishes public business information about ${esc(c.legalName)} that is already available on <a href="${esc(c.website)}">${esc(c.website)}</a>. It is read-only: it does not offer forms, accounts, bookings or payments.</p>
<p>This server does not set cookies, does not ask for personal information and does not store request contents. Like any web host, the hosting provider (Cloudflare) may process technical request data such as IP addresses to deliver and protect the service.</p>
<p>For how ${esc(c.name)} handles personal information on its website, see the <a href="${esc(c.website)}/privacy">Privacy Policy</a>.</p>
<p>Questions: <a href="mailto:${esc(C.contact.emails[1].email)}">${esc(C.contact.emails[1].email)}</a> or <a href="${esc(C.contact.contactUrl)}">contact page</a>.</p>
<p><a href="/">Back to the server overview</a></p>`;
  return page(`Privacy | ${c.name} MCP Server`, body);
}

// ---------- Router ----------

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const base = baseUrl(req, env ?? {});

    if (path === "/mcp") return handleMcp(req);

    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    if (req.method !== "GET" && req.method !== "HEAD") {
      return json({ error: "Method not allowed" }, 405, { Allow: "GET, HEAD, OPTIONS" });
    }

    const q = url.searchParams.get("q");
    switch (path) {
      case "/":
        return text(landing(base), "text/html; charset=utf-8");
      case "/health":
        return json({ status: "ok", server: SERVER_NAME, version: SERVER_VERSION, company: C.company.name, lastVerified: C.lastVerified });
      case "/.well-known/mcp/server-card.json":
      case "/.well-known/mcp.json":
        return json(serverCard(base));
      case "/llms.txt":
        return text(llmsTxt(base));
      case "/llms-full.txt":
        return text(llmsFullTxt(base));
      case "/openapi.json":
        return json(openapi(base));
      case "/privacy":
        return text(privacyPage(), "text/html; charset=utf-8");
      case "/api/services":
        return json(servicesData(q));
      case "/api/service-areas":
        return json(areasData(q));
      case "/api/faq":
        return json(faqData(q));
      case "/api/overview":
      case "/api/overview-and-contact":
        return json(overview());
      case "/robots.txt":
        return text("User-agent: *\nAllow: /\n");
      default:
        return json({ error: "Not found", path }, 404);
    }
  },
};
