import * as C from './calc.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const f = (v, d = 1) => v.toFixed(d).replace('.', ',').replace('-', '−');
const sg = (v, d = 1) => (Number(v.toFixed(d)) > 0 ? '+' : '') + f(Number(v.toFixed(d)), d);
const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const dm = d => { const [, m, x] = C.isoOf(d).split('-'); return `${+x} ${MES[m - 1]}`; };
const dmy = d => `${dm(d)} ${C.isoOf(d).slice(0, 4)}`;
const LABEL = { neck: 'Pescoço', chest: 'Peito', arm: 'Braço', waist: 'Cintura', hip: 'Anca', thigh: 'Coxa' };
const METHOD = { tape: 'Fita', bia: 'Balança', dxa: 'DXA' };

// ---------- Dados: ficam só neste aparelho ----------
const KEY = 'medida.v1', APP = window.Android; // APP: ligação à versão Android, que guarda num ficheiro da app
const disk = APP ? { get: () => APP.load(), set: t => { if (!APP.store(t)) throw 0; } } : { get: () => localStorage.getItem(KEY), set: t => localStorage.setItem(KEY, t) };
let S = { profile: null, entries: [], lastBackup: null, unsaved: 0 }, storageOK = true;
function load(raw) {
  S.profile = raw?.profile ? C.cleanProfile(raw.profile) : null;
  S.entries = C.merge([], (raw?.entries || []).map(C.cleanEntry).filter(Boolean));
  S.lastBackup = typeof raw?.lastBackup === 'string' ? raw.lastBackup : null;
  S.unsaved = +raw?.unsaved || 0;
}
try { load(JSON.parse(disk.get() || 'null')); } catch { storageOK = false; }
if (!S.profile && window.__PREVIEW__) load(window.__PREVIEW__);
function save() {
  try { disk.set(JSON.stringify(S)); storageOK = true; } catch { storageOK = false; }
}
let ui = { tab: 'home', range: 'all', part: 'waist', method: null };
const today = () => C.localToday(), full = () => S.profile.mode === 'full';

let undo = null, toastT;
function toast(text, back) {
  const t = $('#toast'); undo = back || null; t.textContent = '';
  const s = document.createElement('span'); s.textContent = text; t.append(s);
  if (back) { const b = document.createElement('button'); b.textContent = 'Anular'; b.onclick = () => { S.entries = undo; save(); t.hidden = true; render(); }; t.append(b); }
  t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), 9000);
}
function commit(list, text) {
  const before = S.entries; S.entries = list; S.unsaved++; save(); render();
  toast(storageOK ? text : 'Não consegui guardar no telemóvel. Exporta uma cópia em Ajustes.', before);
}

