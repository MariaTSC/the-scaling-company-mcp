# The Scaling Company MCP Server

A zero-dependency remote [Model Context Protocol](https://modelcontextprotocol.io) server for **The Scaling Company, Business Growth Architects** (https://thescalingcompany.co), built for Cloudflare Workers. It publishes verified business facts as:

- a read-only MCP server (Streamable HTTP, JSON-RPC 2.0) at `/mcp`
- `llms.txt` and `llms-full.txt` for AI assistants
- an OpenAPI 3.1 public data feed with four read-only `GET /api/*` routes

All content is generated from [`src/business-config.json`](src/business-config.json). There are no runtime dependencies.

> Status: deployed to Cloudflare Workers (free tier) at https://the-scaling-company-mcp.thescalingcompany.workers.dev on 2026-12-19.
>
> Source: https://github.com/MariaTSC/the-scaling-company-mcp

## Endpoints

Live base URL: https://the-scaling-company-mcp.thescalingcompany.workers.dev (for example, the MCP endpoint is https://the-scaling-company-mcp.thescalingcompany.workers.dev/mcp).

| Method | Path | Description |
| --- | --- | --- |
| POST, OPTIONS | `/mcp` | MCP Streamable HTTP endpoint (`initialize`, `notifications/initialized`, `ping`, `tools/list`, `tools/call`) |
| GET | `/` | Branded landing and documentation page |
| GET | `/health` | Health check |
| GET | `/.well-known/mcp/server-card.json` | MCP server card (alias: `/.well-known/mcp.json`) |
| GET | `/llms.txt` | Short summary for AI assistants |
| GET | `/llms-full.txt` | Full details: company, contact, services, areas, highlights, FAQs |
| GET | `/openapi.json` | OpenAPI 3.1 specification |
| GET | `/privacy` | Privacy notice for this server |
| GET | `/api/services` | Services and engagements (optional `?q=`) |
| GET | `/api/service-areas` | Service areas (optional `?q=`) |
| GET | `/api/faq` | Verified FAQs with source URLs (optional `?q=`) |
| GET | `/api/overview` | Overview and contact details (alias: `/api/overview-and-contact`) |

## MCP tools (all read-only)

| Tool | Returns |
| --- | --- |
| `get_services` | Services with summaries, typical scope and pricing, page links. Optional `query`. |
| `get_service_areas` | Regions and towns served, summaries, page links. Optional `query`. |
| `get_business_faq` | Verified FAQs with source URLs. Optional `query`. |
| `get_business_overview_and_contact` | Company overview, founders, phones, emails, mailing address, booking link, highlights. |

Protocol versions: `initialize` echoes `2025-03-26` or `2024-11-05` (and `2025-06-18`) when requested; other versions get `2025-03-26`. Notifications return `202 Accepted` with no body. `GET /mcp` returns `405` because the server does not open server-initiated SSE streams.

## Local development

```bash
npm install          # installs devDependencies only (wrangler, typescript)
npm run typecheck
npm run dev          # http://127.0.0.1:8787
npm test             # smoke tests against the local dev server
npm run dry-run      # wrangler deploy --dry-run (builds, does not deploy)
```

## Editing content

Edit `src/business-config.json` only. Every endpoint, the llms files, the OpenAPI feed and the landing page read from it. Keep facts sourced from the website, never invent numbers or quotes.

## Use it from an MCP client

Add this remote server (Streamable HTTP) to any MCP client that supports remote servers:

```json
{
  "mcpServers": {
    "the-scaling-company": {
      "type": "streamable-http",
      "url": "https://the-scaling-company-mcp.thescalingcompany.workers.dev/mcp"
    }
  }
}
```

Quick check with curl:

```bash
curl -s https://the-scaling-company-mcp.thescalingcompany.workers.dev/mcp \
  -H "Content-Type: application/json" -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

For AI assistants and crawlers, read https://the-scaling-company-mcp.thescalingcompany.workers.dev/llms.txt (summary) or https://the-scaling-company-mcp.thescalingcompany.workers.dev/llms-full.txt (full details). Structured data is described by https://the-scaling-company-mcp.thescalingcompany.workers.dev/openapi.json.

Run the smoke tests against the live server:

```bash
node scripts/smoke-test.mjs https://the-scaling-company-mcp.thescalingcompany.workers.dev
```

## Registry metadata

[`server.json`](server.json) describes this server for the Official MCP Registry as `io.github.MariaTSC/the-scaling-company-mcp`.

## License

MIT. See [LICENSE](LICENSE).
