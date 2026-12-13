// Vercel serverless-funksjon: veksler Strava authorization_code mot tokens.
// Miljøvariabler på Vercel: STRAVA_CLIENT_ID, STRAVA_CLIENT_SECRET.
// Secret eksponeres ALDRI mot frontend – den brukes kun her på serveren.

const TOKEN_URL = "https://www.strava.com/oauth/token";

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Kun POST er tillatt" });
  }

  const clientId = process.env.STRAVA_CLIENT_ID;
  const clientSecret = process.env.STRAVA_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    return res.status(500).json({ error: "STRAVA_CLIENT_ID / STRAVA_CLIENT_SECRET er ikke satt i Vercel-miljøvariablene" });
  }

  const { code, refresh_token } = req.body ?? {};

  const body = refresh_token
    ? { client_id: clientId, client_secret: clientSecret, grant_type: "refresh_token", refresh_token }
    : { client_id: clientId, client_secret: clientSecret, grant_type: "authorization_code", code };

  if (!body.code && !body.refresh_token) {
    return res.status(400).json({ error: "Mangler code eller refresh_token" });
  }

  try {
    const r = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await r.json();
    if (!r.ok) {
      return res.status(r.status).json({ error: data.message ?? "Strava-token-utveksling feilet" });
    }
    // Returnerer kun token-feltene til klienten – aldri client_secret.
    return res.status(200).json({
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_at: data.expires_at,
    });
  } catch (e) {
    return res.status(500).json({ error: String(e) });
  }
}
