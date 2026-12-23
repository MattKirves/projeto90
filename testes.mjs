// node testes.mjs
import assert from 'node:assert/strict';
import * as C from './calc.js';
const T = '2027-01-15', near = (a, b, e = 0.05) => assert.ok(Math.abs(a - b) <= e, `${a} ≠ ${b}`);
const p = (l, t = T) => C.parseLine(l, t);

// a versão em densidade (cm) da mesma equação tem de dar o mesmo
const dens = (w, n, h) => 495 / (1.0324 - 0.19077 * Math.log10(w - n) + 0.15456 * Math.log10(h)) - 450;
for (const [w, n, h] of [[100, 40, 183], [90, 39, 175], [85, 38, 170]]) near(C.tapeBF({ sex: 'm', height: h, neck: n, waist: w }), dens(w, n, h), 0.3);
const densF = (w, q, n, h) => 495 / (1.29579 - 0.35004 * Math.log10(w + q - n) + 0.221 * Math.log10(h)) - 450;
near(C.tapeBF({ sex: 'f', height: 165, neck: 32, waist: 75, hip: 100 }), densF(75, 100, 32, 165), 0.5);
assert.equal(C.tapeBF({ sex: 'm', height: 180, neck: 40 }), null);
assert.equal(C.tapeBF({ sex: 'f', height: 165, neck: 32, waist: 75 }), null);

// mensagens
assert.deepEqual(p('94,2'), { date: T, weight: 94.2 });
assert.deepEqual(p('94.2 kg ontem'), { date: '2027-01-14', weight: 94.2 });
assert.deepEqual(p('Dia 1 [11/09, 07:42] Ana Silva: 80,9'), { date: '2026-09-11', weight: 80.9 });
assert.deepEqual(p('11/09/2026, 07:42 - Ana: 80,9'), { date: '2026-09-11', weight: 80.9 });
assert.deepEqual(p('[11/09/26, 07:42:10] Ana: 80,9'), { date: '2026-09-11', weight: 80.9 });
assert.deepEqual(p('Dia 08 18/09 80,5 kg −0,4 kg'), { date: '2026-09-18', weight: 80.5 });
assert.deepEqual(p('Dia 50 30/10 100,0 kg −1,6 kg'), { date: '2026-10-30', weight: 100 });
assert.deepEqual(p('94,2 cintura 98 pescoço 40,5'), { date: T, weight: 94.2, waist: 98, neck: 40.5 });
assert.deepEqual(p('Cintura: 98cm, braço 38 coxa 60'), { date: T, waist: 98, arm: 38, thigh: 60 });
assert.deepEqual(p('peso 94 gordura 22,5%'), { date: T, weight: 94, bia: 22.5 });
assert.deepEqual(p('94,2 22%'), { date: T, weight: 94.2, bia: 22 });
assert.deepEqual(p('dxa 94 gordura 24'), { date: T, weight: 94, dxa: 24 });
for (const b of ['bom dia', '942', '31/02 90', 'cintura 980', '20/01/2028 90']) assert.equal(p(b), null, b);
assert.equal(C.parseText('bom dia\n94,2\n942', T).bad.length, 1);

// ritmo, composição, partilha da perda
const line = [0, 7, 14, 21, 28].map(i => ({ date: C.isoOf(C.dayNum('2027-01-01') + i), weight: 90 - i / 7 * 0.6 }));
near(C.rate(line).perWeek, -0.6, 1e-9);
assert.equal(C.rate(line.slice(0, 2)), null);
const s = C.composition([{ date: '2027-01-01', weight: 100, bia: 30 }, { date: '2027-03-01', weight: 95, bia: 27 }], {}, 'bia');
const L = C.lossSplit(s); near(L.df, -4.35, 1e-9); near(L.dl, -0.65, 1e-9); near(L.fatShare, 0.87, 1e-9);
assert.equal(C.composition([{ date: '2027-01-01', weight: 100 }, { date: '2027-01-20', bia: 30 }], {}, 'bia').length, 0);
// cópia de segurança
assert.equal(C.cleanEntry({ date: '2027-01-01', weight: '<b>' }), null);
assert.deepEqual(C.merge([{ date: T, weight: 90 }], [{ date: T, waist: 95 }]), [{ date: T, weight: 90, waist: 95 }]);
assert.equal(C.weights(C.merge([], line)).length, 5);
console.log('tudo certo');