// ---------- Hoje ----------
function current() {
  const ms = C.methodsWithData(S.entries, S.profile);
  return ms.find(x => x.m === ui.method) || ms[0] || null;
}
function home() {
  const p = S.profile, w = C.weights(S.entries), now = C.dayNum(today());
  if (!w.length) return `<h1>${p.name ? `Olá, ${esc(p.name)}` : 'Começa aqui'}</h1><p style="margin-top:12px">Escreve o teu peso na barra em baixo e carrega na seta. Por exemplo: <b>82,4</b></p><p class="soft">Também podes colar várias mensagens antigas de uma vez, uma por linha.</p>`;
  const last = w.at(-1), first = w[0], prev = w.at(-2), ago = now - last.d;
  const when = ago === 0 ? 'hoje' : ago === 1 ? 'ontem' : `há ${ago} dias`;
  let h = `<div class="top"><span>${p.name ? esc(p.name) : 'Último peso'}</span><span class="soft">${dm(last.d)}, ${when}</span></div>
  <p class="big weight">${f(last.v)}<span>kg</span></p>
  <dl class="facts">${prev ? `<div><dt>desde ${dm(prev.d)}</dt><dd>${sg(last.v - prev.v)} kg</dd></div>` : ''}${w.length > 2 ? `<div><dt>desde ${dmy(first.d)}</dt><dd>${sg(last.v - first.v)} kg</dd></div>` : ''}</dl>`;
  if (full()) h += bodyBlock();
  h += goalBlock(w) + rateBlock();
  if (full()) h += waistBlock() + splitBlock();
  if (S.unsaved >= 8 || (S.unsaved && S.lastBackup && now - C.dayNum(S.lastBackup) > 30))
    h += `<section class="note"><p>Tens ${S.unsaved} alterações sem cópia de segurança. Se perderes o telemóvel, perdes os registos.</p><button class="link" data-act="backup">Guardar cópia agora</button></section>`;
  return h;
}
function bodyBlock() {
  const c = current();
  if (!c) return `<div class="body none"><div><h2>Quanto disto é músculo?</h2><p>O peso sozinho não diz. Com uma fita métrica ficas a saber em dois minutos: ${S.profile.sex === 'f' ? 'cintura, anca e pescoço' : 'cintura e pescoço'}.</p><button class="btn" data-act="measure">Tirar medidas</button></div></div>`;
  const x = c.s.at(-1), H = 270;
  const err = c.m === 'tape' ? `Estimativa pela fita. O erro típico é de ${f(C.TAPE_SEE[S.profile.sex])} pontos, cerca de ${f(x.w * C.TAPE_SEE[S.profile.sex] / 100)} kg para cada lado. O que conta é a evolução.` : c.m === 'bia' ? 'Medido por balança. Muda com a água e a comida: mede sempre à mesma hora e na mesma balança.' : 'Medido por DXA.';
  let aim = '';
  if (S.profile.goalBF && x.bf > S.profile.goalBF) aim = `<p style="margin-top:12px">Com a massa magra que tens hoje, chegas a ${f(S.profile.goalBF, 0)}% de gordura com <b>${f(x.lean / (1 - S.profile.goalBF / 100))} kg</b>.</p>`;
  return `<div class="body"><div class="f" style="height:${Math.round(H * x.bf / 100)}px"><span>Gordura ${f(x.bf)}%</span><b>${f(x.fat)} kg</b></div><div class="l" style="height:${Math.round(H * (1 - x.bf / 100))}px"><span>Massa magra</span><b>${f(x.lean)} kg</b></div></div>
  <p style="margin-top:12px"><small>${dm(x.d)}. ${err}</small></p>${aim}`;
}
// Já se chegou à meta alguma vez? A partir daí o trabalho passa a ser manter.
function phase(w) {
  const g = S.profile.goal, a = w[0].v; if (!g) return null;
  const dir = g < a ? 'lose' : g > a ? 'gain' : 'keep';
  const hit = dir === 'keep' || w.some(p => (dir === 'lose' ? p.v <= g : p.v >= g));
  return { g, dir, hit };
}
function goalBlock(w) {
  const ph = phase(w); if (!ph) return '';
  const last = w.at(-1), left = last.v - ph.g;
  if (ph.hit) {
    const off = Math.abs(left) > 2;
    return `<section><h2>${off ? `${f(Math.abs(left))} kg ${left > 0 ? 'acima' : 'abaixo'} da meta` : 'Meta mantida'}</h2><p>${off ? 'Passaste os 2 kg de margem. Volta já ao plano, enquanto é pouco.' : `Estás a menos de 2 kg dos ${f(ph.g)} kg. Agora o trabalho é manter: continua a pesar-te todas as semanas.`}</p></section>`;
  }
  const done = Math.max(0, Math.min(1, (last.v - w[0].v) / (ph.g - w[0].v)));
  let eta = '';
  if (ph.dir === 'lose') {
    const a = last.d + left / S.profile.paceMax * 7, b = last.d + left / S.profile.paceMin * 7, my = d => { const i = C.isoOf(Math.round(d)); return `${MES[+i.slice(5, 7) - 1]} ${i.slice(0, 4)}`; };
    eta = ` Ao teu ritmo alvo, chegas lá entre ${my(a)} e ${my(b)}.`;
  }
  return `<section><h2>Faltam ${f(Math.abs(left))} kg para ${f(ph.g, ph.g % 1 ? 1 : 0)} kg</h2><div class="track"><i style="width:${done * 100}%"></i></div><p>${f(done * 100, 0)}% do caminho feito.${eta}</p></section>`;
}
function rateBlock() {
  const r = C.rate(S.entries), w = C.weights(S.entries), ph = phase(w);
  if (!r) return w.length > 1 ? `<section><h2>Ritmo</h2><p class="soft">Aparece com três pesagens espalhadas por duas semanas ou mais.</p></section>` : '';
  const k = r.perWeek, per = `${sg(k, 2)} kg por semana`, src = `<p><small>Média de ${r.n} pesagens, de ${dm(r.from)} a ${dm(r.to)}.</small></p>`;
  if (!ph || ph.dir !== 'lose' || ph.hit) return `<section><h2>${per}</h2>${src}</section>`;
  const { paceMin: a, paceMax: b } = S.profile, loss = -k, hard = loss > w.at(-1).v * 0.01, max = Math.max(b * 1.6, 1.5);
  const x = v => Math.max(0, Math.min(100, v / max * 100));
  const [t, msg] = hard ? ['Depressa demais', 'Estás a perder mais de 1% do peso por semana. A este ritmo perdes também músculo. Come mais e, se a comida não explicar a descida, fala com o teu médico.']
    : loss > b + .005 ? ['Um pouco acima do alvo', 'Mais rápido não é melhor: parte do que sai pode ser músculo. Se continuar assim mais duas semanas, sobe um pouco a comida.']
    : loss >= a - .005 ? ['No ritmo certo', 'Mantém o que estás a fazer.']
    : loss > 0.05 ? ['Mais lento do que o alvo', 'Se durar duas semanas, muda uma coisa só: menos um pouco de comida ou mais passos.']
    : ['Sem descida', 'O peso não está a baixar. Vê a cintura antes de mudar o plano: pode estar a sair gordura e a entrar músculo.'];
  return `<section><h2>${t}: ${per}</h2><div class="scale" role="img" aria-label="Perda de ${f(loss, 2)} kg por semana; alvo de ${f(a)} a ${f(b)}"><i></i><i class="ok" style="left:${x(a)}%;right:${100 - x(b)}%"></i><u style="left:${x(loss)}%"></u><s style="left:${x(a)}%">${f(a)}</s><s style="left:${x(b)}%">${f(b)}</s></div><p>${msg}</p>${src}</section>`;
}
function waistBlock() {
  const s = S.entries.filter(e => e.waist), H = S.profile.height; if (!s.length || !H) return '';
  const v = s.at(-1).waist, half = H / 2, d = v - half;
  return `<section><h2>Cintura: ${f(v)} cm</h2><p>${d >= 0 ? `Faltam ${f(d + .1)} cm para ficar abaixo de metade da tua altura (${f(half)} cm), o limite recomendado para a saúde.` : `Abaixo de metade da tua altura (${f(half)} cm), o limite recomendado para a saúde.`}${s.length > 1 ? ` Mudou ${sg(v - s[0].waist)} cm desde ${dm(C.dayNum(s[0].date))}.` : ''}</p></section>`;
}
function splitBlock() {
  const c = current(), x = c && C.lossSplit(c.s); if (!x || x.dw > -1) return '';
  if (!x.enough) return `<section><h2>O que estás a perder?</h2><p class="soft">Com 3 kg de diferença entre medições, a app mostra quanto era gordura e quanto era massa magra. Antes disso o erro da medição é maior do que a mudança. Vais em ${f(-x.dw)} kg.</p></section>`;
  const g = Math.min(100, x.fatShare * 100);
  return `<section><h2>${f(g, 0)}% do que perdeste terá sido gordura</h2><p>${f(-x.df)} kg de gordura e ${x.dl < 0 ? `${f(-x.dl)} kg de massa magra` : 'nenhuma massa magra'}, em ${f(-x.dw)} kg (${METHOD[c.m].toLowerCase()}). ${g >= 75 ? 'É bom sinal para o músculo. Confirma no treino: as cargas devem manter-se.' : 'É menos de três quartos: reforça a proteína e o treino de força, e abranda a descida.'}</p></section>`;
}

