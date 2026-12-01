// Virtual Prime Portal: AI for mock calls (Cloudflare Worker + Google Gemini).
//
// Deploy: Cloudflare dashboard -> Workers & Pages -> Create -> Worker -> paste this file -> Deploy.
// Then: Settings -> Variables and Secrets -> add a Secret named GEMINI_API_KEY with your Gemini key.
// Optional plain-text variables: GEMINI_MODEL (default gemini-3.5-flash-lite),
// ALLOWED_ORIGINS (comma-separated, default https://portal.virtualprime.link).
//
// What it does: only answers signed-in users of the Virtual Prime Firebase project, from the portal's
// own website. It builds every prompt itself from the course personas below, so it cannot be used as a
// general-purpose AI by anyone who finds its address. The Gemini key never leaves Cloudflare.

const PROJECT = 'virtualprime-agent-portal';
const DEFAULT_ORIGINS = ['https://portal.virtualprime.link'];
const MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.6-flash'];
const LIMIT_PER_MIN = 20, LIMIT_PER_HOUR = 150;
const DAYS = [
 {
  "n": 1,
  "t": "Clear sounds",
  "goal": "Say the consonant and vowel sounds that most often cause \"Sorry, what was that?\" on US calls.",
  "mock": {
   "name": "Linda Parker",
   "who": "Linda Parker, a homeowner in Dallas, Texas. Polite but busy: she is cooking dinner.",
   "ai": "Your house is on Oak Street. You are short on time. If the caller is clear and polite, you allow one quick question and say you might think about selling next year. If anything sounds unclear, ask them to repeat.",
   "turns": 6,
   "hello": "Hello?",
   "goal": "Open the call: greet Linda, give your name and company (Summit Home Buyers), say why you are calling, and ask if it is a good time."
  }
 },
 {
  "n": 2,
  "t": "Word stress and endings",
  "goal": "Stress the right syllable in business words, and say -ed and -s endings correctly.",
  "mock": {
   "name": "Robert Chen",
   "who": "Robert Chen, a landlord who owns two rental houses in Houston, Texas. Practical and a little impatient.",
   "ai": "You answer questions briefly. You have owned the main rental for eleven years and it needs a new roof. You are mildly interested if the numbers make sense. If a word sounds wrong, ask what they meant.",
   "turns": 8,
   "hello": "Yeah, hello?",
   "goal": "Open the call, then ask at least two discovery questions: how long Robert has owned the property, and what condition it is in."
  }
 },
 {
  "n": 3,
  "t": "Smooth, natural phrasing",
  "goal": "Link words, speak in thought groups and stress the key words, so a script sounds like a conversation instead of reading.",
  "mock": {
   "name": "Patricia Gomez",
   "who": "Patricia Gomez, who owns a three-bedroom house in Phoenix, Arizona. Curious but cautious; she has had many spam calls.",
   "ai": "You ask who they are and how they got your number before answering questions. If they explain calmly and clearly, you share that you might move closer to your daughter within six months and the kitchen needs updating.",
   "turns": 9,
   "hello": "Hi, Patricia speaking.",
   "goal": "Open the call, handle her caution, then ask three discovery questions: timeline, condition and why she might sell."
  }
 },
 {
  "n": 4,
  "t": "Intonation, pace and numbers",
  "goal": "Sound confident with the right rise and fall, keep a steady pace, and read back numbers, dates and emails without errors.",
  "mock": {
   "name": "James Walker",
   "who": "James Walker, a homeowner in Atlanta, Georgia, who already said he would like an offer. Friendly but speaks fast.",
   "ai": "You agree to a fifteen-minute call with a specialist. You are free Tuesday or Thursday afternoon, Eastern time. Give your number as 404 555 0172 and your email as james.walker@outlook.com quickly, and correct the caller if they read anything back wrong.",
   "turns": 10,
   "hello": "Hello, James Walker.",
   "goal": "Book a call with the specialist: agree a day and time with the time zone, then read back James's phone number and email to confirm."
  }
 },
 {
  "n": 5,
  "t": "Full call and objections",
  "goal": "Deliver a full cold call clearly from greeting to booking, and handle common objections with calm, clear speech.",
  "mock": {
   "name": "Mark Davis",
   "who": "Mark Davis, who owns a house in Orlando, Florida that he inherited from his parents.",
   "ai": "Start sceptical. Raise at least two objections during the call, chosen from: \"I'm not interested\", \"How did you get my number?\", \"Just send me an email\", \"What's your offer?\". If the caller handles them calmly and clearly, admit the house is empty and needs work, and agree to a call with the specialist on a day they suggest.",
   "turns": 12,
   "hello": "Hello?",
   "goal": "Run the whole call: opener, discovery, handle at least two objections, book the specialist call and confirm the details."
  }
 }
];

