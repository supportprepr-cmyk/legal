'use strict';
// ---------- 絵（影絵）
// 2026-12-08 オーナー「次は画像を作って」→ 影絵を私が描く。出す場所は、外の6か所と街の中・敵と主の影・題名と結末・水辺の職の人影。
// 絵はすべてこのファイルで SVG の文字として描く（外の画像は使わない）。ほかの作品の絵は写さない。
// 決まり：空はくすんだ色、物は黒い影、灯と火だけが色を持つ。文字が上に重なるので、上のほうは暗く、物は下に置く。
const ART = (() => {
  const W = 480, HT = 220;
  const INK = '#070605';
  const LIT = '#e2ad62';
  const RED = '#d8553c';
  const GOLD = '#e6c27a';
  const PALE = '#cfd2cc';
  let uid = 0, GLOW = '', EMBER = '';

  const r1 = (v) => Math.round(v * 10) / 10;
  const pt = (q) => `${r1(q[0])} ${r1(q[1])}`;
  function rng(seed) {
    let s = (seed * 2654435761) >>> 0 || 1;
    return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  }
  const stop = ([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a == null ? '' : ` stop-opacity="${a}"`}/>`;
  // 1枚の絵。グラデーションは defs にためて、id は絵ごとに変える
  function Pic(view) {
    const defs = [], parts = [];
    const p = {
      add(...s) { parts.push(...s); return p; },
      lin(stops, x2 = 0, y2 = 1) {
        const id = `ag${++uid}`;
        defs.push(`<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops.map(stop).join('')}</linearGradient>`);
        return `url(#${id})`;
      },
      rad(stops) {
        const id = `ag${++uid}`;
        defs.push(`<radialGradient id="${id}">${stops.map(stop).join('')}</radialGradient>`);
        return `url(#${id})`;
      },
      svg(par) {
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view}" preserveAspectRatio="${par}" aria-hidden="true" focusable="false"><defs>${defs.join('')}</defs>${parts.join('')}</svg>`;
      },
    };
    GLOW = p.rad([[0, LIT, 0.55], [0.35, LIT, 0.2], [1, LIT, 0]]);
    EMBER = p.rad([[0, '#e0622f', 0.6], [0.4, '#c2401f', 0.22], [1, '#c2401f', 0]]);
    return p;
  }

  // ---------- 形
  const op = (o) => (o == null ? '' : ` opacity="${o}"`);
  const path = (d, f = INK, o) => `<path d="${d}" fill="${f}"${op(o)}/>`;
  const poly = (ps, f = INK, o) => `<polygon points="${ps.map((q) => `${r1(q[0])},${r1(q[1])}`).join(' ')}" fill="${f}"${op(o)}/>`;
  const rect = (x, y, w, h, f = INK, o) => `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" fill="${f}"${op(o)}/>`;
  const circ = (x, y, r, f = INK, o) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="${f}"${op(o)}/>`;
  const ell = (x, y, rx, ry, f = INK, o, rot) => `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(rx)}" ry="${r1(ry)}" fill="${f}"${op(o)}${rot ? ` transform="rotate(${rot} ${r1(x)} ${r1(y)})"` : ''}/>`;
  const line = (ps, w, c = INK, o) => `<path d="M${ps.map(pt).join('L')}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${op(o)}/>`;
  const stroke = (d, w, c = INK, o) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${op(o)}/>`;
  const ring = (x, y, r, w, c = INK, o) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="none" stroke="${c}" stroke-width="${w}"${op(o)}/>`;
  const g = (inner, tr, o) => `<g${tr ? ` transform="${tr}"` : ''}${op(o)}>${inner}</g>`;
  const glow = (x, y, r, o = 1) => circ(x, y, r, GLOW, o);
  const ember = (x, y, r, o = 1) => circ(x, y, r, EMBER, o);
  const mirror = (s) => g(s, 'translate(120 0) scale(-1 1)');
  // 人影などを、足元 (x, y) に高さ k 倍で置く（元の絵は 120×120、足は y=116 あたり）
  const at = (s, x, y, k, o) => g(s, `translate(${r1(x - 60 * k)} ${r1(y - 116 * k)}) scale(${k})`, o);

  // ---------- 景色の部品
  const sky = (p, stops) => rect(-40, -10, W + 80, HT + 20, p.lin(stops));
  const band = (p, y, h, c, a) => rect(-40, y, W + 80, h, p.lin([[0, c, 0], [0.5, c, a], [1, c, 0]]));
  function wave(r, amp) {
    const ph = [r() * 6.3, r() * 6.3, r() * 6.3], k = [0.009 + r() * 0.006, 0.024 + r() * 0.01, 0.055 + r() * 0.02];
    return (x) => amp * (0.55 * Math.sin(x * k[0] + ph[0]) + 0.3 * Math.sin(x * k[1] + ph[1]) + 0.15 * Math.sin(x * k[2] + ph[2]));
  }
  // なだらかな地面。返すのは図形 s と、x での地面の高さ hy
  function land(r, y0, amp, f = INK, o) {
    const w = wave(r, amp), hy = (x) => y0 - w(x);
    let d = `M-40 ${HT + 10}`;
    for (let x = -40; x <= W + 40; x += 6) d += `L${x} ${r1(hy(x))}`;
    return { s: path(`${d}L${W + 40} ${HT + 10}Z`, f, o), hy };
  }
  function peaks(r, y0, amp, n, f = INK, o, x0 = -40, x1 = W + 40) {
    const ps = [[x0, HT + 10], [x0, y0 - amp * 0.2]], w = (x1 - x0) / n;
    for (let i = 0; i < n; i++) {
      const x = x0 + w * i, top = y0 - amp * (0.5 + r() * 0.5), px = x + w * (0.35 + r() * 0.3);
      ps.push([x + w * 0.16, y0 - amp * (0.12 + r() * 0.2)], [px - w * 0.14, top + amp * (0.12 + 0.2 * r())], [px - w * 0.05, top + amp * 0.05 * r()], [px, top],
        [px + w * 0.08, top + amp * (0.08 + 0.12 * r())], [px + w * 0.2, top + amp * (0.2 + 0.2 * r())], [x + w, y0 - amp * (0.1 + r() * 0.25)]);
    }
    ps.push([x1, HT + 10]);
    return poly(ps, f, o);
  }
  function pine(x, y, h, f = INK) {
    let s = rect(x - h * 0.03, y - h * 0.2, h * 0.06, h * 0.22, f);
    for (let i = 0; i < 4; i++) {
      const b = y - h * (0.12 + i * 0.21), w = h * (0.3 - i * 0.055);
      s += poly([[x - w, b], [x - w * 0.15, b - h * (0.3 - i * 0.02)], [x, b - h * (0.34 - i * 0.02)], [x + w * 0.15, b - h * (0.3 - i * 0.02)], [x + w, b]], f);
    }
    return s;
  }
  function bare(r, x, y, len, ang, w, depth, c = INK) {
    const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
    let s = line([[x, y], [x2, y2]], w, c);
    if (depth > 0) {
      const n = r() < 0.35 ? 3 : 2;
      for (let i = 0; i < n; i++) s += bare(r, x2, y2, len * (0.6 + r() * 0.2), ang + (i - (n - 1) / 2) * 0.62 + (r() - 0.5) * 0.5, Math.max(0.6, w * 0.64), depth - 1, c);
    }
    return s;
  }
  function oak(r, x, y, h, f = INK) {
    let s = line([[x, y], [x + (r() - 0.5) * h * 0.1, y - h * 0.55]], h * 0.08, f);
    for (let i = 0; i < 8; i++) s += circ(x + (r() - 0.5) * h * 0.55, y - h * (0.62 + r() * 0.28), h * (0.13 + r() * 0.09), f);
    return s;
  }
  const win = (cx, cy, w, o = 0.85) => glow(cx, cy, w * 2.8, 0.75) + rect(cx - w / 2, cy - w * 0.65, w, w * 1.3, LIT, o);
  // 家：屋根と煙突、ともった窓（lit は窓がともっている割合）
  function house(r, x, y, w, h, f = INK, lit = 0.35, roofK = 0.42) {
    const rh = w * roofK;
    let s = rect(x, y - h, w, h + 40, f) + poly([[x - 2.5, y - h + 0.5], [x + w / 2, y - h - rh], [x + w + 2.5, y - h + 0.5]], f);
    if (r() < 0.45) s += rect(x + w * 0.68, y - h - rh * 0.85, w * 0.11, rh * 0.6, f);
    const nx = Math.max(1, Math.round(w / 15)), ny = Math.max(1, Math.round(h / 17));
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
      if (r() < lit) s += win(x + (i + 0.5) * w / nx, y - h + (j + 0.45) * h / ny, Math.min(4.2, (w / nx) * 0.38));
    }
    return s;
  }
  function stars(r, n, ymax, o = 0.55) {
    let s = '';
    for (let i = 0; i < n; i++) s += circ(r() * W, r() * ymax, 0.35 + r() * 0.6, '#d9d3c3', r1(o * (0.35 + r() * 0.65)));
    return s;
  }
  function reeds(r, x0, x1, y, n, h = 22, c = INK) {
    let s = '';
    for (let i = 0; i < n; i++) {
      const x = x0 + r() * (x1 - x0), hh = h * (0.5 + r() * 0.7), b = (r() - 0.4) * 8;
      s += stroke(`M${r1(x)} ${y}Q${r1(x + b * 0.3)} ${r1(y - hh * 0.6)} ${r1(x + b)} ${r1(y - hh)}`, r1(1 + r() * 0.8), c);
      if (r() < 0.3) s += ell(x + b, y - hh - 2, 1.4, 4.2, c);
    }
    return s;
  }
  function grass(r, x0, x1, y, n, h, c = INK, lean = 4) {
    let s = '';
    for (let i = 0; i < n; i++) {
      const x = x0 + r() * (x1 - x0), hh = h * (0.4 + r() * 0.8);
      s += stroke(`M${r1(x)} ${r1(y + 3)}Q${r1(x + lean * 0.4)} ${r1(y - hh * 0.5)} ${r1(x + lean + r() * 3)} ${r1(y - hh)}`, r1(0.9 + r() * 0.9), c);
    }
    return s;
  }
  // 鎖：p0 から p1 へ、たるみ sag で輪を並べる
  function chain(p0, p1, sag, size, c = INK, w = 1.6) {
    let s = '';
    const L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), n = Math.max(2, Math.floor(L / (size * 1.5)));
    const at2 = (t) => [p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t + sag * 4 * t * (1 - t)];
    for (let i = 0; i <= n; i++) {
      const t = i / n, [x, y] = at2(t), [x2, y2] = at2(t + 0.01);
      const ang = (Math.atan2(y2 - y, x2 - x) * 180) / Math.PI;
      s += `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(size)}" ry="${r1(i % 2 ? size * 0.2 : size * 0.52)}" fill="none" stroke="${c}" stroke-width="${w}" transform="rotate(${r1(ang)} ${r1(x)} ${r1(y)})"/>`;
    }
    return s;
  }
  const stone = (x, y, w, h, f = INK) => path(`M${r1(x - w / 2)} ${r1(y)}V${r1(y - h + w / 2)}A${r1(w / 2)} ${r1(w / 2)} 0 0 1 ${r1(x + w / 2)} ${r1(y - h + w / 2)}V${r1(y)}Z`, f);
  function flame(x, y, s) {
    return glow(x, y - s, s * 5, 0.9) + path(`M${r1(x - s)} ${r1(y)}Q${r1(x - s * 1.1)} ${r1(y - s * 1.4)} ${r1(x)} ${r1(y - s * 2.6)}Q${r1(x + s * 1.1)} ${r1(y - s * 1.4)} ${r1(x + s)} ${r1(y)}Z`, LIT, 0.95);
  }

  // ---------- 人の形（関節の位置で決める）
  const STAND = { head: [60, 21], neck: [60, 30], hip: [60, 65], le: [47, 48], lh: [45, 66], re: [73, 48], rh: [75, 66], lk: [55, 91], lf: [53, 116], rk: [65, 91], rf: [67, 116] };
  const pose = (o) => Object.assign({}, STAND, o);
  function body(j, o = {}) {
    const c = o.c || INK, sw = o.sw ?? 21, hw = o.hw ?? 15, lw = o.lw ?? 7.5, aw = o.aw ?? 5.6, hr = o.hr ?? 7.6;
    const [nx, ny] = j.neck, [hx, hy] = j.hip;
    let s = '';
    if (!o.noLegs) {
      s += line([[hx - hw * 0.27, hy], j.lk, j.lf], lw, c) + line([[hx + hw * 0.27, hy], j.rk, j.rf], lw, c)
        + ell(j.lf[0] - 2, j.lf[1], 4.6, 2.3, c) + ell(j.rf[0] + 2, j.rf[1], 4.6, 2.3, c);
    }
    s += path(`M${r1(nx - sw / 2)} ${r1(ny + 4)}Q${r1(nx)} ${r1(ny - 1)} ${r1(nx + sw / 2)} ${r1(ny + 4)}L${r1(hx + hw / 2)} ${r1(hy + 3)}L${r1(hx - hw / 2)} ${r1(hy + 3)}Z`, c);
    s += line([[nx - sw / 2 + aw * 0.4, ny + 5], j.le, j.lh], aw, c) + line([[nx + sw / 2 - aw * 0.4, ny + 5], j.re, j.rh], aw, c);
    if (!o.noHead) s += line([[nx, ny + 2], [j.head[0], j.head[1] + hr * 0.5]], hr * 0.75, c) + circ(j.head[0], j.head[1], hr, c);
    return s;
  }
  // 長い衣（hem が裾の高さ、wide が裾の半分の幅。ragged なら裾がぎざぎざ）
  function robe(j, hem, wide, c = INK, ragged = 0) {
    const [nx, ny] = j.neck;
    let d = `M${r1(nx - 10)} ${r1(ny + 2)}Q${r1(nx)} ${r1(ny - 2)} ${r1(nx + 10)} ${r1(ny + 2)}L${r1(nx + wide)} ${hem}`;
    if (ragged) {
      const n = 8, st = (2 * wide) / n;
      for (let i = 1; i <= n; i++) { const x = nx + wide - st * i; d += `L${r1(x + st * 0.5)} ${r1(hem - ragged * (0.5 + (i % 3) * 0.25))}L${r1(x)} ${hem}`; }
    } else d += `L${r1(nx - wide)} ${hem}`;
    return path(`${d}Z`, c);
  }
  function hood(j, c = INK, tip = 3) {
    const [x, y] = j.head;
    return path(`M${r1(x - 10)} ${r1(y + 9)}Q${r1(x - 12)} ${r1(y - 8)} ${r1(x + tip)} ${r1(y - 14)}Q${r1(x + 12)} ${r1(y - 6)} ${r1(x + 10)} ${r1(y + 9)}Z`, c);
  }
  const hat = (x, y, bw, ch) => ell(x, y, bw, 2.2) + path(`M${r1(x - 7)} ${r1(y)}Q${r1(x - 6)} ${r1(y - ch)} ${r1(x)} ${r1(y - ch)}Q${r1(x + 6)} ${r1(y - ch)} ${r1(x + 7)} ${r1(y)}Z`);
  function sword(x1, y1, x2, y2, c = INK, w = 2.4) {
    const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, gx = x1 + ux * 4, gy = y1 + uy * 4;
    return line([[x1 - ux * 4, y1 - uy * 4], [x2, y2]], w, c) + line([[gx - uy * 5, gy + ux * 5], [gx + uy * 5, gy - ux * 5]], 2.2, c);
  }
  const staff = (x1, y1, x2, y2, w = 2.4) => line([[x1, y1], [x2, y2]], w);
  const bow = (x, y, h) => stroke(`M${x} ${r1(y - h / 2)}Q${r1(x - h * 0.42)} ${y} ${x} ${r1(y + h / 2)}`, 2.4) + line([[x, y - h / 2], [x, y + h / 2]], 0.7);
  const shield = (x, y, w, h) => path(`M${r1(x - w / 2)} ${r1(y - h / 2)}H${r1(x + w / 2)}V${r1(y + h * 0.2)}Q${r1(x + w / 2)} ${r1(y + h * 0.42)} ${x} ${r1(y + h / 2)}Q${r1(x - w / 2)} ${r1(y + h * 0.42)} ${r1(x - w / 2)} ${r1(y + h * 0.2)}Z`);
  const lantern = (x, y) => glow(x, y + 4, 18, 0.95) + line([[x, y - 4], [x, y]], 1) + rect(x - 3, y, 6, 8) + rect(x - 1.8, y + 1.5, 3.6, 5, LIT, 0.95);
  const bell = (x, y, s, c = INK) => path(`M${r1(x - s)} ${r1(y + s * 1.2)}Q${r1(x - s)} ${r1(y - s * 0.9)} ${x} ${r1(y - s)}Q${r1(x + s)} ${r1(y - s * 0.9)} ${r1(x + s)} ${r1(y + s * 1.2)}Z`, c) + circ(x, y + s * 1.35, s * 0.3, c);
  const eyes = (ps, r = 1.3, c = RED) => ps.map(([x, y]) => circ(x, y, r * 2.8, c, 0.16) + circ(x, y, r, c)).join('');
  const balance = (x, y) => line([[x, y], [x, y - 12]], 1.4) + line([[x - 10, y - 12], [x + 10, y - 12]], 1.4)
    + line([[x - 10, y - 12], [x - 13, y - 4]], 0.6) + line([[x - 10, y - 12], [x - 7, y - 4]], 0.6) + line([[x + 10, y - 12], [x + 7, y - 4]], 0.6) + line([[x + 10, y - 12], [x + 13, y - 4]], 0.6)
    + path(`M${x - 15} ${y - 4}Q${x - 10} ${y + 1} ${x - 5} ${y - 4}Z`) + path(`M${x + 5} ${y - 4}Q${x + 10} ${y + 1} ${x + 15} ${y - 4}Z`);

  // ---------- 職の人影（水辺で選ぶ職）
  const JOBF = {
    mushoku: () => body(pose({ head: [59, 22], neck: [60, 31], lh: [46, 67], rh: [74, 67] })),
    ryougae: () => {
      const j = pose({ re: [73, 44], rh: [80, 38] });
      return robe(j, 92, 15) + body(j) + hat(60, 15, 11, 7) + balance(80, 38) + circ(47, 73, 5) + line([[47, 68], [46, 64]], 1.2);
    },
    yohei: () => {
      const j = pose({ le: [43, 50], lh: [50, 63], re: [77, 44], rh: [72, 34], lf: [50, 116], rf: [71, 116] });
      return body(j, { sw: 27, hw: 17, lw: 8.6, aw: 6.6, hr: 8 }) + ell(46, 36, 7, 5) + ell(74, 36, 7, 5) + sword(72, 35, 104, 3, INK, 3.4);
    },
    kariudo: () => {
      const j = pose({ le: [46, 50], lh: [40, 58] });
      const quiver = g(rect(70, 24, 8, 34) + line([[72, 24], [70, 12]], 1) + line([[75, 24], [76, 11]], 1) + line([[77, 24], [80, 13]], 1), 'rotate(18 74 45)');
      return quiver + body(j) + hood(j) + bow(38, 58, 62);
    },
    touzoku: () => {
      const j = pose({ head: [56, 30], neck: [58, 39], hip: [60, 72], le: [46, 56], lh: [42, 66], re: [76, 54], rh: [88, 58], lk: [48, 94], lf: [44, 116], rk: [72, 94], rf: [78, 116] });
      return robe(j, 98, 22, INK, 6) + body(j, { sw: 19, hw: 13, lw: 6.8, aw: 5 }) + hood(j, INK, -4) + sword(88, 58, 101, 52, INK, 2) + eyes([[59, 30]], 0.9, GOLD);
    },
    kitoushi: () => {
      const j = pose({ le: [50, 46], lh: [57, 40], re: [74, 48], rh: [80, 56] });
      return robe(j, 117, 22) + body(j, { noLegs: true }) + hood(j, INK, 0) + staff(80, 8, 80, 117) + ring(80, 8, 5, 1.8) + circ(75.5, 15, 1.7) + circ(84.5, 15, 1.7);
    },
    hakaarashi: () => {
      const j = pose({ head: [55, 26], neck: [57, 34], hip: [60, 67], le: [46, 46], lh: [44, 36], re: [74, 54], rh: [80, 68] });
      return line([[34, 62], [64, 12]], 2.6) + poly([[60, 7], [71, 11], [67, 20], [58, 15]]) + body(j, { sw: 20 }) + hat(55, 19, 12, 6) + lantern(80, 68);
    },
    tatemochi: () => {
      const j = pose({ le: [48, 50], lh: [54, 62], re: [74, 48], rh: [79, 60] });
      return staff(80, 4, 80, 117) + poly([[76.5, 9], [80, 1], [83.5, 9]]) + body(j, { sw: 23, hw: 16, lw: 8 })
        + path('M51 24Q51 10 60 10Q69 10 69 24Z') + line([[60, 10], [60, 4]], 2.2) + line([[54, 21], [66, 21]], 0.8, '#5c5346')
        + shield(54, 74, 34, 58) + line([[54, 50], [54, 98]], 1, '#2b2620') + line([[40, 70], [68, 70]], 1, '#2b2620');
    },
    shijin: () => {
      const j = pose({ le: [48, 52], lh: [56, 66], re: [72, 52], rh: [70, 60] });
      return robe(j, 80, 16) + body(j) + hat(60, 15, 14, 7) + stroke('M65 12Q78 0 90 5', 1.6) + path('M66 12Q76 2 89 5Q80 9 66 12Z')
        + ell(56, 70, 11, 8.5, INK, null, -35) + line([[62, 63], [82, 44]], 2.4) + poly([[80, 46], [86, 39], [88, 42], [83, 48]]) + line([[52, 74], [82, 44]], 0.5, '#6e6250');
    },
    kenki: () => {
      const j = pose({ head: [58, 27], neck: [59, 36], hip: [60, 70], le: [52, 52], lh: [70, 62], re: [72, 52], rh: [74, 62], lk: [46, 92], lf: [36, 116], rk: [76, 90], rf: [88, 116] });
      return stroke('M54 37Q36 30 16 38', 3) + stroke('M54 38Q40 41 24 52', 2.4) + body(j, { sw: 22, hw: 15, lw: 8, aw: 5.8 })
        + poly([[49, 25], [44, 13], [53, 19], [55, 8], [60, 17], [67, 9], [66, 20], [73, 16], [67, 27]]) + sword(73, 62, 114, 98, INK, 2.2);
    },
    ryunoko: () => {
      const j = pose({});
      return poly([[54, 36], [32, 16], [37, 29], [24, 25], [35, 40], [28, 45], [50, 49]]) + poly([[66, 36], [88, 16], [83, 29], [96, 25], [85, 40], [92, 45], [70, 49]])
        + line([[62, 66], [76, 84]], 6) + line([[76, 84], [90, 101]], 4.4) + line([[90, 101], [104, 111]], 3) + poly([[101, 106], [112, 110], [104, 116]])
        + body(j, { sw: 22 }) + poly([[54, 16], [47, 3], [57, 12]]) + poly([[66, 16], [73, 3], [63, 12]]) + eyes([[57, 21], [63, 21]], 0.9, GOLD);
    },
  };

  // 婆（水辺）：腰の曲がった人影。長い竿の先に灯
  function hagFig() {
    const j = pose({ head: [68, 38], neck: [64, 46], hip: [56, 76], le: [66, 58], lh: [74, 58], re: [70, 60], rh: [78, 54], lk: [56, 96], lf: [52, 116], rk: [64, 96], rf: [66, 116] });
    return robe(j, 116, 19, INK, 3) + body(j, { sw: 20, noLegs: true }) + hood(j, INK, 6) + line([[74, 66], [96, 14]], 2) + line([[96, 14], [104, 16]], 1.5) + lantern(104, 17);
  }
  // 人の形を置く（背景の中の人）
  const personAt = (x, y, k, j, o, extra = '') => at(body(pose(j), o) + extra, x, y, k);

  // ---------- 敵と主の影
  function canine(k = {}) {
    let s = ell(64, 74, 27, 10.5) + ell(40, 72, 10, 12.5) + line([[39, 67], [29, 55]], 11)
      + ell(25, 53, 9.5, 7.6) + poly([[19, 49.5], [5, 57], [7, 60.5], [21, 59]])
      + poly([[21, 47], [23, 36], [29, 46]]) + poly([[27, 46], [31, 37], [33, 48]])
      + line([[41, 79], [39, 98], [37, 116]], 5.2) + line([[48, 80], [50, 98], [48, 116]], 5.2)
      + line([[80, 78], [87, 94], [82, 116]], 5.8) + line([[88, 76], [95, 93], [92, 116]], 5.8)
      + stroke('M90 70Q104 70 109 86', 4.2);
    if (k.hackles) s += poly([[36, 63], [40, 55], [45, 62], [50, 55], [55, 63], [60, 57], [65, 64], [71, 58], [75, 65], [50, 68]]);
    if (k.bell) s += line([[34, 64], [36, 72]], 1) + bell(36, 75, 4.4) ;
    s += eyes([[22, 51]], 1.2, k.eye || RED);
    return k.scale ? g(s, `translate(60 118) scale(${k.scale}) translate(-60 -118)`) : s;
  }
  function hand() {
    return path('M-5 0L-4 -36L4 -36L5 0Z') + ell(0, -42, 6, 7) + line([[-5, -45], [-8, -58]], 2.4) + line([[-2, -48], [-3, -62]], 2.4)
      + line([[2, -48], [3, -62]], 2.4) + line([[5, -45], [8, -57]], 2.4) + line([[-5, -40], [-11, -47]], 2.4);
  }
  function child() {
    return path('M50 52Q44 80 40 118L80 118Q76 80 70 52Z') + circ(60, 44, 11) + path('M48 46Q47 30 60 29Q73 30 72 46Z')
      + ell(60, 49, 3, 5, '#d8cfbb', 0.55);
  }
  const FIGS = {
    // 風の丘
    dog: () => canine({ scale: 0.82 }),
    whirl: () => {
      let s = '';
      for (let i = 0; i < 9; i++) {
        const y = 28 + i * 10, rx = 32 - i * 3 + (i % 2) * 2, x = 60 + Math.sin(i * 1.3) * 6;
        s += `<ellipse cx="${r1(x)}" cy="${y}" rx="${r1(rx)}" ry="${r1(3 + (8 - i) * 0.35)}" fill="none" stroke="${INK}" stroke-width="${r1(2.8 - i * 0.18)}" opacity="0.8"/>`;
      }
      return s + ell(30, 40, 3.2, 1.5, INK, null, 30) + ell(92, 52, 3, 1.4, INK, null, -20) + ell(84, 26, 2.6, 1.3, INK, null, 50) + ell(36, 70, 2.4, 1.2, INK, null, -40) + ell(60, 116, 18, 2.6, INK, 0.5);
    },
    bee: () => ell(56, 44, 16, 6.5, '#cfc8b6', 0.22, -30) + ell(63, 46, 13, 5.5, '#cfc8b6', 0.18, -8)
      + circ(40, 60, 7.5) + ell(54, 59, 10, 9) + ell(76, 66, 15, 11, INK, null, 18)
      + line([[71, 55], [66, 76]], 1.6, '#cfc8b6', 0.25) + line([[79, 58], [74, 78]], 1.6, '#cfc8b6', 0.25) + poly([[89, 70], [101, 78], [88, 76]])
      + stroke('M37 54Q32 44 26 42', 1.2) + stroke('M41 53Q40 42 35 38', 1.2)
      + line([[52, 66], [48, 76], [50, 84]], 1.4) + line([[57, 67], [56, 78], [59, 86]], 1.4) + line([[62, 66], [64, 77], [68, 84]], 1.4) + eyes([[37, 58]], 1.5),
    napper: () => {
      const j = pose({ head: [58, 26], neck: [59, 35], hip: [61, 70], le: [46, 50], lh: [40, 40], re: [78, 54], rh: [84, 66], lk: [54, 93], lf: [50, 116], rk: [68, 93], rf: [71, 116] });
      return body(j, { sw: 28, hw: 22, lw: 9.5, aw: 7, hr: 8.5 }) + ell(63, 60, 14, 12) + path('M50 22Q58 8 72 14Q66 18 66 26Z') + circ(74, 15, 2.6)
        + line([[40, 42], [28, 18]], 5) + circ(27, 15, 5.5);
    },
    scarecrow: () => line([[60, 118], [60, 4]], 4.5) + line([[24, 46], [100, 46]], 4)
      + line([[46, 6], [74, 6]], 1.6) + poly([[74, 2], [82, 6], [74, 10]]) + poly([[47, 2], [42, 6], [47, 10], [51, 6]])
      + circ(60, 31, 10) + ell(60, 23, 16, 2.6) + path('M52 23Q54 10 62 9Q68 12 68 23Z')
      + path('M40 44L80 44L86 94L80 90L76 97L70 91L64 99L58 92L52 98L46 90L40 96L35 92Z')
      + line([[80, 48], [104, 42]], 7) + line([[104, 42], [113, 40]], 2.2) + line([[40, 48], [24, 54]], 7)
      + line([[22, 52], [15, 57]], 1) + line([[22, 55], [16, 62]], 1) + line([[42, 95], [40, 103]], 1) + line([[78, 92], [81, 101]], 1)
      + eyes([[56, 31], [64, 31]], 1.2, GOLD) + stroke('M54 36Q60 39 66 36', 0.8, '#7d6f55'),
    // 眠りの森
    ashwolf: () => canine({ scale: 1.06, hackles: true, eye: GOLD }),
    footpad: () => {
      const j = pose({ head: [57, 25], neck: [58, 34], hip: [60, 68], le: [46, 50], lh: [42, 60], re: [74, 48], rh: [86, 52], lk: [52, 92], lf: [46, 116], rk: [70, 90], rf: [74, 116] });
      return robe(j, 100, 20, INK, 5) + body(j, { sw: 19, hw: 13, lw: 6.5, aw: 5 }) + hood(j) + sword(86, 52, 99, 45, INK, 2) + eyes([[59, 24]], 1, GOLD);
    },
    shroom: () => path('M26 62Q28 26 60 24Q92 26 94 62Q78 56 60 56Q42 56 26 62Z') + path('M50 58Q47 80 50 98L70 98Q73 80 70 58Z')
      + line([[53, 96], [46, 116]], 6) + line([[67, 96], [74, 116]], 6) + ell(44, 116, 5, 2.2) + ell(76, 116, 5, 2.2)
      + line([[50, 70], [38, 80]], 4) + line([[70, 70], [82, 78]], 4)
      + circ(46, 38, 3, '#cfc8b6', 0.2) + circ(66, 34, 4, '#cfc8b6', 0.2) + circ(78, 46, 2.6, '#cfc8b6', 0.2)
      + circ(30, 30, 1.2, INK, 0.5) + circ(92, 22, 1, INK, 0.5) + circ(100, 40, 1.3, INK, 0.4) + circ(20, 46, 1, INK, 0.4) + eyes([[55, 70], [65, 70]], 1.1, GOLD),
    crow: () => path('M30 60Q34 44 48 42Q62 40 72 52L104 74L96 76L108 86L88 82Q74 86 60 84Q42 82 34 70Z') + path('M30 50Q20 50 12 57Q24 58 32 57Z')
      + circ(38, 50, 11) + line([[56, 84], [54, 100], [50, 116]], 2.2) + line([[64, 84], [66, 100], [70, 116]], 2.2)
      + line([[50, 116], [44, 117]], 1.4) + line([[70, 116], [76, 117]], 1.4) + path('M46 58Q70 50 92 72Q70 70 52 70Z', '#1a1714')
      + eyes([[34, 46], [40, 44], [37, 51], [44, 48], [31, 51]], 1.1),
    headless: () => {
      const j = pose({ le: [46, 50], lh: [42, 66], re: [74, 50], rh: [78, 66] });
      return robe(j, 104, 22, INK, 6) + body(j, { noHead: true, sw: 22 }) + ell(60, 31, 6, 2.5) + sword(78, 66, 92, 112, INK, 2.6)
        + ell(40, 72, 9, 2) + path('M34 72Q35 63 40 63Q45 63 46 72Z') + stroke('M58 26Q54 16 60 8', 1, PALE, 0.2) + stroke('M62 25Q68 14 63 4', 1, PALE, 0.15);
    },
    hangtree: () => {
      const r = rng(7);
      let s = path('M44 118Q50 90 46 70Q42 50 52 36L68 36Q78 50 74 70Q70 90 78 118Z') + path('M28 118Q40 108 48 110L46 118Z') + path('M94 118Q82 108 74 110L76 118Z');
      s += line([[52, 42], [30, 28], [8, 24]], 6) + line([[68, 42], [88, 26], [114, 22]], 6) + line([[58, 38], [56, 14], [62, 0]], 5);
      s += bare(r, 30, 28, 12, -2.5, 3, 2) + bare(r, 88, 26, 12, -0.6, 3, 2) + bare(r, 56, 16, 10, -1.9, 2.5, 2);
      for (const [x, y, L] of [[14, 25, 40], [36, 31, 28], [92, 27, 34], [108, 23, 48]]) s += line([[x, y], [x + 1, y + L]], 1.2) + `<ellipse cx="${x + 1}" cy="${y + L + 4}" rx="3.2" ry="4.2" fill="none" stroke="${INK}" stroke-width="1.3"/>`;
      return s + eyes([[54, 62], [66, 62]], 1.8, GOLD) + ell(60, 77, 4, 6, '#3a2a1c', 0.9);
    },
    // 霧の原
    sheep: () => {
      let s = '';
      for (const [x, y, r] of [[52, 70, 13], [64, 66, 14], [76, 70, 12], [60, 78, 13], [72, 79, 12], [48, 80, 10], [84, 76, 9]]) s += circ(x, y, r);
      return s + ell(36, 68, 8, 10, INK, null, -20) + poly([[30, 62], [22, 60], [28, 66]]) + poly([[40, 61], [46, 56], [44, 63]])
        + line([[52, 86], [51, 116]], 3.5) + line([[60, 88], [60, 116]], 3.5) + line([[74, 88], [75, 116]], 3.5) + line([[82, 84], [84, 116]], 3.5) + eyes([[33, 66]], 1.4, '#e0412c');
    },
    shadow: () => {
      const j = pose({ le: [46, 50], lh: [44, 66], re: [74, 46], rh: [82, 40] });
      return g(body(j, { c: '#23252a' }) + sword(82, 40, 100, 12, '#23252a', 2.4), '', 0.9) + eyes([[57, 20], [63, 20]], 0.8, PALE);
    },
    lostman: () => {
      const j = pose({ head: [62, 22], neck: [61, 31], le: [49, 42], lh: [56, 27], re: [74, 50], rh: [80, 64] });
      return robe(j, 96, 18) + body(j) + ell(62, 15, 14, 2.4) + path('M55 15Q56 6 62 6Q68 6 69 15Z') + staff(80, 62, 88, 117);
    },
    belldog: () => canine({ scale: 0.96, bell: true, eye: GOLD }),
    shepherd: () => {
      const j = pose({ head: [56, 18], neck: [57, 27], hip: [58, 63], le: [44, 46], lh: [40, 60], re: [72, 42], rh: [80, 34], lk: [54, 90], lf: [52, 117], rk: [64, 90], rf: [66, 117] });
      let s = '';
      for (let i = 0; i < 4; i++) s += at(body(STAND), 6 + i * 9, 118 - i * 3, 0.34 - i * 0.04, r1(0.38 - i * 0.07));
      return s + robe(j, 118, 26, INK, 4) + body(j, { sw: 22, noLegs: true }) + hood(j, INK, 2)
        + line([[80, 117], [80, 14]], 2.6) + stroke('M80 15Q80 4 88 4Q96 4 95 13Q94 18 89 17', 2.6) + line([[90, 17], [90, 22]], 0.8) + bell(90, 26, 3.6)
        + eyes([[53, 19], [59, 19]], 0.9, PALE);
    },
    // 沈んだ神殿
    drowned: () => {
      const j = pose({ head: [56, 30], neck: [58, 39], hip: [60, 72], le: [50, 56], lh: [58, 64], re: [70, 56], rh: [62, 64] });
      let s = robe(j, 112, 22, INK, 7) + body(j, { noLegs: true });
      for (const x of [49, 52, 56, 60, 63]) s += line([[x, 26], [x - 2 + (x % 3), 50 + (x % 4) * 2]], 1.5);
      for (const [x, y] of [[42, 116], [58, 118], [74, 115], [66, 119]]) s += ell(x, y, 1.2, 2.2, INK, 0.6);
      return s + circ(60, 70, 1.5, PALE, 0.4) + circ(56, 72, 1.3, PALE, 0.35) + circ(64, 72, 1.3, PALE, 0.35) + eyes([[54, 33], [60, 33]], 0.8, PALE);
    },
    bellkeeper: () => {
      let s = circ(60, 22, 8) + path('M54 26L66 26L64 33L56 33Z') + line([[60, 32], [60, 66]], 3);
      for (let i = 0; i < 4; i++) { const y = 38 + i * 6; s += stroke(`M60 ${y}Q48 ${y + 2} 50 ${y + 8}`, 2) + stroke(`M60 ${y}Q72 ${y + 2} 70 ${y + 8}`, 2); }
      return s + path('M50 64L70 64L66 72L54 72Z') + line([[55, 70], [52, 92], [50, 116]], 3) + line([[65, 70], [68, 92], [70, 116]], 3)
        + line([[52, 36], [40, 30], [34, 16]], 2.6) + line([[34, 17], [22, 6]], 3.5) + circ(20, 5, 6)
        + line([[68, 36], [78, 52], [80, 64]], 2.6) + bell(81, 72, 5.5) + eyes([[57, 21], [63, 21]], 1.3, GOLD);
    },
    blackwater: () => ell(60, 114, 46, 6) + path('M28 114Q34 90 46 84Q40 64 52 50Q60 40 68 52Q80 66 72 84Q86 90 92 114Z')
      + stroke('M46 84Q30 72 34 52', 4) + stroke('M72 84Q90 72 88 54', 4) + circ(34, 48, 2.4) + circ(88, 50, 2.2) + circ(24, 104, 2) + circ(98, 100, 1.6)
      + stroke('M56 56Q60 50 64 56', 1, '#cfd8d6', 0.3) + eyes([[56, 63], [64, 63]], 1, '#bfd0cc'),
    choir: () => at(child(), 36, 118, 0.7) + at(child(), 84, 118, 0.74) + at(child(), 60, 118, 0.88),
    priest: () => {
      let s = '';
      for (const k of [1, 2, 3]) s += stroke(`M${40 - k * 10} ${44 - k * 7}Q60 ${22 - k * 12} ${80 + k * 10} ${44 - k * 7}`, 1.4, '#d8d3c6', r1(0.22 - k * 0.05));
      return s + path('M60 26Q44 30 40 44L26 100Q40 96 46 104Q54 96 60 106Q66 96 74 104Q80 96 94 100L80 44Q76 30 60 26Z')
        + path('M50 32L52 10Q60 2 68 10L70 32Z') + ell(60, 38, 7, 8, '#000') + path('M44 46Q28 54 14 66L22 72Q34 64 46 60Z') + path('M76 46Q92 54 106 66L98 72Q86 64 74 60Z')
        + line([[56, 46], [52, 98]], 1.4, '#3b342a') + line([[64, 46], [68, 98]], 1.4, '#3b342a')
        + path('M34 104Q46 112 60 110Q74 112 86 104', INK, 0.35);
    },
    // 干上がった港
    mudhand: () => {
      let s = ell(60, 114, 52, 7);
      for (const [x, k, a] of [[30, 0.95, -14], [56, 1.25, 4], [82, 1.0, 14], [102, 0.7, 26]]) s += g(hand(), `translate(${x} 114) rotate(${a}) scale(${k})`);
      return s + circ(44, 106, 1.4) + circ(70, 104, 1.2) + circ(94, 108, 1.2);
    },
    sailor: () => {
      const j = pose({ head: [58, 22], neck: [59, 31], hip: [60, 66], le: [46, 46], lh: [52, 32], re: [74, 50], rh: [80, 66] });
      return robe(j, 84, 16) + body(j) + path('M50 20Q50 10 58 10Q66 10 66 20Z') + circ(58, 9, 2) + stroke('M52 32Q72 20 94 40L97 64', 1.4)
        + line([[97, 66], [97, 98]], 3) + ring(97, 63, 3, 1.6) + line([[90, 71], [104, 71]], 2.4) + stroke('M86 90Q97 104 108 90', 3)
        + poly([[84, 86], [86, 94], [90, 90]]) + poly([[110, 86], [108, 94], [104, 90]]) + eyes([[56, 22], [61, 22]], 0.8, '#b0623a');
    },
    crab: () => {
      let s = ell(60, 80, 34, 16) + path('M28 78Q44 58 60 58Q76 58 92 78Z');
      for (let i = 0; i < 4; i++) {
        s += line([[36 + i * 5, 86], [18 - i * 3, 96], [10 - i * 2, 116]], 3) + line([[84 - i * 5, 86], [102 + i * 3, 96], [110 + i * 2, 116]], 3);
      }
      s += line([[32, 72], [18, 58], [20, 42]], 6) + path('M10 42Q6 24 22 18Q32 20 30 32Q24 26 18 34Z') + path('M22 42Q32 42 32 34Q27 37 22 37Z');
      s += line([[88, 72], [102, 56], [100, 38]], 7) + path('M110 38Q115 18 98 12Q86 14 89 28Q96 22 102 30Z') + path('M98 38Q87 38 87 30Q93 33 98 33Z');
      return s + line([[53, 62], [50, 52]], 1.6) + line([[67, 62], [70, 52]], 1.6) + eyes([[50, 51], [70, 51]], 1.5, GOLD);
    },
    gulls: () => {
      const r = rng(5);
      let s = '';
      for (let i = 0; i < 14; i++) {
        const x = 12 + r() * 96, y = 14 + r() * 80, k = 0.5 + r() * 0.9;
        s += g(stroke('M-10 0Q-5 -6 0 0Q5 -6 10 0', 2.2) + ell(0, 1, 2.2, 1.4), `translate(${r1(x)} ${r1(y)}) rotate(${r1((r() - 0.5) * 30)}) scale(${r1(k)})`);
      }
      return s;
    },
    whale: () => {
      let s = path('M4 66Q8 50 30 48Q44 48 48 58L48 74Q30 82 6 72Z') + stroke('M6 78Q26 92 48 82', 3.5) + stroke('M48 62Q80 54 104 40Q110 36 116 30', 4);
      for (let i = 0; i < 8; i++) { const x = 52 + i * 7, y = 61 - i * 2.3, L = 32 - i * 2.8; s += stroke(`M${x} ${r1(y)}Q${x - 6} ${r1(y + L * 0.6)} ${x + 2} ${r1(y + L)}`, 2.4); }
      for (let i = 0; i < 10; i++) s += circ(50 + i * 6.5, 61 - i * 2.2, 2.2);
      return s + line([[56, 70], [46, 92], [38, 100]], 2.2) + line([[46, 92], [42, 104]], 1.6)
        + path('M110 33Q102 20 94 16Q106 24 114 31Q118 16 116 8Q112 22 110 33Z') + eyes([[30, 58]], 1.8, PALE) + ell(56, 114, 42, 3, INK, 0.35);
    },
    // 鎖の山
    cinder: () => {
      const j = pose({ head: [60, 24], neck: [60, 33], le: [44, 46], lh: [32, 40], re: [76, 46], rh: [88, 40] });
      return ember(60, 60, 54, 0.8) + body(j, { sw: 22 }) + path('M52 18Q50 4 56 10Q58 0 62 8Q68 2 66 14Q72 10 68 22Z') + path('M40 40Q36 30 42 32Z') + path('M80 40Q86 30 80 32Z')
        + circ(30, 30, 1.6, '#e0622f') + circ(94, 24, 1.3, '#e0622f', 0.8) + circ(70, 12, 1.2, '#e0622f', 0.7) + circ(46, 8, 1.1, '#e0622f', 0.6)
        + eyes([[57, 24], [63, 24]], 1, '#f08a4a');
    },
    ashgiant: () => poly([[52, 6], [68, 5], [72, 20], [48, 21]]) + poly([[22, 26], [50, 18], [72, 19], [98, 28], [104, 50], [84, 64], [36, 64], [16, 48]])
      + poly([[36, 62], [84, 62], [80, 92], [40, 92]]) + poly([[18, 40], [30, 46], [20, 100], [8, 100]]) + poly([[4, 96], [24, 94], [26, 112], [6, 114]])
      + poly([[102, 40], [90, 46], [100, 100], [112, 100]]) + poly([[96, 96], [116, 94], [114, 112], [96, 114]])
      + poly([[40, 90], [58, 90], [56, 118], [36, 118]]) + poly([[62, 90], [80, 90], [84, 118], [64, 118]])
      + line([[40, 36], [52, 50]], 0.8, '#5a4a3c', 0.5) + line([[76, 30], [70, 48]], 0.8, '#5a4a3c', 0.5) + eyes([[55, 13], [65, 13]], 1.3, GOLD),
    mole: () => ell(66, 92, 38, 21) + ell(30, 96, 15, 12) + poly([[18, 92], [3, 99], [18, 102]])
      + line([[0, 86], [28, 104]], 2, '#3e3a35') + line([[0, 86], [6, 83]], 3)
      + stroke('M28 108Q22 116 16 117', 2.6) + stroke('M32 109Q28 117 24 118', 2.6) + stroke('M36 109Q34 117 31 118', 2.6)
      + line([[92, 108], [96, 117]], 6) + line([[60, 110], [58, 117]], 6) + eyes([[24, 92]], 0.9, GOLD),
    pilgrim: () => {
      const j = pose({ head: [58, 22], neck: [59, 31], hip: [60, 66], le: [46, 48], lh: [50, 62], re: [74, 46], rh: [80, 40] });
      return robe(j, 117, 22, INK, 3) + body(j, { noLegs: true }) + hood(j, INK, -2) + staff(80, 30, 84, 117)
        + chain([50, 64], [36, 116], 6, 3.2, '#5b5246', 1.2) + chain([48, 42], [72, 90], 6, 3, '#5b5246', 1.2);
    },
    ashbeast: () => stroke('M96 106Q118 112 100 117Q70 120 52 115', 9)
      + path('M48 116Q40 84 58 66Q78 52 98 62Q114 74 110 100Q108 114 96 118Z') + path('M70 62L84 18L92 40L100 24L104 52L112 40L110 72Z')
      + stroke('M62 72Q46 54 44 38Q42 28 34 23', 13) + path('M40 16Q30 12 18 18L6 24Q10 28 18 28L10 32Q22 36 34 31Q42 28 44 22Z')
      + poly([[38, 16], [47, 4], [44, 18]]) + poly([[32, 15], [35, 3], [38, 16]])
      + line([[56, 80], [46, 100], [40, 116]], 9) + line([[66, 84], [62, 102], [58, 116]], 8)
      + chain([46, 46], [2, 118], 12, 3.4, INK, 1.7) + chain([90, 32], [120, 2], 4, 3.2, INK, 1.6) + chain([106, 98], [120, 118], 2, 3, INK, 1.5)
      + ember(8, 27, 9, 0.95) + eyes([[30, 20]], 1.6, '#e0622f'),
    stray: () => path('M54 54L14 16L20 30L6 28L16 42L4 46L24 54L40 62Z') + path('M66 54L106 12L102 28L116 26L106 40L118 46L96 54L80 62Z')
      + ell(60, 62, 18, 8, INK, null, -8) + stroke('M46 60Q36 62 30 70', 7) + path('M32 66L16 72L22 76L14 80L30 80Q36 76 34 70Z')
      + stroke('M76 62Q96 70 104 86Q108 96 100 100', 4) + line([[56, 68], [54, 78]], 4) + line([[66, 68], [68, 78]], 4) + eyes([[26, 72]], 1.3, '#e0622f'),
    merchant: () => {
      const j = pose({ head: [54, 26], neck: [56, 35], hip: [58, 68], le: [44, 50], lh: [40, 64], re: [70, 50], rh: [76, 62], lk: [54, 92], lf: [50, 116], rk: [64, 92], rf: [68, 116] });
      return path('M62 24Q62 18 70 18L92 18Q98 18 98 24L98 72L62 72Z') + circ(80, 14, 6) + line([[86, 10], [94, 2]], 1.5) + ell(80, 76, 18, 4)
        + line([[98, 34], [104, 40]], 1) + lantern(104, 41) + body(j) + hat(54, 19, 13, 6) + staff(76, 62, 82, 117);
    },
  };
  for (const [id, fn] of Object.entries(JOBF)) FIGS[`job:${id}`] = fn;

  // ---------- 場面（480×220。下に物、上は空）
  const S = {
    // 題名：月の夜。水辺に一人。遠くに灯の少ない街と、鎖の山
    title() {
      const p = Pic(`0 0 ${W} ${HT}`), r = rng(3);
      p.add(sky(p, [[0, '#06070a'], [0.55, '#141821'], [0.8, '#262a33'], [1, '#1a1c22']]), stars(r, 80, 130));
      p.add(circ(352, 52, 64, p.rad([[0, '#d8d2c2', 0.2], [1, '#d8d2c2', 0]])), circ(352, 52, 15, '#d6d0c0', 0.92));
      p.add(peaks(r, 150, 48, 3, '#1a1d24', null, 250, 520), chain([300, 112], [392, 108], 10, 2.6, '#22252c', 1.1));
      const hl = land(r, 152, 7, '#121419');
      p.add(hl.s);
      for (let x = 70; x < 230;) { const w = 9 + r() * 10, h = 8 + r() * 14; p.add(house(r, x, hl.hy(x) + 2, w, h, '#101216', 0.22)); x += w + r() * 2; }
      p.add(rect(180, 112, 7, 38, '#101216'), poly([[178, 112], [183.5, 100], [189, 112]], '#101216'), glow(183.5, 106, 12), circ(183.5, 106, 1.6, LIT));
      p.add(rect(-40, 160, W + 80, 70, p.lin([[0, '#1b1f27'], [1, '#08090c']])));
      for (let i = 0; i < 9; i++) p.add(rect(352 - (12 - i) * 1.3, 164 + i * 5.5, (12 - i) * 2.6, 1.2, '#d6d0c0', r1(0.32 - i * 0.03)));
      p.add(path(`M-40 230L-40 196Q60 186 150 193Q210 199 250 230Z`), reeds(r, 0, 140, 196, 30, 26));
      p.add(at(JOBF.mushoku(), 160, 196, 0.36));
      return p.svg('xMidYMid slice');
    },
    // 水辺：静かな水。左に婆と灯。職の人影は右に重ねる
    waterside() {
      const p = Pic(`0 0 ${W} ${HT}`), r = rng(21);
      p.add(sky(p, [[0, '#0b0d0e'], [0.6, '#1c2324'], [1, '#33403e']]), stars(r, 25, 90, 0.35));
      const fb = land(r, 128, 5, '#182020');
      p.add(fb.s);
      for (let x = 20; x < W; x += 40 + r() * 50) p.add(oak(r, x, fb.hy(x) + 2, 16 + r() * 12, '#141b1b'));
      p.add(band(p, 112, 34, '#8fa29e', 0.18), rect(-40, 132, W + 80, 90, p.lin([[0, '#243032'], [1, '#0c1011']])));
      for (let i = 0; i < 16; i++) p.add(rect(r() * W, 140 + r() * 44, 10 + r() * 30, 0.8, '#9fb3ae', 0.13));
      p.add(path('M380 150Q400 158 430 150L426 156Q404 162 384 156Z', '#0a0d0d'), line([[404, 152], [400, 118]], 1.2, '#0a0d0d'));
      p.add(path(`M-40 230L-40 186Q120 178 240 184Q360 190 520 182L520 230Z`), reeds(r, -10, 120, 188, 26, 30), reeds(r, 380, 490, 186, 20, 26));
      p.add(at(hagFig(), 76, 190, 0.86));
      return p.svg('xMidYMax slice');
    },
    // 街：夕暮れの家並み。左に灯の塔、右の丘に王の館
    town() {
      const p = Pic(`0 0 ${W} ${HT}`), r = rng(11);
      p.add(sky(p, [[0, '#100e0c'], [0.5, '#2b231c'], [0.85, '#5b432f'], [1, '#6e5034']]));
      p.add(circ(120, 170, 130, p.rad([[0, '#d79a5a', 0.26], [1, '#d79a5a', 0]])));
      const hl = land(r, 150, 9, '#2a2019');
      p.add(hl.s);
      const pc = '#241b15';
      p.add(rect(335, 88, 40, 66, pc), rect(318, 104, 15, 50, pc), rect(377, 100, 15, 54, pc), poly([[316, 104], [325.5, 86], [335, 104]], pc), poly([[375, 100], [384.5, 82], [394, 100]], pc),
        poly([[333, 88], [355, 66], [377, 88]], pc), rect(353, 48, 4, 20, pc), poly([[350, 50], [355, 38], [360, 50]], pc));
      for (const [x, y] of [[342, 98], [350, 98], [360, 98], [368, 98], [342, 114], [350, 114], [360, 114], [368, 114], [325, 116], [384, 112], [355, 80]]) p.add(win(x, y, 3.2, 0.95));
      p.add(rect(66, 64, 14, 96, '#1d1712'), poly([[62, 66], [73, 48], [84, 66]], '#1d1712'), flame(73, 44, 3));
      for (let x = -10; x < W + 10;) { const w = 22 + r() * 20, h = 22 + r() * 24; p.add(house(r, x, 178 + r() * 5, w, h, '#15110e', 0.32)); x += w + r() * 4; }
      for (let x = -20; x < W + 20;) { const w = 42 + r() * 30, h = 26 + r() * 26; p.add(house(r, x, 226, w, h, INK, 0.2)); x += w - 3; }
      return p.svg('xMidYMax slice');
    },
    // 酒場：棚の瓶、吊るした灯、突っ伏した客
    tavern() {
      const p = Pic(`0 0 ${W} ${HT}`), r = rng(31);
      p.add(sky(p, [[0, '#0e0a08'], [0.6, '#1f1610'], [1, '#2a1d14']]), circ(240, 70, 210, p.rad([[0, LIT, 0.2], [1, LIT, 0]])));
      for (const y of [84, 118]) {
        p.add(rect(130, y, 220, 3, '#120d09'));
        for (let x = 136; x < 344; x += 9 + r() * 7) { const h = 12 + r() * 10, w = 4 + r() * 3; p.add(rect(x, y - h, w, h, '#0d0907'), rect(x + w * 0.3, y - h - 5, w * 0.4, 6, '#0d0907')); }
      }
      p.add(path('M20 160Q20 120 40 120L70 120Q90 120 90 160Z', '#0d0907'), path('M30 120Q30 90 46 90L64 90Q80 90 80 120Z', '#0d0907'));
      p.add(line([[240, -10], [240, 26]], 1), lantern(240, 26));
      p.add(personAt(360, 200, 0.75, { re: [74, 50], rh: [66, 60], le: [46, 50], lh: [56, 60] }), rect(352, 138, 18, 3, '#3a2a1c'));
      p.add(rect(-40, 160, W + 80, 70), rect(-40, 158, W + 80, 3, '#3a2a1c'));
      p.add(path('M96 158Q100 140 112 136Q128 132 138 140L144 158Z'), circ(146, 150, 8), line([[132, 150], [152, 156]], 6), line([[110, 160], [106, 200]], 3), line([[134, 160], [138, 200]], 3));
      p.add(rect(196, 148, 9, 10), stroke('M205 150Q210 152 205 156', 1.4), rect(286, 150, 8, 8), rect(300, 146, 5, 12), rect(301.5, 140, 2, 7));
      return p.svg('xMidYMax slice');
    },
    // 仕事斡旋所：貼り紙の板、格子の窓、窓口
    work() {
      const p = Pic(`0 0 ${W} ${HT}`), r = rng(41);
      p.add(sky(p, [[0, '#0f0d0b'], [1, '#1e1a15']]));
      p.add(rect(338, 28, 80, 58, '#6d6a60', 0.5), poly([[338, 86], [418, 86], [330, 220], [214, 220]], '#bdb7a8', 0.06));
      for (let x = 348; x < 418; x += 12) p.add(rect(x, 28, 2.4, 58));
      p.add(rect(106, 36, 158, 96, '#1b1611'), `<rect x="106" y="36" width="158" height="96" fill="none" stroke="${INK}" stroke-width="3"/>`);
      for (let i = 0; i < 11; i++) { const x = 114 + (i % 5) * 29 + r() * 6, y = 44 + Math.floor(i / 5) * 28 + r() * 6; p.add(g(rect(x, y, 18, 22, '#bdb39c', r1(0.28 + r() * 0.2)), `rotate(${r1((r() - 0.5) * 10)} ${r1(x + 9)} ${r1(y + 11)})`), circ(x + 9, y + 2, 1.2)); }
      p.add(personAt(380, 210, 0.7, { head: [60, 24] }, {}, hat(60, 16, 10, 5)), rect(300, 150, 180, 80), rect(300, 148, 180, 3, '#2e261d'));
      for (const x of [30, 62, 94]) p.add(personAt(x, 204, 0.62, { head: [63, 26], neck: [61, 33] }));
      p.add(rect(-40, 202, W + 80, 30));
      return p.svg('xMidYMax slice');
    },
    // 武具屋：壁の剣と槍、丸い盾、鎧
    shop() {
      const p = Pic(`0 0 ${W} ${HT}`), r = rng(51);
      p.add(sky(p, [[0, '#100d0a'], [1, '#211a13']]), circ(80, 40, 120, p.rad([[0, LIT, 0.16], [1, LIT, 0]])));
      p.add(rect(110, 44, 260, 3, '#2a2118'), rect(110, 140, 260, 3, '#2a2118'));
      for (let x = 124; x < 360; x += 22) {
        const k = r();
        if (k < 0.55) p.add(sword(x, 136, x, 50 + r() * 20, INK, 3));
        else if (k < 0.8) p.add(line([[x, 140], [x, 30]], 2), poly([[x - 3, 32], [x, 20], [x + 3, 32]]));
        else p.add(line([[x, 140], [x, 56]], 2.4), path(`M${x} 58Q${x + 14} 60 ${x + 14} 74Q${x + 6} 70 ${x} 74Z`));
      }
      p.add(circ(424, 74, 19), ring(424, 74, 13, 1, '#3a2d20'), circ(424, 74, 4, '#3a2d20'), circ(58, 86, 16), circ(58, 86, 3.5, '#3a2d20'));
      p.add(line([[440, 170], [440, 120]], 3), path('M422 100Q440 92 458 100L456 130Q440 140 424 130Z'), ell(440, 96, 10, 4));
      p.add(rect(-40, 168, W + 80, 62), rect(-40, 166, W + 80, 3, '#3a2a1c'), path('M200 166Q200 150 212 150Q224 150 224 166Z'), rect(250, 160, 30, 6));
      return p.svg('xMidYMax slice');
    },
    // 裏路地：迫る壁、干した布、壁の灯、樽の上の猫
    alley() {
      const p = Pic(`0 0 ${W} ${HT}`);
      p.add(sky(p, [[0, '#0b0b0d'], [0.45, '#1d1e24'], [1, '#121215']]));
      p.add(rect(196, 60, 88, 150, '#17161b'), rect(228, 140, 22, 46, LIT, 0.5), glow(239, 166, 40, 0.6));
      p.add(poly([[-40, -10], [196, 58], [196, 204], [-40, 240]], '#0d0c0b'), poly([[520, -10], [284, 58], [284, 204], [520, 240]], '#0d0c0b'));
      p.add(poly([[-40, -10], [196, 58], [190, 64], [-40, 8]]), poly([[520, -10], [284, 58], [290, 64], [520, 8]]));
      p.add(stroke('M120 70Q240 92 356 68', 0.8), rect(150, 76, 14, 20, '#2b2a30'), rect(190, 80, 18, 14, '#25242a'), rect(300, 76, 12, 22, '#2b2a30'));
      p.add(stroke('M60 40Q240 70 420 38', 0.8), rect(100, 46, 20, 26, '#211f25'), rect(350, 44, 18, 28, '#211f25'));
      p.add(line([[120, 110], [132, 104]], 2), glow(136, 104, 26), rect(132, 98, 7, 10), rect(133.5, 100, 4, 6, LIT, 0.95));
      p.add(poly([[-40, 240], [196, 204], [284, 204], [520, 240]], '#090808'), ell(250, 214, 30, 3, '#cfd2cc', 0.08));
      p.add(path('M30 230L30 180Q30 172 50 172Q70 172 70 180L70 230Z'), rect(76, 190, 36, 40));
      p.add(path('M46 172Q42 162 46 156L44 148L50 154Q54 152 58 154L62 148L61 157Q64 164 58 172Z'), stroke('M58 170Q70 172 66 182', 2), eyes([[49, 157], [56, 157]], 0.8, GOLD));
      p.add(at(body(pose({ head: [70, 72], neck: [66, 80], hip: [58, 96], le: [72, 92], lh: [80, 100], re: [74, 90], rh: [84, 98], lk: [70, 110], lf: [56, 116], rk: [74, 108], rf: [64, 116] })) + hood(pose({ head: [70, 72] }), INK, 4), 380, 214, 0.9));
      return p.svg('xMidYMax slice');
    },
    // 街の門：門の向こうに、夕暮れの丘と道
    gate() {
      const p = Pic(`0 0 ${W} ${HT}`), r = rng(61);
      p.add(sky(p, [[0, '#191613'], [0.6, '#4a3c2c'], [1, '#7a6040']]));
      p.add(peaks(r, 150, 26, 3, '#3a3029', null, 280, 420), land(r, 168, 10, '#3a3026').s, land(r, 186, 7, '#2a221b').s);
      p.add(poly([[228, 230], [238, 172], [244, 172], [262, 230]], '#6a5844', 0.45));
      p.add(path(`M-40 -10H520V240H-40ZM146 240V96Q240 22 334 96V240Z`, INK).replace('/>', ' fill-rule="evenodd"/>'));
      for (let y = 8; y < 230; y += 16) for (let x = (y / 16) % 2 ? -30 : -14; x < 510; x += 32) if (x < 140 || x > 340) p.add(rect(x, y, 30, 14, '#141210'));
      p.add(poly([[146, 96], [178, 108], [178, 230], [146, 240]], '#110f0d'), poly([[334, 96], [302, 108], [302, 230], [334, 240]], '#110f0d'));
      p.add(personAt(118, 226, 0.72, { re: [72, 46], rh: [76, 40] }, {}, line([[76, 116], [76, 2]], 2) + poly([[73, 6], [76, -2], [79, 6]]) + hat(60, 15, 9, 6)));
      p.add(line([[120, 60], [120, 76]], 3), flame(120, 58, 3.4), line([[360, 60], [360, 76]], 3), flame(360, 58, 3.4));
      return p.svg('xMidYMax slice');
    },
    // 市長の館：柱と窓の明かり、鉄の柵
    mansion() {
      const p = Pic(`0 0 ${W} ${HT}`), r = rng(71);
      p.add(sky(p, [[0, '#0b0a0c'], [0.6, '#1d1a20'], [1, '#2b2629']]), stars(r, 30, 70, 0.4), circ(410, 34, 8, '#d6d0c0', 0.7));
      const b = '#120f0f';
      p.add(rect(40, 108, 84, 100, b), rect(356, 108, 84, 100, b), rect(120, 70, 240, 140, b), poly([[108, 72], [240, 30], [372, 72]], b), rect(232, 22, 16, 18, b));
      for (let i = 0; i < 7; i++) { const x = 140 + i * 33; p.add(win(x + 10, 96, 6), win(x + 10, 134, 6), rect(x - 3, 76, 6, 130, '#1d1919')); }
      for (const x of [62, 100, 380, 418]) p.add(win(x, 136, 5, 0.75));
      p.add(rect(224, 160, 32, 46, LIT, 0.7), glow(240, 184, 50, 0.7), rect(200, 204, 80, 6, '#1a1616'), rect(190, 210, 100, 6, '#151212'));
      p.add(rect(-40, 186, W + 80, 2.4), rect(-40, 200, W + 80, 2.4));
      for (let x = -36; x < W + 40; x += 11) p.add(rect(x, 182, 2.2, 50), poly([[x - 1.4, 183], [x + 1.1, 176], [x + 3.6, 183]]));
      p.add(rect(144, 160, 10, 70), lantern(149, 150), rect(326, 160, 10, 70), lantern(331, 150), rect(-40, 214, W + 80, 20));
      return p.svg('xMidYMax slice');
    },
    // 墓地：番号だけの墓石の列、枯れ木、遠くに灯の塔
    grave() {
      const p = Pic(`0 0 ${W} ${HT}`), r = rng(81);
      p.add(sky(p, [[0, '#0d0e10'], [0.55, '#1f2226'], [1, '#3a3d3f']]));
      p.add(rect(398, 74, 12, 90, '#1a1b1e'), poly([[394, 76], [404, 60], [414, 76]], '#1a1b1e'), flame(404, 56, 2.6));
      p.add(land(r, 162, 5, '#1a1c1f').s, band(p, 150, 34, '#8e979a', 0.16));
      [['#16181b', 170, 0.55, 11], ['#0f1012', 186, 0.8, 8], [INK, 206, 1.1, 6]].forEach(([c, y, k, n]) => {
        for (let i = 0; i < n; i++) { const x = (W / n) * (i + 0.5) + (r() - 0.5) * 16; p.add(stone(x, y + r() * 4, 13 * k, (18 + r() * 6) * k, c)); }
      });
      p.add(bare(r, 44, 214, 44, -1.6, 7, 5), rect(-40, 210, W + 80, 20));
      return p.svg('xMidYMax slice');
    },
    // 灯の塔：塔の上の火、下に小さな街の灯
    tower() {
      const p = Pic(`0 0 ${W} ${HT}`), r = rng(91);
      p.add(sky(p, [[0, '#07080b'], [0.6, '#141820'], [1, '#1f232c']]), stars(r, 90, 160));
      p.add(land(r, 186, 4, '#0f1115').s);
      for (let i = 0; i < 70; i++) p.add(circ(r() * W, 188 + r() * 24, 0.8, LIT, r1(0.4 + r() * 0.5)));
      p.add(rect(-40, 170, W + 80, 60));
      for (let x = -30; x < W + 30; x += 44) p.add(rect(x, 156, 24, 16));
      for (const x of [140, 340]) p.add(path(`M${x - 14} 156Q${x} 168 ${x + 14} 156Z`), flame(x, 157, 5));
      const j = pose({ head: [58, 22] });
      p.add(at(robe(j, 116, 20) + body(j, { noLegs: true }) + hood(j), 392, 172, 0.5));
      return p.svg('xMidYMax slice');
    },
    // 灯の通り：並ぶ街灯と、吊り看板
    street() {
      const p = Pic(`0 0 ${W} ${HT}`), r = rng(101);
      p.add(sky(p, [[0, '#0d0c0b'], [0.6, '#1f1a16'], [1, '#2c241d']]));
      for (let x = 196; x < 286;) { const w = 10 + r() * 10; p.add(house(r, x, 150, w, 14 + r() * 16, '#161210', 0.4)); x += w; }
      p.add(poly([[-40, -10], [200, 70], [200, 160], [-40, 240]], '#100d0b'), poly([[520, -10], [280, 70], [280, 160], [520, 240]], '#100d0b'));
      for (let i = 0; i < 4; i++) {
        const k = 1 - i * 0.22, xl = 40 + i * 46, xr = W - xl, base = 222 - i * 20, h = 70 * k;
        for (const x of [xl, xr]) p.add(line([[x, base], [x, base - h]], 2.4 * k), glow(x, base - h - 3 * k, 26 * k), rect(x - 3 * k, base - h - 7 * k, 6 * k, 8 * k), rect(x - 1.8 * k, base - h - 5.6 * k, 3.6 * k, 5 * k, LIT, 0.95));
      }
      const signs = [
        [70, 56, path('M-6 4H6V2H2V-2H-2V2H-6Z', '#7a6648')],
        [130, 76, path('M-5 -5H5V5H-5Z', '#7a6648') + line([[-5, -2], [5, -2]], 0.8, '#100d0b')],
        [350, 76, path('M0 -6Q6 -2 0 6Q-6 -2 0 -6Z', '#7a6648')],
        [410, 56, rect(-2, -6, 4, 10, '#7a6648') + poly([[-4, -6], [0, -9], [4, -6]], '#7a6648')],
      ];
      for (const [x, y, sym] of signs) p.add(line([[x, y - 14], [x, y - 9]], 1), rect(x - 10, y - 9, 20, 18), g(sym, `translate(${x} ${y})`));
      p.add(poly([[-40, 240], [200, 160], [280, 160], [520, 240]], '#0b0a09'));
      for (let i = 1; i < 8; i++) p.add(line([[240 - i * 34, 230], [240 - i * 4, 160]], 0.5, '#1c1814'), line([[240 + i * 34, 230], [240 + i * 4, 160]], 0.5, '#1c1814'));
      return p.svg('xMidYMax slice');
    },
    // 施療院：並んだ寝台、吊るした薬草、窓の光
    clinic() {
      const p = Pic(`0 0 ${W} ${HT}`), r = rng(111);
      p.add(sky(p, [[0, '#141210'], [1, '#26221d']]));
      for (const x of [120, 320]) p.add(rect(x, 34, 44, 80, '#a9a294', 0.3), poly([[x, 114], [x + 44, 114], [x + 10, 220], [x - 50, 220]], '#cfc8b6', 0.05), rect(x + 20, 34, 3, 80, '#141210'));
      p.add(rect(-40, 14, W + 80, 5));
      for (let x = 30; x < 460; x += 34 + r() * 20) p.add(line([[x, 18], [x, 30]], 0.8), poly([[x - 5, 30], [x + 5, 30], [x, 48]]));
      for (const [x, k] of [[70, 1], [220, 0.9], [380, 1.05]]) {
        p.add(g(rect(-36, -22, 72, 10, '#d0c9b8', 0.13) + rect(-38, -14, 76, 8) + rect(-38, -30, 5, 34) + rect(33, -22, 5, 26) + rect(-36, -6, 3, 14) + rect(33, -6, 3, 14), `translate(${x} ${200}) scale(${k})`));
      }
      p.add(personAt(300, 210, 0.66, { le: [50, 50], lh: [56, 58], re: [70, 50], rh: [64, 58] }, {}, ell(60, 60, 8, 3)));
      p.add(rect(-40, 206, W + 80, 30));
      return p.svg('xMidYMax slice');
    },
    // 鍛冶場：赤い炉、金床、槌を振り上げる鍛冶屋
    smith() {
      const p = Pic(`0 0 ${W} ${HT}`), r = rng(121);
      p.add(sky(p, [[0, '#0b0807'], [1, '#1a110c']]), ember(110, 150, 190, 0.85));
      p.add(path('M40 220L40 120Q40 104 60 100L60 20L160 20L160 100Q180 104 180 120L180 220Z'), path('M80 170Q80 140 110 140Q140 140 140 170Z', '#e0622f', 0.9), ember(110, 160, 50));
      p.add(path('M222 198L226 182L210 178Q216 168 240 168L292 168Q300 176 290 182L276 184L280 198Z'), rect(238, 198, 30, 24));
      const j = pose({ le: [48, 30], lh: [56, 14], re: [70, 30], rh: [62, 14] });
      p.add(at(body(j, { sw: 25, hw: 17, lw: 8.5, aw: 6.6 }) + line([[59, 14], [59, -2]], 2.4) + rect(52, -8, 14, 7), 340, 216, 0.8));
      p.add(line([[420, 40], [440, 100]], 1.6), line([[436, 40], [418, 100]], 1.6), line([[452, 50], [452, 90]], 2), rect(446, 44, 12, 8), line([[466, 50], [466, 84]], 2), rect(461, 44, 10, 7));
      for (let i = 0; i < 18; i++) p.add(circ(240 + (r() - 0.5) * 70, 140 + r() * 30, 0.8 + r(), '#f0a050', r1(0.4 + r() * 0.6)));
      p.add(rect(-40, 214, W + 80, 20));
      return p.svg('xMidYMax slice');
    },
    // 記録所：帳面の棚、はしご、ろうそくの机
    records() {
      const p = Pic(`0 0 ${W} ${HT}`), r = rng(131);
      p.add(sky(p, [[0, '#0d0b09'], [1, '#1c1712']]), circ(240, 170, 110, p.rad([[0, LIT, 0.2], [1, LIT, 0]])));
      for (const [x0, x1] of [[-40, 170], [310, 520]]) {
        for (let y = 30; y < 210; y += 36) {
          p.add(rect(x0, y + 30, x1 - x0, 4));
          for (let x = x0 + 4; x < x1 - 6;) { const w = 4 + r() * 4, h = 18 + r() * 10; p.add(rect(x, y + 30 - h, w, h, r() < 0.5 ? '#120f0c' : INK), rect(x + 1, y + 30 - h + 4, w - 2, 0.8, '#bdb39c', 0.15)); x += w + 0.8; }
        }
      }
      p.add(line([[150, 220], [178, 20]], 3), line([[170, 220], [198, 20]], 3));
      for (let y = 40; y < 220; y += 22) p.add(line([[178 - (y - 20) * 0.14, y], [198 - (y - 20) * 0.14, y]], 2));
      p.add(personAt(270, 210, 0.66, { head: [58, 24], neck: [59, 32], le: [50, 50], lh: [44, 62], re: [70, 52], rh: [62, 64] }));
      p.add(rect(196, 176, 110, 50), rect(212, 166, 30, 10, '#bdb39c', 0.25), rect(280, 160, 4, 16, '#d8d0c0', 0.8), flame(282, 160, 2.4));
      return p.svg('xMidYMax slice');
    },
    // 見張り台：柵の向こうに、丘・森・霧・港・山
    watch() {
      const p = Pic(`0 0 ${W} ${HT}`), r = rng(141);
      p.add(sky(p, [[0, '#14110f'], [0.5, '#3a2f25'], [0.85, '#6a5238'], [1, '#7a5f40']]));
      p.add(peaks(r, 160, 56, 3, '#2a1d17', null, 360, 520), chain([392, 118], [470, 112], 8, 2, '#2a1d17', 0.9), ember(430, 112, 26, 0.5));
      p.add(land(r, 166, 8, '#3a2e22').s);
      p.add(line([[54, 150], [54, 134]], 2, '#2a221a'), line([[54, 136], [62, 128]], 1, '#2a221a'), line([[54, 136], [46, 142]], 1, '#2a221a'));
      for (let x = 110; x < 190; x += 8) p.add(pine(x + r() * 4, 168, 18 + r() * 10, '#221c16'));
      p.add(ell(250, 156, 52, 10, '#b9b5aa', 0.4), ell(236, 152, 30, 8, '#c9c5ba', 0.35), ell(272, 154, 26, 6, '#c9c5ba', 0.3));
      for (const [x, a] of [[318, 12], [334, -14], [346, 20]]) p.add(g(line([[0, 0], [0, -20]], 1, '#2a221a') + path('M-8 0Q0 5 8 0Z', '#2a221a'), `translate(${x} 166) rotate(${a})`));
      p.add(land(r, 196, 4, '#1a1510').s);
      p.add(rect(-40, 200, W + 80, 40), rect(-40, 172, W + 80, 4), rect(-40, 186, W + 80, 3));
      for (let x = 0; x < W + 40; x += 80) p.add(rect(x, 166, 8, 70));
      return p.svg('xMidYMax slice');
    },
    // やすらぎの家：白い部屋、格子の小窓、水の入った杯
    jail() {
      const p = Pic(`0 0 ${W} ${HT}`);
      p.add(sky(p, [[0, '#3d3b37'], [1, '#2a2825']]), circ(330, 50, 90, p.rad([[0, '#ece8df', 0.22], [1, '#ece8df', 0]])));
      p.add(rect(300, 28, 60, 42, '#d8d4ca', 0.7), poly([[300, 70], [360, 70], [300, 220], [180, 220]], '#ece8df', 0.06));
      for (let x = 310; x < 360; x += 12) p.add(rect(x, 28, 2.4, 42, '#1a1917'));
      p.add(rect(30, 168, 120, 10, '#1a1917'), rect(30, 152, 6, 26, '#1a1917'), rect(144, 160, 6, 18, '#1a1917'), rect(36, 162, 108, 6, '#d6d1c6', 0.25));
      p.add(rect(220, 178, 70, 5, '#1a1917'), rect(226, 183, 4, 30, '#1a1917'), rect(280, 183, 4, 30, '#1a1917'));
      p.add(path('M248 178L246 158L262 158L260 178Z', '#cfd8d6', 0.45), rect(247, 164, 14, 0.8, '#ffffff', 0.5));
      p.add(rect(400, 90, 50, 124, '#1a1917'), rect(416, 110, 18, 10, '#3d3b37'), rect(-40, 212, W + 80, 20, '#1a1917'));
      return p.svg('xMidYMax slice');
    },
    // 王の宴：長い卓、ろうそく、奥の玉座。金貨とパン
    feast() {
      const p = Pic(`0 0 ${W} ${HT}`), r = rng(151);
      p.add(sky(p, [[0, '#120a08'], [0.6, '#2a1410'], [1, '#3a1d14']]), circ(240, 80, 160, p.rad([[0, LIT, 0.18], [1, LIT, 0]])));
      for (const x of [60, 140, 340, 420]) p.add(path(`M${x - 12} -10L${x + 12} -10L${x + 12} 90L${x} 80L${x - 12} 90Z`, '#1a0c09'));
      p.add(path('M214 132L214 54L226 40L240 26L254 40L266 54L266 132Z'), poly([[226, 40], [222, 30], [230, 36]]), poly([[254, 40], [258, 30], [250, 36]]));
      p.add(at(body(pose({ hip: [60, 70], lk: [48, 76], lf: [46, 104], rk: [72, 76], rf: [74, 104] }), { sw: 24 }), 240, 150, 0.62), poly([[233, 82], [235, 76], [238, 80], [240, 74], [242, 80], [245, 76], [247, 82]], LIT, 0.85));
      p.add(poly([[96, 240], [206, 136], [274, 136], [384, 240]]), poly([[96, 240], [206, 136], [210, 136], [104, 240]], '#3a1d14', 0.6));
      for (let i = 0; i < 6; i++) {
        const t = i / 6, k = 0.4 + t * 0.9, yl = 140 + t * 88, xl = 206 - t * 104, xr = 274 + t * 104;
        for (const x of [xl + 10 * k, xr - 10 * k]) p.add(rect(x - 1.2 * k, yl - 10 * k, 2.4 * k, 10 * k, '#d8c8a8', 0.6), flame(x, yl - 10 * k, 1.6 * k));
      }
      for (let i = 0; i < 7; i++) {
        const t = (i + 0.5) / 7, y = 140 + t * 90, xl = 206 - t * 104 - 16, xr = 274 + t * 104 + 16, k = 0.4 + t;
        p.add(circ(xl, y - 12 * k, 5 * k), rect(xl - 7 * k, y - 8 * k, 14 * k, 14 * k), circ(xr, y - 12 * k, 5 * k), rect(xr - 7 * k, y - 8 * k, 14 * k, 14 * k));
      }
      p.add(ell(220, 200, 12, 5), ell(256, 206, 10, 4.5));
      for (let i = 0; i < 9; i++) p.add(circ(232 + r() * 22, 196 + r() * 18, 2, LIT, 0.7));
      return p.svg('xMidYMax slice');
    },
    // 死：暗い野に、突き立った剣
    death() {
      const p = Pic(`0 0 ${W} ${HT}`), r = rng(161);
      p.add(sky(p, [[0, '#050505'], [0.6, '#141414'], [1, '#2a2826']]), land(r, 198, 3).s);
      p.add(path('M200 202Q240 186 280 202Z'), sword(242, 104, 240, 198, INK, 4.4), path('M244 118Q266 118 280 132Q266 128 258 134Q252 126 244 126Z'));
      return p.svg('xMidYMax slice');
    },
    // ---------- 外の6か所
    // 風の丘：風になびく草、風車の跡、白い羊、凧。てっぺんに小さく案山子
    hill() {
      const p = Pic(`0 0 ${W} ${HT}`), r = rng(171);
      p.add(sky(p, [[0, '#1b1a19'], [0.5, '#3f392f'], [0.82, '#6e5f45'], [1, '#7f6a48']]));
      p.add(poly([[116, 44], [124, 52], [116, 62], [108, 52]], '#14110e'), stroke('M116 62Q130 90 170 100Q200 106 230 140', 0.6, '#14110e', 0.6), stroke('M116 62Q112 70 118 76Q112 82 116 88', 1, '#14110e'));
      const far = land(r, 150, 14, '#3a342b');
      p.add(far.s, at(FIGS.scarecrow(), 384, far.hy(384) + 1, 0.22, 0.85));
      const mid = land(r, 174, 12, '#221e19');
      p.add(mid.s, rect(130, mid.hy(140) - 30, 16, 32, '#221e19'), poly([[128, mid.hy(140) - 30], [138, mid.hy(140) - 40], [148, mid.hy(140) - 30]], '#221e19'));
      const hx = 138, hy0 = mid.hy(140) - 34;
      p.add(line([[hx, hy0], [hx - 22, hy0 - 18]], 2.4, '#221e19'), line([[hx, hy0], [hx + 20, hy0 + 14]], 2.4, '#221e19'), line([[hx, hy0], [hx + 9, hy0 - 12]], 2.4, '#221e19'));
      for (let x = 200; x < 340; x += 7) p.add(rect(x, mid.hy(x) - 5, 6, 5, '#1a1713'));
      for (let i = 0; i < 9; i++) { const x = 250 + r() * 180, y = mid.hy(x) + 6 + r() * 8; p.add(ell(x, y, 4.2, 2.8, '#cfc6b2', 0.55), circ(x - 4, y - 0.8, 1.4, '#1a1713')); }
      const near = land(r, 202, 6);
      p.add(near.s, grass(r, -30, 510, 200, 110, 18, INK, 7));
      return p.svg('xMidYMax slice');
    },
    // 眠りの森：重なる針葉樹、差しこむ光、垂れた苔
    forest() {
      const p = Pic(`0 0 ${W} ${HT}`), r = rng(181);
      p.add(sky(p, [[0, '#0b0c0a'], [0.6, '#1a1d16'], [1, '#262a1f']]));
      for (const x of [150, 250, 330]) p.add(poly([[x, -10], [x + 26, -10], [x - 30, 220], [x - 70, 220]], '#cfd6bd', 0.05));
      for (let x = -20; x < W + 20; x += 13) p.add(pine(x + r() * 6, 172 - r() * 6, 62 + r() * 30, '#1d2119'));
      p.add(band(p, 140, 50, '#7d8a74', 0.12));
      for (let x = -10; x < W + 20; x += 30 + r() * 14) if (x < 200 || x > 280) p.add(pine(x, 200, 96 + r() * 40, '#10130e'));
      p.add(poly([[200, 230], [232, 180], [248, 180], [292, 230]], '#2a2d22', 0.55));
      p.add(rect(6, -10, 28, 240), rect(436, -10, 36, 240), line([[34, 60], [80, 48]], 4), line([[436, 80], [396, 66]], 4));
      for (const [x, y, L] of [[52, 54, 30], [66, 50, 22], [410, 72, 34], [424, 76, 20], [22, 40, 26]]) p.add(line([[x, y], [x + 2, y + L]], 1, INK, 0.8));
      p.add(land(r, 208, 3).s);
      return p.svg('xMidYMax slice');
    },
    // 霧の原：白い霧の帯。遠くに、羊飼いに連れられた列
    mist() {
      const p = Pic(`0 0 ${W} ${HT}`), r = rng(191);
      p.add(sky(p, [[0, '#262829'], [0.55, '#3b3e3d'], [1, '#4d504c']]));
      p.add(land(r, 168, 3, '#34363a').s);
      for (let i = 0; i < 7; i++) p.add(at(body(STAND), 150 + i * 26, 168, 0.22, r1(0.32 - i * 0.035)));
      p.add(at(FIGS.shepherd(), 124, 168, 0.3, 0.35));
      p.add(band(p, 96, 60, '#9a9d96', 0.25), band(p, 134, 50, '#a7aaa2', 0.32), band(p, 168, 40, '#b1b3ab', 0.22));
      p.add(line([[60, 214], [66, 150]], 2.4, '#121313'), line([[66, 152], [78, 150]], 1.6, '#121313'), line([[76, 151], [76, 156]], 0.7, '#121313'), bell(76, 160, 3, '#121313'));
      p.add(land(r, 212, 3, '#101111').s, grass(r, -30, 510, 212, 120, 34, '#121313', 2));
      return p.svg('xMidYMax slice');
    },
    // 沈んだ神殿：水に沈んだ柱とアーチ、傾いた鐘楼
    chapel() {
      const p = Pic(`0 0 ${W} ${HT}`), r = rng(201);
      p.add(sky(p, [[0, '#0c1012'], [0.55, '#1c2628'], [1, '#2f3d3b']]));
      const c = '#141c1d';
      let fa = rect(150, 110, 180, 60, c) + path('M150 110L240 62L330 110Z', c);
      fa += path('M206 170V128Q240 96 274 128V170Z', '#22302f');
      for (let i = 0; i < 6; i++) {
        const x = 156 + i * 31, broken = i === 1 || i === 4, top = broken ? 120 + r() * 10 : 96;
        fa += rect(x, top, 11, 170 - top, c) + (broken ? poly([[x, top], [x + 4, top - 6], [x + 7, top - 2], [x + 11, top - 8], [x + 11, top]], c) : rect(x - 2, top - 4, 15, 5, c));
      }
      fa += g(rect(384, 70, 22, 100, c) + poly([[380, 70], [395, 46], [410, 70]], c) + bell(395, 84, 6, '#22302f'), 'rotate(9 395 170)');
      p.add(fa, rect(-40, 160, W + 80, 70, p.lin([[0, '#1c2627'], [1, '#0b0f10']])), g(fa, 'translate(0 320) scale(1 -1)', 0.22));
      for (let i = 0; i < 18; i++) p.add(rect(r() * W, 166 + r() * 46, 8 + r() * 30, 0.8, '#9fb3ae', 0.12));
      for (const [x, w, h] of [[30, 20, 48], [84, 14, 30], [428, 24, 56]]) p.add(rect(x, 196 - h, w, h + 40), poly([[x, 196 - h], [x + w * 0.3, 190 - h], [x + w * 0.6, 196 - h + 3], [x + w, 192 - h], [x + w, 196 - h]]), rect(x, 200, w, h * 0.4, INK, 0.25));
      for (let i = 0; i < 6; i++) p.add(ell(140 + r() * 240, 196 + r() * 18, 6 + r() * 5, 1.6, INK, 0.7));
      return p.svg('xMidYMax slice');
    },
    // 干上がった港：ひび割れた泥、傾いた船、灯のない灯台、遠くに鯨の骨
    port() {
      const p = Pic(`0 0 ${W} ${HT}`), r = rng(211);
      p.add(sky(p, [[0, '#17130f'], [0.5, '#352b21'], [0.85, '#634d35'], [1, '#6f563a']]));
      for (let i = 0; i < 6; i++) p.add(stroke(`M${30 + i * 9} 158Q${24 + i * 9} ${142 - i} ${34 + i * 9} ${132 - i * 1.5}`, 1.6, '#2a221a', 0.8));
      p.add(path('M380 162Q400 138 440 136Q470 140 500 162Z', '#1a1511'), path('M424 140L428 84L444 84L448 140Z', '#1a1511'), rect(424, 72, 24, 12, '#1a1511'), poly([[422, 72], [436, 62], [450, 72]], '#1a1511'));
      p.add(rect(-40, 158, W + 80, 72, p.lin([[0, '#2a2219'], [1, '#120e0b']])));
      for (let i = 0; i < 14; i++) { let x = r() * W, y = 176 + r() * 40; const ps = [[x, y]]; for (let k = 0; k < 4; k++) { x += 8 + r() * 14; y += (r() - 0.5) * 8; ps.push([x, y]); } p.add(line(ps, 0.7, '#4a3c2c', 0.45)); }
      for (let x = 30; x < 170; x += 14) p.add(rect(x, 136 + (x % 3) * 2, 3.5, 40, '#140f0c'));
      p.add(rect(26, 134, 64, 4, '#140f0c'), g(rect(0, 0, 50, 4, '#140f0c'), 'translate(96 136) rotate(14)'));
      p.add(g(path('M-40 0Q-34 22 0 24Q34 22 40 0Z', '#120e0b') + line([[0, 2], [0, -60]], 2.4, '#120e0b') + line([[-20, -40], [18, -46]], 1.4, '#120e0b') + stroke('M0 -58L30 -20', 0.6, '#120e0b'), 'translate(230 170) rotate(12)'));
      p.add(g(path('M-60 0Q-50 34 0 36Q50 34 60 0Z') + line([[0, 2], [0, -84]], 3) + line([[0, -40], [-30, -60]], 1.6) + line([[0, -70], [24, -76]], 1.6), 'translate(356 196) rotate(-17)'));
      p.add(g(path('M-24 0Q-20 12 0 13Q20 12 24 0Z'), 'translate(70 210) rotate(-8)'), land(r, 222, 3).s);
      return p.svg('xMidYMax slice');
    },
    // 鎖の山：赤い空、尖った峰、峰と峰をつなぐ大きな鎖、舞う火の粉。頂に竜
    mountain() {
      const p = Pic(`0 0 ${W} ${HT}`), r = rng(221);
      p.add(sky(p, [[0, '#0b0807'], [0.5, '#241210'], [0.85, '#55231a'], [1, '#6a2a1b']]), ember(240, 210, 240, 0.4));
      p.add(peaks(r, 160, 60, 5, '#1f0f0c'));
      p.add(poly([[290, 170], [346, 54], [356, 60], [410, 170]], '#1a0d0b'), at(FIGS.ashbeast(), 350, 66, 0.26, 0.9));
      p.add(chain([60, 92], [344, 60], 40, 5, '#1a0d0b', 2.2), chain([356, 62], [480, 100], 26, 5, '#1a0d0b', 2.2));
      p.add(peaks(r, 196, 66, 4, '#120807'));
      for (let i = 0; i < 46; i++) p.add(circ(r() * W, 40 + r() * 170, 0.6 + r() * 1.1, '#e0622f', r1(0.3 + r() * 0.6)));
      p.add(path(`M-40 230L-40 204L60 196L90 206L160 200L230 210L300 198L380 206L520 196L520 230Z`));
      return p.svg('xMidYMax slice');
    },
  };

  const cache = {};
  function scene(key) {
    if (!S[key]) return '';
    return cache[key] || (cache[key] = S[key]());
  }
  function figure(key) {
    const k = `f:${key}`;
    if (cache[k]) return cache[k];
    if (!FIGS[key]) return '';
    const p = Pic('0 0 120 120');
    p.add(FIGS[key]());
    return (cache[k] = p.svg('xMidYMax meet'));
  }
  return { scene, figure, scenes: Object.keys(S), figures: Object.keys(FIGS) };
})();