// ---------- Gráficos ----------
function charts() {
  const w = C.weights(S.entries);
  if (w.length < 2) return `<h1>Gráficos</h1><p style="margin-top:12px">Aparecem a partir do segundo registo.</p>`;
  const R = { '90': '3 meses', year: 'Este ano', all: 'Tudo' };
  let h = `<h1>Gráficos</h1><div class="chips" role="group" aria-label="Período">${Object.entries(R).map(([k, v]) => `<button data-range="${k}" aria-pressed="${ui.range === k}">${v}</button>`).join('')}</div>
  <section><h2>Peso</h2><div class="chart" id="c-w"></div></section>`;
  if (full()) {
    const ms = C.methodsWithData(S.entries, S.profile), c = current();
    h += `<section><h2>Gordura e massa magra</h2>`;
    if (!c) h += `<p>Ainda não há medições. ${S.profile.sex === 'f' ? 'Cintura, anca e pescoço' : 'Cintura e pescoço'} chegam para começar.</p><button class="btn" data-act="measure">Tirar medidas</button>`;
    else {
      if (ms.length > 1) h += `<div class="chips" role="group" aria-label="Método">${ms.map(x => `<button data-method="${x.m}" aria-pressed="${x.m === c.m}">${METHOD[x.m]}</button>`).join('')}</div>`;
      h += c.s.length < 2 ? `<p>Primeira medição em ${dm(c.s[0].d)}: ${f(c.s[0].bf)}% de gordura e ${f(c.s[0].lean)} kg de massa magra. O gráfico começa na segunda.</p>`
        : `<p class="soft">Mudança em kg desde ${dm(c.s[0].d)}</p><div class="key"><span style="--c:var(--lean)">Massa magra</span><span style="--c:var(--fat)">Gordura</span></div><div class="chart" id="c-c"></div></section><section><h2>Percentagem de gordura</h2><div class="chart" id="c-b"></div>`;
    }
    h += '</section>';
    const parts = Object.keys(LABEL).filter(k => S.entries.some(e => e[k]));
    if (parts.length) {
      if (!parts.includes(ui.part)) ui.part = parts[0];
      h += `<section><h2>Medidas</h2><div class="chips" role="group" aria-label="Medida">${parts.map(k => `<button data-part="${k}" aria-pressed="${ui.part === k}">${LABEL[k]}</button>`).join('')}</div><div class="chart" id="c-p"></div></section>`;
    }
  }
  return h;
}
function drawCharts() {
  if (ui.tab !== 'charts') return;
  const now = C.dayNum(today()), from = ui.range === 'all' ? -Infinity : ui.range === 'year' ? C.dayNum(today().slice(0, 4) + '-01-01') : now - 90;
  const cut = s => s.filter(p => p.d >= from), P = S.profile;
  chart('#c-w', [{ name: 'Peso', color: 'var(--act)', pts: cut(C.weights(S.entries)) }], { unit: 'kg', ref: P.goal && { v: P.goal, label: `Meta ${f(P.goal, P.goal % 1 ? 1 : 0)}` } });
  const c = full() && current();
  if (c) {
    const o = c.s[0];
    chart('#c-c', [{ name: 'Massa magra', color: 'var(--lean)', pts: cut(c.s.map(x => ({ d: x.d, v: x.lean - o.lean }))) }, { name: 'Gordura', color: 'var(--fat)', pts: cut(c.s.map(x => ({ d: x.d, v: x.fat - o.fat }))) }], { unit: 'kg', signed: true, zero: true });
    chart('#c-b', [{ name: 'Gordura', color: 'var(--fat)', pts: cut(c.s.map(x => ({ d: x.d, v: x.bf }))) }], { unit: '%', ref: P.goalBF && { v: P.goalBF, label: `Meta ${f(P.goalBF, 0)}%` } });
  }
  chart('#c-p', [{ name: LABEL[ui.part], color: 'var(--act)', pts: cut(S.entries.filter(e => e[ui.part]).map(e => ({ d: C.dayNum(e.date), v: e[ui.part] }))) }], { unit: 'cm', ref: ui.part === 'waist' && P.height && { v: P.height / 2, label: `Metade da altura ${f(P.height / 2)}` } });
}
function chart(sel, series, { unit, ref, signed, zero }) {
  const el = $(sel); if (!el) return;
  const all = series.flatMap(s => s.pts);
  if (all.length < 1) { el.innerHTML = '<p class="soft">Sem registos neste período.</p>'; return; }
  const W = el.clientWidth, H = 230, L = 40, R = 58, T = 16, B = 28, show = v => (signed ? sg(v) : f(v));
  let lo = Math.min(...all.map(p => p.v), ...(ref ? [ref.v] : []), ...(zero ? [0] : [])), hi = Math.max(...all.map(p => p.v), ...(ref ? [ref.v] : []), ...(zero ? [0] : []));
  if (hi - lo < 2) { const m = (hi + lo) / 2; lo = m - 1; hi = m + 1; }
  const step = [.5, 1, 2, 5, 10, 20, 50].find(s => (hi - lo) / s <= 5) || 100;
  lo = Math.floor(lo / step) * step; hi = Math.ceil(hi / step) * step;
  const d0 = Math.min(...all.map(p => p.d)), d1 = Math.max(...all.map(p => p.d)), span = Math.max(d1 - d0, 1);
  const x = d => (d1 === d0 ? L + (W - L - R) / 2 : L + (d - d0) / span * (W - L - R)), y = v => T + (hi - v) / (hi - lo) * (H - T - B);
  let g = '';
  for (let v = lo; v <= hi + 1e-9; v += step) g += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--rule)"/><text x="${L - 8}" y="${y(v) + 5}" text-anchor="end">${signed && v > 0 ? '+' : ''}${f(v, step < 1 ? 1 : 0)}</text>`;
  let ticks = []; // primeiro dia de cada mês, ou as pontas se o período for curto
  for (let d = d0; d <= d1; d++) if (C.isoOf(d).endsWith('-01')) ticks.push(d);
  const every = Math.ceil(ticks.length / Math.max(2, Math.floor((W - L - R) / 52))); ticks = ticks.filter((_, i) => i % every === 0);
  if (ticks.length < 2) ticks = d1 - d0 > 6 ? [d0, d1].map(d => ({ d, t: dm(d) })) : [{ d: d1, t: dm(d1) }]; else ticks = ticks.map(d => ({ d, t: MES[+C.isoOf(d).slice(5, 7) - 1] + (C.isoOf(d).slice(5, 7) === '01' ? ` ${C.isoOf(d).slice(2, 4)}` : '') }));
  g += ticks.map(t => `<text x="${x(t.d)}" y="${H - 7}" text-anchor="middle">${t.t}</text>`).join('');
  if (ref) g += `<line x1="${L}" x2="${W - R}" y1="${y(ref.v)}" y2="${y(ref.v)}" stroke="var(--soft)" stroke-width="1.5" stroke-dasharray="6 4"/><text x="${L + 4}" y="${y(ref.v) - 7 < T + 8 ? y(ref.v) + 17 : y(ref.v) - 7}">${ref.label}</text>`;
  const ends = series.map(s => s.pts.at(-1) && y(s.pts.at(-1).v)); // afasta os dois valores finais se ficarem colados
  if (ends.length > 1 && Math.abs(ends[0] - ends[1]) < 18) { const m = (ends[0] + ends[1]) / 2, up = ends[0] <= ends[1]; ends[0] = m + (up ? -9 : 9); ends[1] = m + (up ? 9 : -9); }
  series.forEach((s, i) => {
    if (!s.pts.length) return;
    g += `<polyline fill="none" stroke="${s.color}" stroke-width="2.500" stroke-linejoin="round" stroke-linecap="round" points="${s.pts.map(p => `${x(p.d)},${y(p.v)}`).join(' ')}"/>`;
    if (s.pts.length < 40) g += s.pts.map(p => `<circle cx="${x(p.d)}" cy="${y(p.v)}" r="4" fill="${s.color}" stroke="var(--bg)" stroke-width="2"/>`).join('');
    const e = s.pts.at(-1); g += `<circle cx="${x(e.d)}" cy="${y(e.v)}" r="6" fill="${s.color}" stroke="var(--bg)" stroke-width="2"/><text class="end" x="${x(e.d) + 11}" y="${ends[i] + 5}">${show(e.v)}</text>`;
  });
  el.innerHTML = `<svg role="img" aria-label="${series.map(s => s.pts.length ? `${s.name}: de ${show(s.pts[0].v)} a ${show(s.pts.at(-1).v)} ${unit}` : '').join('; ')}. Valores completos em Registos."><g>${g}</g><line class="x" y1="${T}" y2="${H - B}" stroke="var(--ink)" visibility="hidden"/></svg><div class="tip" hidden></div>`;
  const days = [...new Set(all.map(p => p.d))].sort((a, b) => a - b), tip = $('.tip', el), cross = $('.x', el);
  const move = e => {
    const px = e.clientX - el.getBoundingClientRect().left, d = days.reduce((a, b) => (Math.abs(x(b) - px) < Math.abs(x(a) - px) ? b : a));
    tip.innerHTML = `${dmy(d)}` + series.map(s => { const p = s.pts.find(q => q.d === d); return p ? `<br><b>${show(p.v)} ${unit}</b>${series.length > 1 ? ' ' + s.name.toLowerCase() : ''}` : ''; }).join('');
    tip.hidden = false; cross.setAttribute('visibility', 'visible'); cross.setAttribute('x1', x(d)); cross.setAttribute('x2', x(d));
    tip.style.left = Math.max(0, Math.min(W - tip.offsetWidth, x(d) - tip.offsetWidth / 2)) + 'px';
  };
  el.onpointermove = el.onpointerdown = move; el.onpointerleave = () => { tip.hidden = true; cross.setAttribute('visibility', 'hidden'); };
}

