// Server-side proxy: browser -> (https, same-origin) -> here -> (https) upstream.
// Removes the mixed-content + CORS wall and keeps the apikey off the client.
export default async function handler(req, res) {
  const raw = req.query.path || [];
  let segments = (Array.isArray(raw) ? raw : [raw]).filter(Boolean);

  // If the request came through the /api/his prefix, strip the leading "his" segment
  if (segments[0] === "his") {
    segments = segments.slice(1);
  }

  const path = segments.join("/");
  const url = new URL(`https://control.careinn.com/api/${path}/`);
  
  for (const [k, v] of Object.entries(req.query)) {
    if (k === "path") continue;
    url.searchParams.set(k, String(v));
  }
  url.searchParams.set("apikey", process.env.CARESIGN_API_KEY);

  try {
    const upstream = await fetch(url.toString(), { headers: { Accept: "application/json" } });
    const body = await upstream.text();
    res.status(upstream.status);
    res.setHeader("content-type", upstream.headers.get("content-type") || "application/json");
    res.setHeader("cache-control", "no-store");
    res.send(body);
  } catch (e) {
    res.status(502).json({ error: "upstream fetch failed", detail: String(e) });
  }
}
