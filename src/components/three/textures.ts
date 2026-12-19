/* Procedural canvas textures for realistic-looking sushi (no external assets). Client-only. */
import * as THREE from 'three';
import { getQuality } from './quality';

type Ctx = CanvasRenderingContext2D;
type Rand = () => number;

export const rng = (seed: number): Rand => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const hash = (s: string) => [...s].reduce((h, c) => (Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0), 2166136261);

const cache = new Map<string, THREE.CanvasTexture>();

let scale: number | null = null;
function textureScale() {
  if (scale === null) {
    const touch = typeof window !== 'undefined' && window.matchMedia('(hover: none) and (pointer: coarse)').matches;
    scale = !touch ? 1 : getQuality() === 'low' ? 0.5 : 0.75;
  }
  return scale;
}

export function canvasTexture(
  key: string,
  w: number,
  h: number,
  draw: (ctx: Ctx, w: number, h: number, r: Rand) => void,
  opts: { repeat?: [number, number]; data?: boolean } = {}
) {
  const k = `${key}:${w}x${h}`;
  const hit = cache.get(k);
  if (hit) return hit;
  const c = document.createElement('canvas');
  // phones: the same drawing at a lower pixel density (objects cover only a few hundred screen pixels there),
  // which cuts GPU memory for these textures by ~45% (75%) or ~75% (50% on weak phones)
  const s = textureScale();
  c.width = Math.max(16, Math.round(w * s));
  c.height = Math.max(16, Math.round(h * s));
  const ctx = c.getContext('2d')!;
  ctx.scale(c.width / w, c.height / h);
  draw(ctx, w, h, rng(hash(key)));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = opts.data ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  if (opts.repeat) t.repeat.set(opts.repeat[0], opts.repeat[1]);
  cache.set(k, t);
  return t;
}

