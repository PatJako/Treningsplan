// Vercel Serverless-funksjon: bytter Strava-kode mot token trygt.
// Klienthemmeligheten hentes fra miljøvariablene, aldri fra nettleseren.

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Kun POST tillatt' });

  const { code } = req.body || {};
  if (!code) return res.status(400).json({ error: 'Mangler kode' });

  const client_id = process.env.STRAVA_CLIENT_ID;
  const client_secret = process.env.STRAVA_CLIENT_SECRET;
  if (!client_id || !client_secret) {
    return res.status(500).json({ error: 'Strava-nøkler mangler i miljøvariablene' });
  }

  try {
    const r = await fetch('https://www.strava.com/oauth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id,
        client_secret,
        code,
        grant_type: 'authorization_code'
      })
    });
    const data = await r.json();
    if (!r.ok) return res.status(r.status).json(data);
    // Returnerer kun det nettleseren trenger – aldri secret
    return res.status(200).json({
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_at: data.expires_at
    });
  } catch (e) {
    return res.status(500).json({ error: 'Klarte ikke å kontakte Strava' });
  }
}