// ---------- Registos ----------
function log() {
  if (!S.entries.length) return '<h1>Registos</h1><p style="margin-top:12px">Ainda não há nenhum.</p>';
  let prev = null; const rows = [];
  for (const e of S.entries) {
    const m = Object.keys(LABEL).filter(k => e[k]).map(k => `${LABEL[k].toLowerCase()} ${f(e[k])}`), bf = C.tapeBF({ ...S.profile, ...e });
    if (bf && full()) m.push(`gordura ${f(bf)}% (fita)`); if (e.bia) m.push(`gordura ${f(e.bia)}% (balança)`); if (e.dxa) m.push(`gordura ${f(e.dxa)}% (DXA)`);
    rows.push(`<li><button data-edit="${e.date}"><span>${e.date.split('-').reverse().join('/').replace(/\/20(\d\d)$/, '/$1')}</span><b>${e.weight ? f(e.weight) + ' kg' : 'Medidas'}</b><span class="soft">${e.weight && prev ? sg(e.weight - prev) : ''}</span>${m.length ? `<span class="m">${m.join(', ')}</span>` : ''}</button></li>`);
    if (e.weight) prev = e.weight;
  }
  return `<h1>Registos</h1><p class="soft" style="margin-top:8px">${S.entries.length} no total. Toca num para corrigir ou apagar.</p><ul class="log">${rows.reverse().join('')}</ul>`;
}

