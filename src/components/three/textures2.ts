/* High-detail canvas textures for the v2 sushi models (generated on the client, no downloads). */
import { canvasTexture } from './textures';

type Ctx = CanvasRenderingContext2D;
type Rand = () => number;

function speckle(c: Ctx, r: Rand, w: number, h: number, n: number, colors: string[], min = 0.6, max = 2.4) {
  for (let i = 0; i < n; i++) {
    c.fillStyle = colors[Math.floor(r() * colors.length)];
    const s = min + r() * (max - min);
    c.beginPath();
    c.ellipse(r() * w, r() * h, s, s * (0.4 + r() * 0.7), r() * 3, 0, Math.PI * 2);
    c.fill();
  }
}

/** Salmon flesh: warm orange-pink gradient with soft, curved white fat lines (myosepta). */
function salmonFlesh(c: Ctx, r: Rand, w: number, h: number, spacing: number, angle: number, rough = false) {
  if (rough) {
    c.fillStyle = '#3a3a3a';
    c.fillRect(0, 0, w, h);
  } else {
    const g = c.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#fb7f45');
    g.addColorStop(0.45, '#ee5f2c');
    g.addColorStop(1, '#dc4a22');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    speckle(c, r, w, h, 900, ['rgba(255,190,150,0.25)', 'rgba(200,60,20,0.18)'], 2, 7);
  }
  c.save();
  c.translate(w / 2, h / 2);
  c.rotate(angle);
  const span = Math.max(w, h) * 1.5;
  for (let s = -span; s < span; s += spacing * (0.75 + r() * 0.6)) {
    const lw = 2 + r() * 4;
    const amp = 10 + r() * 16;
    const freq = 0.006 + r() * 0.006;
    c.lineCap = 'round';
    for (const [blur, alpha, wmul] of [[12, 0.16, 2.6], [4, 0.32, 1.2], [0, 0.5, 0.5]] as const) {
      c.shadowBlur = rough ? 0 : blur;
      c.shadowColor = 'rgba(255,240,230,0.9)';
      c.strokeStyle = rough ? `rgba(220,220,220,${alpha})` : `rgba(255,236,222,${alpha})`;
      c.lineWidth = lw * wmul;
      c.beginPath();
      for (let t = -span; t <= span; t += 16) {
        const y = s + Math.sin(t * freq + s) * amp + Math.sin(t * freq * 3.1) * amp * 0.25;
        if (t === -span) c.moveTo(t, y);
        else c.lineTo(t, y);
      }
      c.stroke();
    }
  }
  c.restore();
  c.shadowBlur = 0;
}

export const salmonMap = () => canvasTexture('v2-salmon', 1024, 512, (c, w, h, r) => salmonFlesh(c, r, w, h, 78, -0.55), { repeat: [2, 1] });
export const salmonRough = () =>
  canvasTexture('v2-salmon-r', 1024, 512, (c, w, h, r) => salmonFlesh(c, r, w, h, 78, -0.55, true), { repeat: [2, 1], data: true });
/** Cut face of salmon (fills and the outer band on the cut) */
export const salmonCut = () => canvasTexture('v2-salmon-cut', 512, 512, (c, w, h, r) => salmonFlesh(c, r, w, h, 34, 0.9), { repeat: [3, 3] });

export const riceFace = () =>
  canvasTexture('v2-rice-face', 512, 512, (c, w, h, r) => {
    c.fillStyle = '#cfc6b4';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 2200; i++) {
      const x = r() * w, y = r() * h, rx = 9 + r() * 6, ry = 4 + r() * 2.5;
      c.save();
      c.translate(x, y);
      c.rotate(r() * Math.PI);
      const g = c.createLinearGradient(0, -ry, 0, ry);
      g.addColorStop(0, '#fbf8f1');
      g.addColorStop(1, '#d2c7b2');
      c.fillStyle = g;
      c.shadowColor = 'rgba(80,60,30,0.35)';
      c.shadowBlur = 3;
      c.beginPath();
      c.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
  }, { repeat: [2, 2] });

