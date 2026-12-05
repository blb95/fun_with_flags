// Intermediario di Globy (Cloudflare Worker).
// Tiene segreta la chiave di Groq, accetta richieste solo dall'app e sceglie il modello.
// Variabili: GROQ_API_KEY (segreta, obbligatoria), ALLOWED_ORIGINS (facoltativa, separate da virgola).

const MODELS = ['qwen/qwen3.8-27b', 'openai/gpt-oss-120b']; // il secondo entra in gioco se il primo è al limite
const DEFAULT_ORIGINS = ['https://blb95.github.io'];
const MAX_BODY = 48_000;      // byte
const MAX_MESSAGES = 24;
const PER_MINUTE = 15;        // richieste per indirizzo IP al minuto (stima: vale per singola istanza)
const hits = new Map();

function cors(origin) {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
  };
}
const json = (obj, status, origin) =>
  new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json', ...cors(origin) } });

function tooMany(ip) {
  const now = Date.now(), list = (hits.get(ip) || []).filter(t => now - t < 60_000);
  list.push(now); hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > PER_MINUTE;
}

export default {
  async fetch(req, env) {
    const origins = (env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean).concat(DEFAULT_ORIGINS);
    const origin = req.headers.get('Origin') || '';
    if (!origins.includes(origin)) return new Response('Origine non ammessa', { status: 403 });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(origin) });
    if (req.method !== 'POST') return json({ error: 'Solo POST' }, 405, origin);
    if (!env.GROQ_API_KEY) return json({ error: 'Chiave non configurata' }, 500, origin);

    const ip = req.headers.get('CF-Connecting-IP') || 'x';
    if (tooMany(ip)) return json({ error: 'Troppe richieste, riprova tra un minuto' }, 429, origin);

    const raw = await req.text();
    if (raw.length > MAX_BODY) return json({ error: 'Richiesta troppo grande' }, 413, origin);
    let body;
    try { body = JSON.parse(raw); } catch { return json({ error: 'JSON non valido' }, 400, origin); }
    const { messages, tools } = body || {};
    if (!Array.isArray(messages) || !messages.length || messages.length > MAX_MESSAGES)
      return json({ error: 'Messaggi non validi' }, 400, origin);
    if (tools && (!Array.isArray(tools) || tools.length > 24)) return json({ error: 'Strumenti non validi' }, 400, origin);

    let last = null;
    for (const model of MODELS) {
      const msgs = messages.map((m, i) =>
        i === 0 && m.role === 'system' && model.includes('qwen3') ? { ...m, content: m.content + '\n/no_think' } : m);
      const payload = { model, messages: msgs, temperature: 0.3, max_tokens: 400 };
      if (tools) { payload.tools = tools; payload.tool_choice = 'auto'; }
      const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + env.GROQ_API_KEY },
        body: JSON.stringify(payload),
      });
      if (r.ok) {
        const j = await r.json();
        return json({ model, choices: j.choices }, 200, origin);
      }
      last = r.status;
      if (r.status !== 429 && r.status < 500) break; // errore della richiesta: inutile provare l'altro modello
    }
    return json({ error: 'Modello non disponibile', status: last }, 502, origin);
  },
};
