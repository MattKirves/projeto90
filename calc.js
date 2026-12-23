// Contas da app. Sem acesso ao ecrã nem aos dados guardados, para se poderem testar à parte.

export const DAY = 864e5;
export const dayNum = iso => Date.parse(iso + 'T00:00:00Z') / DAY;
export const isoOf = n => new Date(n * DAY).toISOString().slice(0, 10);
export const localToday = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// campo: [mínimo, máximo] aceites. Fora disto é quase sempre erro de escrita.
export const LIMITS = {
  weight: [30, 300], neck: [22, 65], chest: [50, 200], arm: [15, 70],
  waist: [45, 220], hip: [55, 220], thigh: [28, 110], bia: [3, 65], dxa: [3, 65],
};
export const FIELDS = Object.keys(LIMITS);
export const inLimits = (k, v) => Number.isFinite(v) && v >= LIMITS[k][0] && v <= LIMITS[k][1];

export const num = s => {
  const t = String(s ?? '').trim().replace(',', '.');
  return /^\d+(\.\d+)?$/.test(t) ? parseFloat(t) : NaN;
};

// % de gordura por perímetros (Hodgdon e Beckett, marinha dos EUA).
// Coeficientes em polegadas, tal como publicados no relatório DTIC ADA370158.
export const TAPE_SEE = { m: 3.5, f: 3.6 }; // erro-padrão da estimativa, em pontos percentuais
export function tapeBF({ sex, height, neck, waist, hip }) {
  const i = 2.54, L = Math.log10;
  let v = NaN;
  if (sex === 'm' && waist > neck) v = 86.010 * L((waist - neck) / i) - 70.041 * L(height / i) + 36.76;
  if (sex === 'f' && waist + hip > neck) v = 163.205 * L((waist + hip - neck) / i) - 97.684 * L(height / i) - 78.387;
  return v >= 3 && v <= 65 ? v : null;
}

const sorted = entries => [...entries].sort((a, b) => (a.date < b.date ? -1 : 1));
export const weights = entries => sorted(entries).filter(e => e.weight).map(e => ({ d: dayNum(e.date), v: e.weight }));

// Peso a usar com uma medição: o do próprio dia ou o mais próximo até 7 dias.
export function weightNear(entries, d, max = 7) {
  let best = null;
  for (const w of weights(entries)) if (Math.abs(w.d - d) <= max && (!best || Math.abs(w.d - d) < Math.abs(best.d - d))) best = w;
  return best && best.v;
}

// Série de composição corporal de UM só método. Métodos diferentes nunca se misturam.
export function composition(entries, profile, method) {
  const out = [];
  for (const e of sorted(entries)) {
    const bf = method === 'tape' ? tapeBF({ ...profile, ...e }) : e[method];
    if (!bf) continue;
    const d = dayNum(e.date), w = weightNear(entries, d);
    if (!w) continue;
    const fat = w * bf / 100;
    out.push({ d, w, bf, fat, lean: w - fat });
  }
  return out;
}
export function methodsWithData(entries, profile) {
  return ['tape', 'bia', 'dxa'].map(m => ({ m, s: composition(entries, profile, m) })).filter(x => x.s.length)
    .sort((a, b) => b.s.length - a.s.length || b.s.at(-1).d - a.s.at(-1).d);
}

// Ritmo em kg/semana: reta de mínimos quadrados sobre os 28 dias até à última pesagem.
export function rate(entries, days = 28) {
  const all = weights(entries);
  if (!all.length) return null;
  const end = all.at(-1).d, w = all.filter(p => p.d >= end - days);
  if (w.length < 3 || end - w[0].d < 14) return null;
  const n = w.length, mx = w.reduce((s, p) => s + p.d, 0) / n, my = w.reduce((s, p) => s + p.v, 0) / n;
  const k = w.reduce((s, p) => s + (p.d - mx) * (p.v - my), 0) / w.reduce((s, p) => s + (p.d - mx) ** 2, 0);
  return { perWeek: k * 7, n, from: w[0].d, to: end };
}

export const bmi = (w, h) => w / (h / 100) ** 2;
export const minHealthyWeight = h => 18.5 * (h / 100) ** 2;

// Quanto do peso perdido era gordura. Só responde com 3 kg ou mais de diferença:
// abaixo disso o erro de qualquer método é maior do que a mudança.
export function lossSplit(series) {
  if (series.length < 2) return null;
  const a = series[0], b = series.at(-1), dw = b.w - a.w, dl = b.lean - a.lean, df = b.fat - a.fat;
  return { dw, dl, df, enough: dw <= -3, fatShare: dw <= -3 ? df / dw : null };
}

// ---------- Leitura de mensagens escritas como no WhatsApp ----------
const N = '(\\d{1,3}(?:[.,]\\d{1,2})?)';
const KEYS = [
  ['waist', 'cintura|barriga|umbigo|abd[oô]men'], ['neck', 'pesco[cç]o'], ['chest', 'peito|t[oó]rax'],
  ['arm', 'bra[cç]o|b[ií]ceps'], ['hip', 'anca|ancas|quadril|gl[uú]teos?'], ['thigh', 'coxa'],
];
const SEP = '\\s*(?:de|do|da|é|=|:|-)?\\s*';