export const creamCheese = () =>
  canvasTexture('v2-cheese', 256, 256, (c, w, h, r) => {
    c.fillStyle = '#f7f2e6';
    c.fillRect(0, 0, w, h);
    speckle(c, r, w, h, 260, ['rgba(255,255,255,0.7)', 'rgba(220,210,185,0.35)'], 3, 12);
  }, { repeat: [3, 3] });

export const cucumberFlesh = () =>
  canvasTexture('v2-cucumber', 256, 256, (c, w, h, r) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#cfe39a');
    g.addColorStop(1, '#a9cf6c');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    speckle(c, r, w, h, 120, ['rgba(255,255,235,0.55)'], 3, 7);
    speckle(c, r, w, h, 300, ['rgba(80,120,40,0.18)'], 1, 3);
  }, { repeat: [4, 4] });

export const crabFlesh = () =>
  canvasTexture('v2-crab', 256, 256, (c, w, h, r) => {
    c.fillStyle = '#fbf6ee';
    c.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 3) {
      c.strokeStyle = `rgba(210,195,175,${0.15 + r() * 0.2})`;
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(w, y + (r() - 0.5) * 4);
      c.stroke();
    }
  }, { repeat: [4, 4] });

export const chickenFlesh = () =>
  canvasTexture('v2-chicken', 256, 256, (c, w, h, r) => {
    c.fillStyle = '#e7c99a';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 400; i++) {
      c.strokeStyle = `rgba(${r() > 0.5 ? '160,110,60' : '250,230,200'},${0.2 + r() * 0.3})`;
      c.lineWidth = 1 + r() * 2;
      const x = r() * w, y = r() * h;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + 20 + r() * 20, y + (r() - 0.5) * 6);
      c.stroke();
    }
  }, { repeat: [4, 4] });

export const eelFlesh = () =>
  canvasTexture('v2-eel', 256, 256, (c, w, h, r) => {
    c.fillStyle = '#8a4a22';
    c.fillRect(0, 0, w, h);
    speckle(c, r, w, h, 300, ['rgba(60,25,8,0.5)', 'rgba(200,130,70,0.35)'], 2, 7);
  }, { repeat: [4, 4] });

export const noriMap = () =>
  canvasTexture('v2-nori', 512, 256, (c, w, h, r) => {
    c.fillStyle = '#10170f';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 2200; i++) {
      c.strokeStyle = r() > 0.55 ? 'rgba(70,96,60,0.32)' : 'rgba(2,6,3,0.55)';
      c.lineWidth = 0.6 + r() * 1.4;
      const x = r() * w, y = r() * h, a = r() * Math.PI, l = 6 + r() * 16;
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + (r() - 0.5) * 6, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l);
      c.stroke();
    }
    speckle(c, r, w, h, 120, ['rgba(120,150,90,0.18)'], 4, 12);
  }, { repeat: [3, 1] });

export const crustMap = () =>
  canvasTexture('v2-crust', 512, 256, (c, w, h, r) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#d9963e');
    g.addColorStop(1, '#b06a22');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    speckle(c, r, w, h, 3200, ['#f2c46c', '#9a5418', '#e8ad55', '#7c400f', '#ffd98c'], 1.5, 5);
  }, { repeat: [2, 1] });

export const avocadoMap = () =>
  canvasTexture('v2-avocado', 512, 256, (c, w, h, r) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#2d5416');
    g.addColorStop(0.15, '#79a332');
    g.addColorStop(0.6, '#bfd068');
    g.addColorStop(1, '#e2e59f');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    speckle(c, r, w, h, 200, ['rgba(255,255,230,0.12)', 'rgba(40,70,20,0.12)'], 3, 9);
  }, { repeat: [1, 1] });