// ---------- Folha de medidas ----------
const cr = pts => { // curva suave por pontos (Catmull-Rom)
  const n = pts.length; let d = `M${pts[0]}`;
  for (let i = 0; i < n; i++) { const [a, b, c, e] = [pts[(i + n - 1) % n], pts[i], pts[(i + 1) % n], pts[(i + 2) % n]]; d += `C${b[0] + (c[0] - a[0]) / 6},${b[1] + (c[1] - a[1]) / 6} ${c[0] - (e[0] - b[0]) / 6},${c[1] - (e[1] - b[1]) / 6} ${c}`; }
  return d + 'Z';
};
const HALF = [[10, 50], [11, 64], [30, 73], [47, 83], [55, 104], [59, 135], [64, 165], [70, 198], [70, 214], [62, 216], [57, 200], [50, 168], [44, 136], [40, 112], [37, 138], [33, 166], [38, 196], [41, 222], [38, 262], [30, 302], [31, 332], [23, 382], [25, 398], [9, 398], [10, 380], [11, 334], [9, 304], [6, 260], [2, 226]];
const BODY = cr([...HALF.map(([x, y]) => [80 + x, y]), ...HALF.map(([x, y]) => [80 - x, y]).reverse()]);
const arc = (a, b, y, k = 4) => `M${a},${y}Q${(a + b) / 2},${y + k * 2} ${b},${y}`;
const TAPE = { neck: arc(69, 91, 58, 2), chest: arc(42, 118, 112), arm: arc(123, 139, 126, 2), waist: arc(47, 113, 167), hip: arc(40, 120, 208), thigh: arc(86, 119, 252, 3) };
const HOW = sex => ({
  neck: 'Logo abaixo da maçã de Adão, com a fita a descer ligeiramente para a frente. Ombros soltos, sem encolher.',
  chest: 'À altura dos mamilos, a passar por baixo das axilas. Braços caídos, no fim de uma expiração normal.',
  arm: 'Braço direito, a meio entre o ombro e o cotovelo, relaxado e caído ao lado do corpo.',
  waist: sex === 'f' ? 'Na parte mais estreita do tronco, entre as costelas e o umbigo. De pé, no fim de uma expiração normal, sem encolher a barriga.' : 'À altura do umbigo, com a fita direita a toda a volta. De pé, no fim de uma expiração normal, sem encolher a barriga.',
  hip: 'Na parte mais larga das ancas e nádegas, com os pés juntos.',
  thigh: 'Coxa direita, a meio entre a virilha e o joelho, com o peso nas duas pernas.',
});
function openMeasure(date = today(), editing = false) {
  const p = S.profile, e = S.entries.find(x => x.date === date) || {}, v = k => (e[k] ? f(e[k], Number.isInteger(e[k]) ? 0 : 1) : ''), D = $('#sheet'), need = p.sex === 'f' ? ['neck', 'waist', 'hip'] : ['neck', 'waist'];
  const lastOf = k => S.entries.filter(x => x[k] && x.date < date).at(-1)?.[k];
  D.innerHTML = `<form method="dialog" autocomplete="off"><h2 id="sheet-title">${editing ? 'Corrigir registo' : full() ? 'Peso e medidas' : 'Peso'}</h2>
  <div class="two"><label class="field"><span>Data</span><input type="date" id="m-date" max="${today()}" value="${date}" ${editing ? 'disabled' : ''}></label><label class="field"><span>Peso (kg)</span><input id="m-weight" inputmode="decimal" value="${v('weight')}" placeholder="${lastOf('weight') ? 'antes ' + f(lastOf('weight')) : ''}"></label></div>
  ${full() ? `<div class="fig"><svg viewBox="0 0 160 410" aria-hidden="true"><ellipse class="skin" cx="80" cy="28" rx="18" ry="23"/><path class="skin" d="${BODY}"/>${Object.entries(TAPE).map(([k, d]) => `<path class="t" data-t="${k}" d="${d}"/>`).join('')}</svg>
  <div>${Object.keys(LABEL).map(k => `<label class="cm"><span>${LABEL[k]}${lastOf(k) ? `<small>antes ${f(lastOf(k))}</small>` : ''}</span><input id="m-${k}" data-k="${k}" inputmode="decimal" value="${v(k)}"><small>cm</small></label>`).join('')}</div></div>
  <div class="note how" id="m-how"></div>
  <p id="m-live" role="status" style="margin-top:12px"></p>
  <details ${e.bia || e.dxa ? 'open' : ''}><summary>Tenho a gordura de uma balança ou DXA</summary><div class="two" style="margin-bottom:16px"><label class="field"><span>Balança (%)</span><input id="m-bia" inputmode="decimal" value="${v('bia')}"></label><label class="field"><span>DXA (%)</span><input id="m-dxa" inputmode="decimal" value="${v('dxa')}"></label></div></details>` : ''}
  <p class="err" id="m-err" role="alert" style="margin-top:12px"></p>
  <div class="row" style="margin-top:16px"><button class="btn" value="save" style="flex:1">Guardar</button><button class="btn alt" value="cancel" type="button" data-close>Fechar</button></div>
  ${editing ? '<button type="button" class="link" data-del style="margin-top:10px">Apagar este registo</button>' : ''}</form>`;
  const keys = full() ? C.FIELDS : ['weight'], how = HOW(p.sex);
  const read = () => {
    const o = { date: editing ? date : $('#m-date', D).value }, bad = [];
    for (const k of keys) { const t = $('#m-' + k, D).value.trim(); if (!t) continue; const n = C.num(t.replace(/\s*(kg|cm|%)$/i, '')); C.inLimits(k, n) ? (o[k] = n) : bad.push(k); }
    return { o, bad };
  };
  const NM = { weight: 'o peso', bia: 'a % da balança', dxa: 'a % da DXA', neck: 'o pescoço', chest: 'o peito', arm: 'o braço', waist: 'a cintura', hip: 'a anca', thigh: 'a coxa' };
  const live = () => {
    if (!full()) return;
    const { o } = read();
    $$('[data-t]', D).forEach(t => t.classList.toggle('has', !!o[t.dataset.t]));
    const miss = need.filter(k => !o[k]), bf = !miss.length && p.height && C.tapeBF({ ...p, ...o }), w = o.weight || (o.date && C.weightNear(S.entries, C.dayNum(o.date)));
    $('#m-live', D).innerHTML = !p.height || !p.sex ? 'Preenche a altura e o sexo em Ajustes para estimar a gordura.' : miss.length ? `<span class="soft">Falta ${miss.map(k => NM[k].slice(2)).join(', ').replace(/, ([^,]*)$/, ' e $1')} para estimar a gordura.</span>` : !bf ? 'Estes valores não batem certo. Confirma as medidas.' : `<b>Gordura estimada: ${f(bf)}%</b>${w ? `<br>Massa magra ${f(w * (1 - bf / 100))} kg, gordura ${f(w * bf / 100)} kg` : '<br><span class="soft">Junta o peso para saber os quilos.</span>'}`;
  };
  const focus = k => { $$('[data-t]', D).forEach(t => t.classList.toggle('on', t.dataset.t === k)); $('#m-how', D).innerHTML = `<p><b>${LABEL[k]}${need.includes(k) ? ' (conta para a gordura)' : ''}</b></p><p>${how[k]}</p>`; };
  if (full()) { $$('[data-k]', D).forEach(i => (i.onfocus = () => focus(i.dataset.k))); $$('[data-t]', D).forEach(t => (t.onclick = () => $('#m-' + t.dataset.t, D).focus())); focus('waist'); }
  $('form', D).oninput = live; live();
  $('[data-close]', D).onclick = () => D.close();
  if (editing) $('[data-del]', D).onclick = () => { D.close(); commit(S.entries.filter(x => x.date !== date), 'Registo apagado'); };
  if (!editing) $('#m-date', D).onchange = ev => { const d = ev.target.value; if (d && d <= today() && S.entries.some(x => x.date === d)) openMeasure(d, true); };
  $('form', D).onsubmit = ev => {
    ev.preventDefault(); const { o, bad } = read(), err = $('#m-err', D);
    if (!o.date || o.date > today()) return (err.textContent = 'Escolhe uma data até hoje.');
    if (bad.length) return (err.textContent = `Confirma ${bad.map(k => NM[k]).join(', ')}: o valor não parece certo.`);
    if (Object.keys(o).length < 2) return (err.textContent = 'Escreve pelo menos um valor.');
    D.close(); commit(C.merge(S.entries.filter(x => x.date !== o.date), [editing ? o : { ...e, ...o }]), 'Guardado');
  };
  if (!D.open) D.showModal();
  if (document.activeElement) document.activeElement.blur();
}