export function parseLine(line, today = localToday()) {
  let s = ' ' + line.replace(/[\u200e\u200f\u202a-\u202e]/g, '').replace(/[\u00a0\u202f]/g, ' ').toLowerCase() + ' ';
  const out = {};
  let date = today, m;
  if ((m = s.match(/\b(\d{4})-(\d{2})-(\d{2})\b/))) { date = m[0]; s = s.replace(m[0], ' '); }
  else if ((m = s.match(/(?<!\d)(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?(?![\d/])/))) {
    const D = +m[1], M = +m[2];
    let Y = m[3] ? +m[3] + (m[3].length === 2 ? 2000 : 0) : +today.slice(0, 4);
    const mk = y => `${y}-${String(M).padStart(2, '0')}-${String(D).padStart(2, '0')}`;
    if (!m[3] && mk(Y) > today) Y--; // sem ano escrito, uma data futura é do ano passado
    const iso = mk(Y), t = Date.parse(iso + 'T00:00:00Z');
    if (Number.isNaN(t) || new Date(t).toISOString().slice(0, 10) !== iso) return null;
    date = iso; s = s.replace(m[0], ' ');
  } else if (/\bontem\b/.test(s)) date = isoOf(dayNum(today) - 1);
  if (date > today) return null;

  s = s.replace(/\bdia\s+\d+\b/g, ' ').replace(/\b\d{1,2}[:h]\d{2}(?::\d{2})?\b/g, ' ');
  for (const [k, words] of KEYS) {
    const r = new RegExp(`(?:${words})${SEP}${N}(?:\\s*cm)?`);
    if ((m = s.match(r))) { out[k] = num(m[1]); s = s.replace(m[0], ' '); }
  }
  const src = /\bde?xa\b/.test(s) ? 'dxa' : 'bia';
  if ((m = s.match(new RegExp(`(?:gordura|\\bbf\\b)${SEP}${N}\\s*%?`)) || s.match(new RegExp(`${N}\\s*%`)))) { out[src] = num(m[1]); s = s.replace(m[0], ' '); }
  // o peso é o número com "kg" ou, sem isso, o primeiro número plausível
  const c = [...s.matchAll(/(?<![\d.,])([−+-]?)(\d{2,3}(?:[.,]\d{1,2})?)(?![\d]|[.,]\d)(\s*kg)?/g)]
    .map(x => ({ v: num(x[2]), kg: !!x[3], signed: !!x[1] })).filter(x => !x.signed && inLimits('weight', x.v));
  const w = c.find(x => x.kg) || c[0];
  if (w) out.weight = w.v;
  for (const k of Object.keys(out)) if (!inLimits(k, out[k])) return null;
  return Object.keys(out).length ? { date, ...out } : null;
}
export function parseText(text, today = localToday()) {
  const ok = [], bad = [];
  for (const l of text.split(/\r?\n/)) if (l.trim()) { const e = parseLine(l, today); e ? ok.push(e) : /\d/.test(l) && bad.push(l.trim()); }
  return { ok, bad };
}

// ---------- Cópia de segurança ----------
export function cleanEntry(e) {
  if (!e || !/^\d{4}-\d{2}-\d{2}$/.test(e.date) || Number.isNaN(dayNum(e.date))) return null;
  const o = { date: e.date };
  for (const k of FIELDS) if (typeof e[k] === 'number' && inLimits(k, e[k])) o[k] = e[k];
  return Object.keys(o).length > 1 ? o : null;
}
export function cleanProfile(p = {}) {
  const n = (v, a, b) => (typeof v === 'number' && v >= a && v <= b ? v : null);
  return {
    name: String(p.name ?? '').slice(0, 40), mode: p.mode === 'full' ? 'full' : 'weight',
    sex: p.sex === 'f' ? 'f' : p.sex === 'm' ? 'm' : null, height: n(p.height, 120, 230),
    goal: n(p.goal, 30, 300), goalBF: n(p.goalBF, 5, 50),
    paceMin: n(p.paceMin, 0.1, 2) ?? 0.5, paceMax: n(p.paceMax, 0.1, 2) ?? 1,
  };
}
export function merge(entries, more) {
  const by = new Map(entries.map(e => [e.date, e]));
  for (const e of more) by.set(e.date, { ...by.get(e.date), ...e });
  return sorted([...by.values()]);
}
export function toCSV(entries, profile) {
  const c = v => (v == null ? '' : String(Math.round(v * 10) / 10).replace('.', ','));
  const head = ['Data', 'Peso (kg)', 'Pescoço (cm)', 'Peito (cm)', 'Braço (cm)', 'Cintura (cm)', 'Anca (cm)', 'Coxa (cm)', 'Gordura balança (%)', 'Gordura DXA (%)', 'Gordura fita (%)'];
  return '\ufeff' + [head, ...sorted(entries).map(e => [e.date.split('-').reverse().join('/'), ...FIELDS.map(k => c(e[k])), c(tapeBF({ ...profile, ...e }))])].map(r => r.join(';')).join('\r\n');
}