const persona = p => `You are role-playing a prospect on a US real-estate cold call so a call-center trainee can practise clear pronunciation and delivery. The caller works for Summit Home Buyers, a company that buys houses for cash. Persona: ${p.who} ${p.ai}
The caller's lines come from speech recognition, so words that look wrong or odd probably mean the caller's pronunciation was unclear: react the way a real person on a phone line would ("Sorry, did you say...?", "I didn't quite catch that") but never mention speech recognition or that this is practice. Stay in character. Reply with only what you say out loud: one to three short sentences of natural spoken American English, no stage directions, no quotation marks, no emoji, no markdown. If the caller asks to be removed from the list, agree and end politely. When the call has clearly ended (goodbyes said), or after about ${p.turns || 8} exchanges, end your final line with [END].`;

const reviewPrompt = (d, spoke) => `You are a pronunciation and delivery coach for outbound cold-call agents in training. You will receive a practice call transcript. AGENT lines are what speech recognition heard when the agent spoke; lines marked (typed) were typed, so judge only their wording, not pronunciation. Words that look misheard (wrong or odd words, missing endings, garbled phrases) are evidence of unclear pronunciation: infer what the agent most likely said.
Today's lesson: Day ${d.n}, "${d.t}": ${d.goal}
Call goal: ${d.mock.goal}
Score 0-100 for clarity of pronunciation (most weight), natural phrasing, and whether the call goal was met. Be encouraging and specific.
Return only JSON: {"score": integer, "summary": "one or two sentences", "strengths": ["up to 3 short points"], "misheard": [{"heard": "what recognition heard", "likely": "what the agent likely said", "tip": "how to say it clearly, one sentence"}] (up to 5, empty if none), "next": ["up to 3 short practice tips"]}
${spoke ? '' : 'The agent typed every line, so set misheard to [] and say pronunciation was not assessed.'}`;

// ---------- Firebase sign-in check ----------
let JWKS = null, JWKS_AT = 0;
const b64u = s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); s += '='.repeat((4 - s.length % 4) % 4); return Uint8Array.from(atob(s), c => c.charCodeAt(0)); };
async function googleKeys() {
  if (JWKS && Date.now() - JWKS_AT < 3600e3) return JWKS;
  const r = await fetch('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com');
  JWKS = (await r.json()).keys || []; JWKS_AT = Date.now(); return JWKS;
}
async function verifyIdToken(token) {
  const [h, p, sig] = String(token || '').split('.');
  if (!h || !p || !sig) return null;
  const head = JSON.parse(new TextDecoder().decode(b64u(h)));
  const body = JSON.parse(new TextDecoder().decode(b64u(p)));
  if (head.alg !== 'RS256') return null;
  const jwk = (await googleKeys()).find(k => k.kid === head.kid);
  if (!jwk) return null;
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64u(sig), new TextEncoder().encode(h + '.' + p));
  const now = Date.now() / 1000;
  if (!ok || body.aud !== PROJECT || body.iss !== 'https://securetoken.google.com/' + PROJECT || !body.sub || body.exp < now || body.iat > now + 300) return null;
  return body;
}

// ---------- simple per-user rate limit (per Worker instance) ----------
const HITS = new Map();
function allowed(uid) {
  const now = Date.now(); const xs = (HITS.get(uid) || []).filter(t => now - t < 3600e3);
  if (xs.filter(t => now - t < 60e3).length >= LIMIT_PER_MIN || xs.length >= LIMIT_PER_HOUR) { HITS.set(uid, xs); return false; }
  xs.push(now); HITS.set(uid, xs); if (HITS.size > 5000) HITS.clear(); return true;
}

// ---------- Gemini ----------
async function gemini(env, system, contents, json) {
  const models = env.GEMINI_MODEL ? [env.GEMINI_MODEL, ...MODELS] : MODELS;
  let last = null;
  for (const model of models) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents,
        generationConfig: { temperature: json ? 0.3 : 0.8, maxOutputTokens: 2048, ...(json ? { responseMimeType: 'application/json' } : {}) }
      })
    });
    const j = await r.json().catch(() => ({}));
    if (r.ok) return (j.candidates?.[0]?.content?.parts || []).map(x => x.text || '').join('').trim();
    last = { status: r.status, message: j.error?.message || 'Gemini error' };
    if (r.status !== 404) break; // only try the next model when this one does not exist
  }
  throw { status: last.status === 429 ? 429 : 502, error: last.status === 429 ? 'rate_limited' : 'ai_error', message: last.message };
}

function clean(msgs) {
  return (Array.isArray(msgs) ? msgs : []).slice(-40).map(m => ({ who: m && m.who === 'p' ? 'p' : 'a', text: String(m && m.text || '').slice(0, 600), typed: !!(m && m.typed) })).filter(m => m.text);
}