// ---------------------------------------------------------------- primitives
export function riceGrains(ctx: Ctx, r: Rand, x: number, y: number, w: number, h: number, count: number, bump = false) {
  for (let i = 0; i < count; i++) {
    const gx = x + r() * w;
    const gy = y + r() * h;
    const rx = 5 + r() * 4;
    const ry = 2.4 + r() * 1.6;
    const a = r() * Math.PI;
    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(a);
    if (bump) {
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
      g.addColorStop(0, '#fff');
      g.addColorStop(1, '#555');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.shadowColor = 'rgba(90,70,40,0.35)';
      ctx.shadowBlur = 2;
      ctx.shadowOffsetY = 1;
      const l = 88 + r() * 10;
      const g = ctx.createLinearGradient(0, -ry, 0, ry);
      g.addColorStop(0, `hsl(42, 40%, ${Math.min(99, l + 6)}%)`);
      g.addColorStop(1, `hsl(38, 22%, ${l - 8}%)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.beginPath();
      ctx.ellipse(-rx * 0.25, -ry * 0.35, rx * 0.45, ry * 0.25, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function salmonFill(ctx: Ctx, r: Rand, x: number, y: number, w: number, h: number, angle = -0.6, spacing = 15) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, '#ff8a4c');
  g.addColorStop(0.5, '#f26a2e');
  g.addColorStop(1, '#e4552a');
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate(angle);
  const span = Math.max(w, h) * 1.6;
  for (let s = -span; s < span; s += spacing + r() * 6) {
    ctx.strokeStyle = `rgba(255,236,220,${0.45 + r() * 0.3})`;
    ctx.lineWidth = 2 + r() * 3;
    ctx.beginPath();
    ctx.moveTo(-span, s);
    for (let t = -span; t < span; t += 20) ctx.lineTo(t, s + Math.sin(t * 0.02 + s) * 6);
    ctx.stroke();
  }
  ctx.restore();
}

function noise(ctx: Ctx, r: Rand, w: number, h: number, n: number, colors: string[], min = 1, max = 4) {
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = colors[Math.floor(r() * colors.length)];
    const s = min + r() * (max - min);
    ctx.beginPath();
    ctx.ellipse(r() * w, r() * h, s, s * (0.5 + r() * 0.6), r() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---------------------------------------------------------------- side textures
export const riceSide = () =>
  canvasTexture('rice', 512, 256, (c, w, h, r) => {
    c.fillStyle = '#e9e2d4';
    c.fillRect(0, 0, w, h);
    riceGrains(c, r, -10, -10, w + 20, h + 20, 2600);
  }, { repeat: [3, 1] });

export const riceBump = () =>
  canvasTexture('rice-bump', 512, 256, (c, w, h, r) => {
    c.fillStyle = '#333';
    c.fillRect(0, 0, w, h);
    riceGrains(c, r, -10, -10, w + 20, h + 20, 2600, true);
  }, { repeat: [3, 1], data: true });

export const salmonSide = () =>
  canvasTexture('salmon-side', 512, 256, (c, w, h, r) => {
    salmonFill(c, r, 0, 0, w, h, -0.9, 13);
    for (let i = 0; i < 4; i++) {
      const x = (i * w) / 4 + r() * 20;
      const g = c.createLinearGradient(x - 14, 0, x + 6, 0);
      g.addColorStop(0, 'rgba(120,30,10,0)');
      g.addColorStop(0.8, 'rgba(120,30,10,0.35)');
      g.addColorStop(1, 'rgba(255,220,200,0.4)');
      c.fillStyle = g;
      c.fillRect(x - 14, 0, 20, h);
    }
  }, { repeat: [1, 1] });

export const tobikoSide = () =>
  canvasTexture('tobiko', 512, 256, (c, w, h, r) => {
    c.fillStyle = '#e9e2d4';
    c.fillRect(0, 0, w, h);
    riceGrains(c, r, 0, 0, w, h, 1200);
    for (let i = 0; i < 2600; i++) {
      const x = r() * w, y = r() * h, s = 2.6 + r() * 1.4;
      const g = c.createRadialGradient(x - s * 0.3, y - s * 0.3, 0.2, x, y, s);
      g.addColorStop(0, '#ffd2a0');
      g.addColorStop(0.35, '#ff8524');
      g.addColorStop(1, '#c83a0e');
      c.fillStyle = g;
      c.beginPath();
      c.arc(x, y, s, 0, Math.PI * 2);
      c.fill();
    }
  }, { repeat: [3, 1] });

export const cheeseSide = () =>
  canvasTexture('cheese', 512, 256, (c, w, h, r) => {
    c.fillStyle = '#f5efe2';
    c.fillRect(0, 0, w, h);
    noise(c, r, w, h, 500, ['rgba(255,255,255,0.6)', 'rgba(225,214,190,0.4)'], 4, 14);
    for (let i = 0; i < 26; i++) {
      const x = r() * w, y = r() * h * 0.35, s = 8 + r() * 22;
      const g = c.createRadialGradient(x, y, 0, x, y, s);
      g.addColorStop(0, 'rgba(160,95,30,0.55)');
      g.addColorStop(1, 'rgba(200,140,60,0)');
      c.fillStyle = g;
      c.fillRect(x - s, y - s, s * 2, s * 2);
    }
  }, { repeat: [2, 1] });

export const crustSide = () =>
  canvasTexture('crust', 512, 256, (c, w, h, r) => {
    c.fillStyle = '#c4822f';
    c.fillRect(0, 0, w, h);
    noise(c, r, w, h, 2600, ['#e6a94e', '#a8621e', '#f3c672', '#8a4c16', '#d8973d'], 1.5, 6);
    noise(c, r, w, h, 400, ['rgba(255,235,170,0.8)'], 0.8, 2);
  }, { repeat: [2, 1] });

export const crustBump = () =>
  canvasTexture('crust-bump', 512, 256, (c, w, h, r) => {
    c.fillStyle = '#444';
    c.fillRect(0, 0, w, h);
    noise(c, r, w, h, 2600, ['#fff', '#999', '#222', '#ccc'], 1.5, 6);
  }, { repeat: [2, 1], data: true });

export const noriSide = () =>
  canvasTexture('nori', 512, 256, (c, w, h, r) => {
    c.fillStyle = '#121a14';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 1400; i++) {
      c.strokeStyle = r() > 0.5 ? 'rgba(70,100,70,0.28)' : 'rgba(5,10,6,0.5)';
      c.lineWidth = 0.6 + r();
      const x = r() * w, y = r() * h, a = r() * Math.PI;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + Math.cos(a) * 14, y + Math.sin(a) * 14);
      c.stroke();
    }
  }, { repeat: [2, 1] });

export const avocadoSide = () =>
  canvasTexture('avocado', 512, 256, (c, w, h, r) => {
    const band = 64;
    c.save();
    c.translate(w / 2, h / 2);
    c.rotate(-0.5);
    for (let x = -w; x < w; x += band - 6) {
      const g = c.createLinearGradient(x, 0, x + band, 0);
      g.addColorStop(0, '#2f5a17');
      g.addColorStop(0.12, '#6f9a2e');
      g.addColorStop(0.5, '#b8cc62');
      g.addColorStop(1, '#dfe39a');
      c.fillStyle = g;
      c.fillRect(x, -h * 2, band, h * 4);
      c.fillStyle = 'rgba(20,40,10,0.35)';
      c.fillRect(x + band - 4, -h * 2, 4, h * 4);
    }
    c.restore();
    noise(c, r, w, h, 200, ['rgba(255,255,255,0.08)'], 2, 6);
  }, { repeat: [2, 1] });

export const woodTexture = (key = 'wood', base = '#9a6a42') =>
  canvasTexture(key, 1024, 512, (c, w, h, r) => {
    c.fillStyle = base;
    c.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 2) {
      c.strokeStyle = `rgba(${r() > 0.5 ? '60,35,15' : '210,160,110'},${0.05 + r() * 0.12})`;
      c.lineWidth = 1 + r() * 2;
      c.beginPath();
      c.moveTo(0, y);
      for (let x = 0; x < w; x += 32) c.lineTo(x, y + Math.sin(x * 0.006 + y * 0.05) * 6);
      c.stroke();
    }
  }, { repeat: [1, 1] });

export const leafTexture = () =>
  canvasTexture('leaf', 512, 256, (c, w, h, r) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#1f4d1c');
    g.addColorStop(0.5, '#3f7a2c');
    g.addColorStop(1, '#1d461a');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(190,220,150,0.5)';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(0, h / 2);
    c.lineTo(w, h / 2);
    c.stroke();
    c.lineWidth = 1;
    for (let x = 0; x < w; x += 18 + r() * 8) {
      c.strokeStyle = 'rgba(170,210,130,0.25)';
      c.beginPath();
      c.moveTo(x, h / 2);
      c.quadraticCurveTo(x + 30, h / 4, x + 60, 0);
      c.moveTo(x, h / 2);
      c.quadraticCurveTo(x + 30, (h * 3) / 4, x + 60, h);
      c.stroke();
    }
  });

export const lidLogo = () => {
  const tex = canvasTexture('lid-logo', 1024, 640, (c, w, h, r) => {
    c.fillStyle = '#900000';
    c.fillRect(0, 0, w, h);
    noise(c, r, w, h, 3000, ['rgba(255,255,255,0.018)', 'rgba(0,0,0,0.25)'], 1, 3);
    c.strokeStyle = 'rgba(133,200,104,0.55)';
    c.lineWidth = 3;
    c.strokeRect(40, 40, w - 80, h - 80);
    c.fillStyle = '#ffffff';
    c.textAlign = 'center';
    c.font = '800 110px Montserrat, Inter, sans-serif';
    c.fillText('SUSHİ BANİTO', w / 2, h / 2 + 10);
    c.font = '600 40px Inter, sans-serif';
    c.fillStyle = '#F67626';
    c.fillText('S U S H İ   D E L İ V E R Y', w / 2, h / 2 + 80);
  });
  // paint the real brand logo onto the lid once it loads
  if (!tex.userData.logo) {
    tex.userData.logo = true;
    const img = new Image();
    img.onload = () => {
      const cv = tex.image as HTMLCanvasElement;
      const c = cv.getContext('2d')!;
      c.fillStyle = '#900000';
      c.fillRect(0, 0, cv.width, cv.height);
      c.strokeStyle = 'rgba(246,118,38,0.8)';
      c.lineWidth = 6;
      c.strokeRect(36, 36, cv.width - 72, cv.height - 72);
      const s = cv.height * 0.86;
      c.drawImage(img, (cv.width - s) / 2, (cv.height - s) / 2, s, s);
      tex.needsUpdate = true;
    };
    img.src = '/brand/logo.png';
  }
  return tex;
};

export const shisoTexture = () =>
  canvasTexture('shiso', 512, 512, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, '#2f6b22');
    g.addColorStop(0.5, '#5aa43e');
    g.addColorStop(1, '#2f6b22');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(190,235,160,0.55)';
    c.lineWidth = 6;
    c.beginPath(); c.moveTo(w / 2, h); c.lineTo(w / 2, 0); c.stroke();
    c.lineWidth = 3;
    for (let y = h * 0.85; y > h * 0.1; y -= 44) {
      c.beginPath(); c.moveTo(w / 2, y); c.quadraticCurveTo(w * 0.3, y - 30, w * 0.08, y - 70); c.stroke();
      c.beginPath(); c.moveTo(w / 2, y); c.quadraticCurveTo(w * 0.7, y - 30, w * 0.92, y - 70); c.stroke();
    }
  });

export const canLabel = (color = '#900000', text = 'BANİTO') =>
  canvasTexture(`can-${color}-${text}`, 512, 256, (c, w, h) => {
    c.fillStyle = color;
    c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,255,255,0.9)';
    c.font = '700 64px Inter, sans-serif';
    c.textAlign = 'center';
    c.fillText(text, w / 4, h / 2 + 22);
    c.fillText(text, (w * 3) / 4, h / 2 + 22);
  });

// ---------------------------------------------------------------- cross-sections (caps)
type Outer = 'salmon' | 'tobiko' | 'cheese' | 'crust' | 'avocado' | 'nori' | 'rice';
type Fill = 'salmon' | 'cheese' | 'cucumber' | 'avocado' | 'crab' | 'chicken' | 'eel' | 'shrimp';

function blob(c: Ctx, r: Rand, x: number, y: number, rx: number, ry: number, rot: number) {
  c.beginPath();
  for (let i = 0; i <= 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const k = 1 + (r() - 0.5) * 0.18;
    const px = x + Math.cos(a) * rx * k * Math.cos(rot) - Math.sin(a) * ry * k * Math.sin(rot);
    const py = y + Math.cos(a) * rx * k * Math.sin(rot) + Math.sin(a) * ry * k * Math.cos(rot);
    if (i === 0) c.moveTo(px, py);
    else c.lineTo(px, py);
  }
  c.closePath();
}

function drawFill(c: Ctx, r: Rand, f: Fill, x: number, y: number, s: number) {
  c.save();
  switch (f) {
    case 'salmon':
      blob(c, r, x, y, s * 1.1, s * 0.75, r());
      c.clip();
      salmonFill(c, r, x - s * 2, y - s * 2, s * 4, s * 4, 0.4, 10);
      break;
    case 'shrimp': {
      blob(c, r, x, y, s * 1.1, s * 0.7, r());
      const g = c.createLinearGradient(x - s, y, x + s, y);
      g.addColorStop(0, '#ff9a7a'); g.addColorStop(0.5, '#fff1e8'); g.addColorStop(1, '#ff8460');
      c.fillStyle = g; c.fill();
      break;
    }
    case 'cheese': {
      blob(c, r, x, y, s * 1.05, s * 0.85, r());
      const g = c.createRadialGradient(x - s * 0.3, y - s * 0.3, 1, x, y, s);
      g.addColorStop(0, '#fffaf0'); g.addColorStop(1, '#efdcb8');
      c.shadowColor = 'rgba(90,60,20,0.45)'; c.shadowBlur = 6;
      c.fillStyle = g; c.fill();
      c.shadowColor = 'transparent';
      c.strokeStyle = 'rgba(170,130,70,0.5)'; c.lineWidth = 2; c.stroke();
      break;
    }
    case 'cucumber': {
      c.translate(x, y); c.rotate(r() * 3);
      c.fillStyle = '#2f6b26'; c.fillRect(-s * 0.9, -s * 0.38, s * 1.8, s * 0.76);
      c.fillStyle = '#b5d98a'; c.fillRect(-s * 0.9, -s * 0.24, s * 1.8, s * 0.62);
      c.fillStyle = 'rgba(240,255,220,0.8)';
      for (let i = 0; i < 4; i++) { c.beginPath(); c.ellipse(-s * 0.5 + i * s * 0.35, s * 0.12, 3, 5, 0.5, 0, 7); c.fill(); }
      break;
    }
    case 'avocado': {
      c.translate(x, y); c.rotate(r() * 3);
      c.beginPath(); c.ellipse(0, 0, s, s * 0.5, 0, 0, Math.PI * 2);
      const g = c.createLinearGradient(0, -s * 0.5, 0, s * 0.5);
      g.addColorStop(0, '#3d6e1c'); g.addColorStop(0.25, '#9cc04f'); g.addColorStop(1, '#e3e59b');
      c.fillStyle = g; c.fill();
      break;
    }
    case 'crab': {
      c.translate(x, y); c.rotate(r() * 3);
      c.fillStyle = '#fbf6ef'; c.fillRect(-s, -s * 0.35, s * 2, s * 0.7);
      c.fillStyle = '#e2422c'; c.fillRect(-s, -s * 0.35, s * 2, s * 0.22);
      c.strokeStyle = 'rgba(200,180,160,0.5)';
      for (let i = -s; i < s; i += 6) { c.beginPath(); c.moveTo(i, -s * 0.1); c.lineTo(i, s * 0.35); c.stroke(); }
      break;
    }
    case 'chicken': {
      blob(c, r, x, y, s, s * 0.75, r());
      const g = c.createRadialGradient(x, y, 1, x, y, s);
      g.addColorStop(0, '#f1dcc0'); g.addColorStop(0.7, '#d8b48a'); g.addColorStop(1, '#a8743e');
      c.fillStyle = g; c.fill();
      break;
    }
    case 'eel': {
      blob(c, r, x, y, s * 1.1, s * 0.6, r());
      const g = c.createLinearGradient(x, y - s, x, y + s);
      g.addColorStop(0, '#3a1c0c'); g.addColorStop(0.4, '#7a4320'); g.addColorStop(1, '#efe1cc');
      c.fillStyle = g; c.fill();
      break;
    }
  }
  c.restore();
}

function outerRing(c: Ctx, r: Rand, o: Outer, R: number, cx: number, thick: number) {
  c.save();
  c.beginPath();
  c.arc(cx, cx, R, 0, Math.PI * 2);
  c.arc(cx, cx, R - thick, 0, Math.PI * 2, true);
  c.clip();
  if (o === 'salmon') salmonFill(c, r, 0, 0, cx * 2, cx * 2, 0.8, 10);
  else if (o === 'tobiko') {
    c.fillStyle = '#e8590c'; c.fillRect(0, 0, cx * 2, cx * 2);
    for (let i = 0; i < 1200; i++) { c.fillStyle = r() > 0.5 ? '#ff9a3c' : '#c8400a'; c.beginPath(); c.arc(r() * cx * 2, r() * cx * 2, 3, 0, 7); c.fill(); }
  } else if (o === 'cheese') { c.fillStyle = '#f7f1e4'; c.fillRect(0, 0, cx * 2, cx * 2); }
  else if (o === 'crust') { c.fillStyle = '#c4822f'; c.fillRect(0, 0, cx * 2, cx * 2); noise(c, r, cx * 2, cx * 2, 1500, ['#e6a94e', '#8a4c16', '#f3c672'], 2, 6); }
  else if (o === 'avocado') { c.fillStyle = '#8bb043'; c.fillRect(0, 0, cx * 2, cx * 2); c.fillStyle = '#365f18'; c.beginPath(); c.arc(cx, cx, R, 0, 7); c.arc(cx, cx, R - 5, 0, 7, true); c.fill(); }
  else if (o === 'nori') { c.fillStyle = '#121a14'; c.fillRect(0, 0, cx * 2, cx * 2); }
  c.restore();
}

export function capTexture(kind: string, outer: Outer, fills: Fill[], maki = false) {
  return canvasTexture(`cap-${kind}`, 512, 512, (c, w, _h, r) => {
    const cx = w / 2;
    const R = cx - 1;
    // rice body
    c.save();
    c.beginPath();
    c.arc(cx, cx, R, 0, Math.PI * 2);
    c.clip();
    c.fillStyle = '#e8e1d2';
    c.fillRect(0, 0, w, w);
    riceGrains(c, r, 0, 0, w, w, 3600);
    c.restore();
    const thick = outer === 'rice' ? 0 : outer === 'nori' ? 10 : outer === 'tobiko' ? 14 : 24;
    if (thick) outerRing(c, r, outer, R, cx, thick);
    const inner = maki ? R * 0.42 : R * 0.44;
    if (!maki) {
      c.fillStyle = '#131b15';
      c.beginPath();
      c.arc(cx, cx, inner + 10, 0, Math.PI * 2);
      c.fill();
    }
    c.save();
    c.beginPath();
    c.arc(cx, cx, inner, 0, Math.PI * 2);
    c.clip();
    c.fillStyle = '#d6ccb8';
    c.fillRect(0, 0, w, w);
    riceGrains(c, r, cx - inner, cx - inner, inner * 2, inner * 2, 300);
    const s = inner * 0.66;
    const pos: [number, number][] = fills.length === 1 ? [[0, 0]] : fills.length === 2 ? [[-0.36, 0.06], [0.38, -0.06]] : [[-0.38, -0.26], [0.4, -0.18], [-0.02, 0.42]];
    fills.forEach((f, i) => drawFill(c, r, f, cx + pos[i][0] * inner, cx + pos[i][1] * inner, fills.length === 1 ? s * 1.25 : s));
    c.restore();
    // subtle edge shading
    const g = c.createRadialGradient(cx, cx, R * 0.75, cx, cx, R);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(40,20,10,0.25)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(cx, cx, R, 0, Math.PI * 2);
    c.fill();
  });
}