// ---------- Perfil e ajustes ----------
function profileFields(p) {
  const v = x => (x == null ? '' : f(x, Number.isInteger(x) ? 0 : 1)), on = (a, b) => (a === b ? 'checked' : '');
  return `<fieldset class="pick"><legend>O que queres registar?</legend>
  <label><input type="radio" name="mode" value="weight" ${on(p.mode, 'weight')}><span><b>Só o peso</b><small>Escreves um número e vês a evolução.</small></span></label>
  <label><input type="radio" name="mode" value="full" ${on(p.mode, 'full')}><span><b>Peso, medidas e gordura</b><small>Com a fita métrica, separa gordura de massa magra.</small></span></label></fieldset>
  <label class="field"><span>Nome (opcional)</span><input id="p-name" maxlength="40" value="${esc(p.name || '')}"></label>
  <div class="two"><label class="field"><span>Altura (cm)</span><input id="p-height" inputmode="numeric" value="${v(p.height)}"></label><label class="field"><span>Peso meta (kg)</span><input id="p-goal" inputmode="decimal" value="${v(p.goal)}" placeholder="opcional"></label></div>
  <div data-full><fieldset class="pick in"><legend>Sexo (muda a fórmula da gordura)</legend><label><input type="radio" name="sex" value="m" ${on(p.sex, 'm')}>Homem</label><label><input type="radio" name="sex" value="f" ${on(p.sex, 'f')}>Mulher</label></fieldset>
  <label class="field"><span>Gordura meta (%)</span><input id="p-goalBF" inputmode="decimal" value="${v(p.goalBF)}" placeholder="opcional"></label></div>`;
}
function readProfile(root) {
  const g = id => { const e = $('#p-' + id, root); return e && e.value.trim() ? C.num(e.value) : null; }, r = n => $(`[name=${n}]:checked`, root)?.value;
  const p = { ...(S.profile || {}), name: $('#p-name', root).value.trim(), mode: r('mode'), height: g('height'), goal: g('goal'), sex: r('sex') || null, goalBF: g('goalBF') };
  if ($('#p-paceMin', root)) { p.paceMin = g('paceMin'); p.paceMax = g('paceMax'); }
  let err = '';
  if (!p.mode) err = 'Escolhe o que queres registar.';
  else if (p.height !== null && !(p.height >= 120 && p.height <= 230)) err = 'Escreve a altura em centímetros, por exemplo 175.';
  else if (p.mode === 'full' && (!p.height || !p.sex)) err = 'Para estimar a gordura faltam a altura e o sexo.';
  else if (p.goal !== null && !(p.goal >= 30 && p.goal <= 300)) err = 'Confirma o peso meta.';
  else if (p.goal !== null && !p.height) err = 'Junta a altura, para a app confirmar que a meta é saudável.';
  else if (p.goal !== null && p.goal < C.minHealthyWeight(p.height)) err = `Para a tua altura, abaixo de ${f(C.minHealthyWeight(p.height))} kg é peso a menos. Escolhe uma meta acima disso.`;
  else if (p.mode === 'full' && p.goalBF !== null && !(p.goalBF >= (p.sex === 'f' ? 18 : 10) && p.goalBF <= 50)) err = `Escolhe uma gordura meta de ${p.sex === 'f' ? 18 : 10}% ou mais.`;
  else if ('paceMin' in p && S.profile && $('#p-paceMin', root) && !(p.paceMin >= .1 && p.paceMax > p.paceMin && p.paceMax <= 1.5)) err = 'O ritmo alvo vai de 0,1 a 1,5 kg por semana, do menor para o maior.';
  return { p: err ? null : C.cleanProfile(p), err };
}
const syncMode = root => { const x = $('[data-full]', root); if (x) x.hidden = $('[name=mode]:checked', root)?.value !== 'full'; };
function welcome() {
  return `<h1>Regista como numa mensagem</h1><p style="margin:12px 0 0">Escreves o peso, a app guarda e faz os gráficos. Os dados ficam só neste telemóvel.</p>
  <form id="start" autocomplete="off">${profileFields({})}
  <label class="field"><span>Já tens registos? Cola-os aqui</span><textarea id="p-old" rows="4" placeholder="11/09 82,9&#10;18/09 82,1"></textarea><small>Uma mensagem por linha, com a data. Aceita texto copiado do WhatsApp.</small></label>
  <p class="err" id="p-err" role="alert" style="margin-top:12px"></p><button class="btn wide" style="margin-top:16px">Começar</button></form>
  <p style="margin-top:16px"><button class="link" data-act="import">Abrir uma cópia de segurança</button></p><p><small>Para adultos. Não serve para a gravidez, nem substitui o médico.</small></p>`;
}
function settings() {
  const p = S.profile, v = x => f(x);
  return `<h1>Ajustes</h1><form id="prefs" autocomplete="off">${profileFields(p)}
  <div class="two"><label class="field"><span>Ritmo mínimo</span><input id="p-paceMin" inputmode="decimal" value="${v(p.paceMin)}"></label><label class="field"><span>Ritmo máximo</span><input id="p-paceMax" inputmode="decimal" value="${v(p.paceMax)}"></label></div><p><small>Quilos a perder por semana.</small></p>
  <p class="err" id="p-err" role="alert"></p><button class="btn wide">Guardar ajustes</button></form>
  <section><h2>Os teus dados</h2><p>${S.entries.length} registos, guardados só neste aparelho. ${S.lastBackup ? `Última cópia em ${dmy(C.dayNum(S.lastBackup))}.` : 'Ainda não fizeste nenhuma cópia.'}</p>
  <div class="row"><button class="btn" data-act="backup">Guardar cópia</button><button class="btn alt" data-act="csv">Exportar para Excel</button><button class="btn alt" data-act="import">Abrir cópia</button></div></section>
  <section><h2>Como são feitas as contas</h2>
  <details><summary>Gordura pela fita</summary><p>Fórmula da marinha dos EUA (Hodgdon e Beckett), com a altura e os perímetros. Homens: cintura e pescoço. Mulheres: cintura, anca e pescoço. O erro-padrão publicado é de cerca de 3,5 pontos percentuais, por isso serve para ver a evolução, não para afirmar um valor exato.</p></details>
  <details><summary>Massa magra</summary><p>É o peso menos a gordura. Inclui músculo, água, ossos e órgãos, por isso pode mudar um ou dois quilos só com a água. Se a medição não tiver peso no mesmo dia, usa-se o mais próximo, até 7 dias.</p></details>
  <details><summary>Fita, balança e DXA</summary><p>Cada método tem o seu próprio gráfico e nunca se misturam: aparelhos diferentes dão valores diferentes à mesma pessoa, no mesmo dia.</p></details>
  <details><summary>Ritmo por semana</summary><p>Reta de tendência sobre as pesagens dos últimos 28 dias, para um dia mau não decidir por ti.</p></details>
  <details><summary>Cintura e altura</summary><p>O NICE, do Reino Unido, recomenda manter a cintura abaixo de metade da altura. O NICE mede entre a última costela e a anca; aqui, nos homens, mede-se no umbigo, por isso o valor é aproximado.</p></details></section>
  <section><button class="link" data-act="wipe">Apagar tudo deste aparelho</button></section>`;
}

