---
name: web-research-fallback
description: Fallback web research method — when DSH's built-in web_search tool fails or the backend is unavailable, use pwsh + Bing HTML parsing or fetch the target site directly. Use when researching on the web, reading docs, or searching for articles.
whenToUse: Use first when the web_search tool errors, the backend is down, or results look wrong; for normal web research, use the built-in web_search directly (it already has an Exa backend).
---

# Web Research Fallback (pwsh + Bing / direct fetch)

**Background**: DSH's built-in `web_search` already has an Exa backend (free tier, see DSH-Setup-Guide.md) and works normally in testing, so use it directly day-to-day — no fallback needed. The methods below are only for when `web_search` fails or the backend is unavailable.

## Method A: Bing HTML search (pwsh)
```powershell
$q = [uri]::EscapeDataString($query)
$r = Invoke-WebRequest -Uri "https://www.bing.com/search?q=$q&count=10" -UseBasicParsing -TimeoutSec 20 -Headers @{ 'User-Agent' = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36' }
```
- Result blocks: `<li class="b_algo">`; titles are in `<h2><a href="...">`, snippets in `<p>`
- Note: URLs look like `bing.com/ck/a?...&u=a1aHR0...` (base64-encoded in the `u=` parameter), so decode them to get the real URL; or just judge relevance from the title + snippet
- Warning: Bing sometimes returns irrelevant results (especially with generic queries + specific market settings) — cross-check

## Method B: DuckDuckGo Lite
`https://lite.duckduckgo.com/lite/?q=...` — fast, but **very prone to CAPTCHAs** (anomaly modal); if you see `anomaly-modal`, switch to Bing.

## Method C: Fetch the target site directly
- Docs / article pages: fetch HTML with `Invoke-WebRequest`, strip script/style tags, convert to plain text with regex
- Sites with a sitemap (e.g. docs sites): fetch `/sitemap.xml` first to inspect the structure, then decide which pages to fetch
- Mintlify-style docs: content is usually inside `<main>`; extract it directly

## General tips
- Use a `Get-PageText` helper pattern: strip script/style → convert block tags to newlines → strip tags → HTML decode → collapse whitespace
- Search engine results are for discovery only; **treat official docs / the original site as the source of truth**
- Run multiple queries in parallel to save time