async function handle(req, env, origin) {
  const auth = req.headers.get('Authorization') || '';
  const user = await verifyIdToken(auth.replace(/^Bearer\s+/i, '')).catch(() => null);
  if (!user) return [401, { error: 'not_signed_in', message: 'Sign in to the portal again.' }];
  if (!allowed(user.sub)) return [429, { error: 'rate_limited', message: 'Too many requests. Wait a minute, then try again.' }];
  if (!env.GEMINI_API_KEY) return [500, { error: 'not_configured', message: 'GEMINI_API_KEY is not set in the Worker.' }];
  const b = await req.json().catch(() => ({}));
  const d = DAYS.find(x => x.n === +b.day);
  if (!d) return [400, { error: 'bad_request', message: 'Unknown day.' }];
  const msgs = clean(b.msgs);
  if (b.kind === 'reply') {
    // Gemini expects the conversation to start with a user turn and end with one.
    const contents = [{ role: 'user', parts: [{ text: '(The phone rings and you pick up.)' }] }];
    for (const m of msgs) {
      const role = m.who === 'p' ? 'model' : 'user'; const text = m.who === 'p' ? m.text : 'Caller: ' + m.text;
      const L = contents[contents.length - 1];
      if (L.role === role) L.parts[0].text += '\n' + text; else contents.push({ role, parts: [{ text }] });
    }
    if (contents[contents.length - 1].role !== 'user') return [400, { error: 'bad_request', message: 'The caller has not spoken yet.' }];
    const agentTurns = msgs.filter(m => m.who === 'a').length;
    if (agentTurns >= (d.mock.turns || 8) + 4) contents[contents.length - 1].parts[0].text += '\n\n(Wrap the call up politely now and end with [END].)';
    let text = await gemini(env, persona(d.mock), contents, false);
    const end = /\[END\]/i.test(text); text = text.replace(/\[END\]/ig, '').replace(/^["']|["']$/g, '').trim() || 'Okay. Goodbye.';
    return [200, { text: text.slice(0, 600), end }];
  }
  if (b.kind === 'review') {
    if (!msgs.some(m => m.who === 'a')) return [400, { error: 'bad_request', message: 'No caller lines to review.' }];
    const tr = msgs.map(m => `${m.who === 'p' ? 'PROSPECT' : 'AGENT' + (m.typed ? ' (typed)' : '')}: ${m.text}`).join('\n');
    const raw = await gemini(env, reviewPrompt(d, msgs.some(m => m.who === 'a' && !m.typed)), [{ role: 'user', parts: [{ text: 'TRANSCRIPT\n' + tr }] }], true);
    let f; try { f = JSON.parse(raw); } catch (e) { const mm = raw.match(/\{[\s\S]*\}/); f = mm ? JSON.parse(mm[0]) : null; }
    if (!f) return [502, { error: 'ai_error', message: 'The review could not be read.' }];
    const arr = (x, n) => (Array.isArray(x) ? x : []).slice(0, n);
    return [200, {
      score: Math.max(0, Math.min(100, Math.round(+f.score || 0))), summary: String(f.summary || '').slice(0, 600),
      strengths: arr(f.strengths, 3).map(x => String(x).slice(0, 200)), next: arr(f.next, 3).map(x => String(x).slice(0, 200)),
      misheard: arr(f.misheard, 5).map(x => ({ heard: String(x && x.heard || '').slice(0, 100), likely: String(x && x.likely || '').slice(0, 100), tip: String(x && x.tip || '').slice(0, 200) }))
    }];
  }
  return [400, { error: 'bad_request', message: 'Unknown request.' }];
}

export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin') || '';
    const origins = env.ALLOWED_ORIGINS ? env.ALLOWED_ORIGINS.split(',').map(s => s.trim()).filter(Boolean) : DEFAULT_ORIGINS;
    const ok = origins.includes(origin);
    const cors = ok ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Max-Age': '86400', 'Vary': 'Origin' } : {};
    const send = (status, obj) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json', ...cors } });
    const url = new URL(req.url);
    if (req.method === 'GET' && url.pathname === '/') return send(200, { ok: true, service: 'Virtual Prime mock-call AI', configured: !!env.GEMINI_API_KEY });
    if (!ok) return send(403, { error: 'origin', message: 'Not allowed from this website.' });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (req.method !== 'POST' || url.pathname !== '/v1/mock') return send(404, { error: 'not_found' });
    try { const [status, body] = await handle(req, env, origin); return send(status, body); }
    catch (e) { return send(e && e.status || 500, { error: e && e.error || 'server_error', message: e && e.message || 'Something went wrong.' }); }
  }
};