async function give(name, text, type) {
  if (APP) return new Promise(done => { window.appExported = done; APP.export(name, text, type); });
  const file = new File([text], name, { type });
  try { if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); return true; } } catch (e) { if (e.name === 'AbortError') return false; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5e3); return true;
}
let wipeArmed = 0;
const ACT = {
  measure: () => openMeasure(),
  import: () => $('#file').click(),
  csv: () => give(`medida-${today()}.csv`, C.toCSV(S.entries, S.profile), 'text/csv'),
  async backup() { if (await give(`medida-copia-${today()}.json`, JSON.stringify({ app: 'medida', v: 1, profile: S.profile, entries: S.entries }, null, 1), 'application/json')) { S.lastBackup = today(); S.unsaved = 0; save(); render(); } },
  wipe(b) {
    if (Date.now() - wipeArmed > 6e3) { wipeArmed = Date.now(); b.textContent = 'Toca outra vez para apagar tudo. Não dá para recuperar.'; return; }
    S = { profile: null, entries: [], lastBackup: null, unsaved: 0 }; save(); ui.tab = 'home'; render();
  },
};
$('#file').onchange = async ev => {
  const file = ev.target.files[0]; ev.target.value = ''; if (!file) return;
  try {
    const j = JSON.parse(await file.text()); if (j.app !== 'medida') throw 0;
    const more = (j.entries || []).map(C.cleanEntry).filter(Boolean), before = S.entries;
    S.profile = C.cleanProfile(j.profile); S.entries = C.merge(S.entries, more); save(); ui.tab = 'home'; render(); toast(`${more.length} registos abertos`, before);
  } catch { toast('Este ficheiro não é uma cópia da app.'); }
};

