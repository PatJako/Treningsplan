// Vercel serverless-funksjon: veksler Strava authorization_code mot tokens.
// Miljøvariabler på Vercel: STRAVA_CLIENT_ID, STRAVA_CLIENT_SECRET.
// Client secret eksponeres ALDRI mot frontend – den brukes kun her på serveren.

const TOKEN_URL = "https://www.strava.com/oauth/token";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

export default async function handler(req, res) {
  // CORS preflight
  if (req.method === "OPTIONS") {
    res.writeHead(204, CORS_HEADERS);
    return res.end();
  }

  if (req.method !== "POST") {
    res.writeHead(405, { ...CORS_HEADERS, "Content-Type": "application/json" });
    return res.end(JSON.stringify({ error: "Kun POST er tillatt" }));
  }

  const clientId = process.env.STRAVA_CLIENT_ID;
  const clientSecret = process.env.STRAVA_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    res.writeHead(500, { ...CORS_HEADERS, "Content-Type": "application/json" });
    return res.end(JSON.stringify({ error: "STRAVA_CLIENT_ID / STRAVA_CLIENT_SECRET er ikke satt i Vercel-miljøvariablene" }));
  }

  const { code, refresh_token } = req.body ?? {};

  const body = refresh_token
    ? { client_id: clientId, client_secret: clientSecret, grant_type: "refresh_token", refresh_token }
    : { client_id: clientId, client_secret: clientSecret, grant_type: "authorization_code", code };

  if (!body.code && !body.refresh_token) {
    res.writeHead(400, { ...CORS_HEADERS, "Content-Type": "application/json" });
    return res.end(JSON.stringify({ error: "Mangler code eller refresh_token" }));
  }

  try {
    const r = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await r.json();
    if (!r.ok) {
      res.writeHead(r.status, { ...CORS_HEADERS, "Content-Type": "application/json" });
      return res.end(JSON.stringify({ error: data.message ?? "Strava-token-utveksling feilet" }));
    }
    // Returnerer kun token-feltene til klienten – aldri client_secret.
    res.writeHead(200, { ...CORS_HEADERS, "Content-Type": "application/json" });
    res.end(JSON.stringify({
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_at: data.expires_at,
    }));
  } catch (e) {
    res.writeHead(500, { ...CORS_HEADERS, "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: String(e) }));
  }
}