// ---------- Ligações ----------
function render() {
  const on = !!S.profile, t = ui.tab, V = $('#view');
  $('#tabs').hidden = !on; $('#composer').hidden = !on || t !== 'home';
  V.classList.toggle('plain', !on || t !== 'home');
  V.innerHTML = !on ? welcome() : { home, charts, log, settings }[t]();
  $$('#tabs button').forEach(b => (b.dataset.tab === t ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
  if (on) { $('#msg').placeholder = full() ? '82,4 cintura 90' : '82,4'; $('#msg').inputMode = full() ? 'text' : 'decimal'; }
  syncMode(V); drawCharts();
}
$('#tabs').onclick = e => { const t = e.target.closest('[data-tab]')?.dataset.tab; if (t) { ui.tab = t; $('#toast').hidden = true; render(); scrollTo(0, 0); } };
$('#open-measure').onclick = () => openMeasure();
$('#view').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.act) ACT[d.act](b); else if (d.edit) openMeasure(d.edit, true);
  else if (d.range) { ui.range = d.range; render(); } else if (d.method) { ui.method = d.method; render(); } else if (d.part) { ui.part = d.part; render(); }
};
$('#view').onchange = e => { if (e.target.name === 'mode') syncMode($('#view')); };
$('#view').onsubmit = e => {
  e.preventDefault(); const V = $('#view'), { p, err } = readProfile(V); $('#p-err').textContent = err; if (err) return;
  if (e.target.id === 'start') {
    const { ok, bad } = C.parseText($('#p-old').value);
    if (bad.length) return ($('#p-err').textContent = `Não percebi ${bad.length === 1 ? 'esta linha' : `${bad.length} linhas. A primeira`}: "${bad[0].slice(0, 60)}"`);
    S.profile = p; S.entries = C.merge([], ok); S.unsaved = ok.length ? 1 : 0; save(); navigator.storage?.persist?.(); render(); scrollTo(0, 0);
    if (ok.length) toast(`${S.entries.length} dias registados`);
  } else { S.profile = p; save(); render(); toast('Ajustes guardados'); }
};
const msg = $('#msg');
msg.oninput = () => { msg.style.height = '48px'; msg.style.height = Math.min(132, msg.scrollHeight) + 'px'; $('#composer-msg').textContent = ''; };
msg.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('#composer').requestSubmit(); } };
msg.addEventListener('beforeinput', e => { if (e.inputType === 'insertLineBreak') { e.preventDefault(); $('#composer').requestSubmit(); } }); // teclados Android
$('#composer').onsubmit = e => {
  e.preventDefault(); const text = msg.value.trim(); if (!text) return msg.focus();
  const { ok, bad } = C.parseText(text);
  if (!ok.length || bad.length) return ($('#composer-msg').textContent = bad.length && ok.length ? `Não percebi: "${bad[0].slice(0, 50)}". Corrige ou apaga essa linha.` : `Não encontrei um valor. Escreve, por exemplo: 82,4${full() ? ' cintura 90' : ''}`);
  const w = C.weights(S.entries).at(-1), a = ok[0], jump = ok.length === 1 && a.weight && w && Math.abs(C.dayNum(a.date) - w.d) <= 10 && Math.abs(a.weight - w.v) > 4;
  const bits = [a.weight && `${f(a.weight)} kg`, ...Object.keys(LABEL).filter(k => a[k]).map(k => `${LABEL[k].toLowerCase()} ${f(a[k])}`), a.bia && `gordura ${f(a.bia)}%`, a.dxa && `DXA ${f(a.dxa)}%`].filter(Boolean).join(', ');
  msg.value = ''; msg.style.height = '48px'; msg.blur();
  commit(C.merge(S.entries, ok), ok.length > 1 ? `${ok.length} registos guardados` : jump ? `${bits}: ${sg(a.weight - w.v)} kg face ao último. Está certo?` : `Guardado: ${bits}, ${dm(C.dayNum(a.date))}`);
  scrollTo(0, 0);
};
let rw; new ResizeObserver(() => { if (rw !== innerWidth) { rw = innerWidth; drawCharts(); } }).observe(document.body);
document.addEventListener('visibilitychange', () => { if (!document.hidden && !$('#sheet').open && ui.tab === 'home' && S.profile && !msg.value) render(); });
render();
window.appBack = () => { // botão de voltar do Android
  if ($('#sheet').open) { $('#sheet').close(); return true; }
  if (S.profile && ui.tab !== 'home') { ui.tab = 'home'; render(); scrollTo(0, 0); return true; }
  return false;
};
if (!APP && 'serviceWorker' in navigator && !window.__PREVIEW__ && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
