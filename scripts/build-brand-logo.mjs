/**
 * 品牌字标 / 图标资产管线（一次性生成器，Node 版）
 *
 * 为什么要这个脚本：用户提供的 logo 是「白底字标」，直接放到页面上会带一块白方块，
 * 与页面背景产生色差。这里把白底按合成公式反解成真正的 alpha：
 *     合成像素 = a * 墨色 + (1 - a) * 白
 * 每个像素在调色板里反解出最匹配的墨色与不透明度，产出没有白边光晕的透明 PNG，
 * 可以干净地叠在任意背景（浅色/深色）上，做到与页面零色差。
 *
 * 产出：
 *   public/logo.png        浅色主题字标：墨色保留原图墨色（3x 显示尺寸）
 *   public/logo-dark.png   深色主题反白字标：字标墨色 → 近白 #e4e7ec
 *   src/app/icon.png       192x192 应用图标：同一字标的图形部分（白底圆角砖）
 *   src/app/favicon.ico    32 / 64 双尺寸 favicon，与 icon.png 同源
 * 彩虹图形各版本共用原色，不做重新调色。
 *
 * 用法：node scripts/build-brand-logo.mjs
 */
import fs from "node:fs";
import zlib from "node:zlib";

/* ---------------- PNG 解码（只支持本项目会用到的 8bit RGB/RGBA、非隔行） ---------------- */
function decodePng(file) {
  const buf = fs.readFileSync(file);
  let pos = 8;
  const idat = [];
  let w = 0, h = 0, colorType = 2, depth = 8;
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.subarray(pos + 4, pos + 8).toString("ascii");
    const data = buf.subarray(pos + 8, pos + 8 + len);
    if (type === "IHDR") {
      w = data.readUInt32BE(0); h = data.readUInt32BE(4);
      depth = data[8]; colorType = data[9];
    } else if (type === "IDAT") idat.push(data);
    else if (type === "IEND") break;
    pos += 12 + len;
  }
  if (depth !== 8) throw new Error(`不支持的位深 ${depth}`);
  const ch = { 2: 3, 6: 4 }[colorType];
  if (!ch) throw new Error(`不支持的颜色类型 ${colorType}`);
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = w * ch;
  const out = new Uint8Array(w * h * 3);
  let prev = new Uint8Array(stride);
  // 逐行反滤波：PNG 的五种行滤波器
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)];
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    const cur = new Uint8Array(stride);
    for (let i = 0; i < stride; i++) {
      const a = i >= ch ? cur[i - ch] : 0;      // 左
      const b = prev[i];                         // 上
      const c = i >= ch ? prev[i - ch] : 0;      // 左上
      let v = line[i];
      if (f === 1) v += a;
      else if (f === 2) v += b;
      else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) {                         // Paeth
        const p = a + b - c;
        const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      cur[i] = v & 0xff;
    }
    for (let x = 0; x < w; x++) {
      const s = x * ch, d = (y * w + x) * 3;
      out[d] = cur[s]; out[d + 1] = cur[s + 1]; out[d + 2] = cur[s + 2];
    }
    prev = cur;
  }
  return { w, h, rgb: out };
}

/* ---------------- PNG / ICO 编码 ---------------- */
const crcTable = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
function encodePng(w, h, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6; // 8bit RGBA
  const rows = [];
  for (let y = 0; y < h; y++) {
    rows.push(Buffer.from([0]), Buffer.from(rgba.subarray(y * w * 4, (y + 1) * w * 4)));
  }
  const idat = zlib.deflateSync(Buffer.concat(rows), { level: 9 });
  return Buffer.concat([
    Buffer.from("89504e470d0a1a0a", "hex"),
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
/** ICO 容器：多尺寸条目，每帧直接塞 PNG 数据（Windows / 各浏览器均支持） */
function encodeIco(frames) {
  const HEADER = 6, DIR = 16;
  const header = Buffer.alloc(HEADER);
  header.writeUInt16LE(0, 0);           // reserved
  header.writeUInt16LE(1, 2);           // type = icon
  header.writeUInt16LE(frames.length, 4);
  const dirs = [];
  let offset = HEADER + DIR * frames.length;
  frames.forEach((f) => {
    const d = Buffer.alloc(DIR);
    d[0] = f.size >= 256 ? 0 : f.size;  // 0 表示 256
    d[1] = f.size >= 256 ? 0 : f.size;
    d[2] = 0; d[3] = 0;                 // 调色板数 / 保留
    d.writeUInt16LE(1, 4);              // color planes
    d.writeUInt16LE(32, 6);             // 位深
    d.writeUInt32LE(f.png.length, 8);
    d.writeUInt32LE(offset, 12);
    offset += f.png.length;
    dirs.push(d);
  });
  return Buffer.concat([header, ...dirs, ...frames.map((f) => f.png)]);
}

/* ---------------- 白底反解：像素 → (墨色, alpha) ---------------- */
function extractInk(src, box) {
  const { w: W, rgb } = src;
  const { x0, y0, cw, ch } = box;
  const px = cw * ch;

  // 1) 调色板：统计成片出现的墨色（抗锯齿过渡色因为不成片会被排除）
  const hist = new Map();
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      const s = ((y + y0) * W + (x + x0)) * 3;
      const r = rgb[s], g = rgb[s + 1], b = rgb[s + 2];
      if (r >= 244 && g >= 244 && b >= 244) continue;
      const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
      hist.set(key, (hist.get(key) || 0) + 1);
    }
  }
  const palette = [...hist.entries()]
    .filter(([, n]) => n >= px / 400)           // 面积占比 ≥ 0.25% 才算主体色
    .map(([k, n]) => ({
      r: ((k >> 8) & 0xf) * 16 + 8,
      g: ((k >> 4) & 0xf) * 16 + 8,
      b: (k & 0xf) * 16 + 8,
      n,
    }))
    .filter((c) => !(c.r > 230 && c.g > 230 && c.b > 230))
    .sort((a, b) => b.n - a.n)
    .slice(0, 14);

  // 2) 字标墨色 = 调色板里最暗且低饱和的那个（彩虹色饱和度高，不会被误选）
  let wordIdx = 0, darkest = Infinity;
  palette.forEach((c, i) => {
    const mx = Math.max(c.r, c.g, c.b), mn = Math.min(c.r, c.g, c.b);
    const lum = 0.299 * c.r + 0.587 * c.g + 0.114 * c.b;
    if (mx - mn <= 60 && lum < darkest) { darkest = lum; wordIdx = i; }
  });

  // 3) 逐像素在「白色 → 墨色」的线段上反解 alpha，并挑残差最小的墨色
  const alpha = new Float32Array(px);
  const ink = new Float32Array(px * 3);   // 预乘后的墨色（ink * alpha）
  const wordness = new Float32Array(px);  // 该像素有多少比例属于字标
  // 顺便统计字标实心像素的平均色：调色板色是分桶中心，会有偏差，真实墨色以这里为准
  let wordR = 0, wordG = 0, wordB = 0, wordN = 0;
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      const s = ((y + y0) * W + (x + x0)) * 3;
      const p = y * cw + x;
      const r = rgb[s], g = rgb[s + 1], b = rgb[s + 2];
      if (r >= 250 && g >= 250 && b >= 250) continue; // 纯白 → 全透明

      let bestA = 0, bestErr = Infinity, best = -1;
      for (let k = 0; k < palette.length; k++) {
        const c = palette[k];
        const dr = c.r - 255, dg = c.g - 255, db = c.b - 255;
        const den = dr * dr + dg * dg + db * db;
        if (den < 1e-6) continue;
        let a = ((r - 255) * dr + (g - 255) * dg + (b - 255) * db) / den;
        a = Math.max(0, Math.min(1, a));
        const er = r - (a * c.r + (1 - a) * 255);
        const eg = g - (a * c.g + (1 - a) * 255);
        const eb = b - (a * c.b + (1 - a) * 255);
        const err = er * er + eg * eg + eb * eb;
        if (err < bestErr) { bestErr = err; bestA = a; best = k; }
      }
      if (best < 0 || bestA < 0.03 || bestErr > 3 * 18 * 18) continue; // 拟合不可信 → 当背景

      const c = palette[best];
      alpha[p] = bestA;
      ink[p * 3] = c.r * bestA;
      ink[p * 3 + 1] = c.g * bestA;
      ink[p * 3 + 2] = c.b * bestA;
      wordness[p] = best === wordIdx ? bestA : 0;
      if (best === wordIdx && bestA > 0.95) { wordR += r; wordG += g; wordB += b; wordN++; }
    }
  }
  const wordColor = wordN > 0
    ? { r: Math.round(wordR / wordN), g: Math.round(wordG / wordN), b: Math.round(wordB / wordN) }
    : palette[wordIdx];
  return { alpha, ink, wordness, wordColor };
}

/* ---------------- 面积平均缩放（预乘空间，避免边缘被白底污染） ---------------- */
function resample(src, sw, sh, dw, dh) {
  const { alpha, ink, wordness } = src;
  const sxr = sw / dw, syr = sh / dh;
  const tmp = {
    alpha: new Float32Array(dw * sh),
    ink: new Float32Array(dw * sh * 3),
    wordness: new Float32Array(dw * sh),
  };
  // 水平方向：按像素覆盖率加权平均
  for (let y = 0; y < sh; y++) {
    for (let j = 0; j < dw; j++) {
      const a0 = j * sxr, a1 = (j + 1) * sxr;
      let wsum = 0, A = 0, R = 0, G = 0, B = 0, Wd = 0;
      for (let i = Math.floor(a0); i < Math.ceil(a1); i++) {
        const wgt = Math.min(a1, i + 1) - Math.max(a0, i);
        if (wgt <= 0 || i < 0 || i >= sw) continue;
        const s = y * sw + i;
        wsum += wgt;
        A += alpha[s] * wgt;
        R += ink[s * 3] * wgt;
        G += ink[s * 3 + 1] * wgt;
        B += ink[s * 3 + 2] * wgt;
        Wd += wordness[s] * wgt;
      }
      const t = y * dw + j;
      tmp.alpha[t] = A / wsum;
      tmp.ink[t * 3] = R / wsum;
      tmp.ink[t * 3 + 1] = G / wsum;
      tmp.ink[t * 3 + 2] = B / wsum;
      tmp.wordness[t] = Wd / wsum;
    }
  }
  // 垂直方向
  const out = {
    alpha: new Float32Array(dw * dh),
    ink: new Float32Array(dw * dh * 3),
    wordness: new Float32Array(dw * dh),
  };
  for (let j = 0; j < dw; j++) {
    for (let y = 0; y < dh; y++) {
      const a0 = y * syr, a1 = (y + 1) * syr;
      let wsum = 0, A = 0, R = 0, G = 0, B = 0, Wd = 0;
      for (let i = Math.floor(a0); i < Math.ceil(a1); i++) {
        const wgt = Math.min(a1, i + 1) - Math.max(a0, i);
        if (wgt <= 0 || i < 0 || i >= sh) continue;
        const s = i * dw + j;
        wsum += wgt;
        A += tmp.alpha[s] * wgt;
        R += tmp.ink[s * 3] * wgt;
        G += tmp.ink[s * 3 + 1] * wgt;
        B += tmp.ink[s * 3 + 2] * wgt;
        Wd += tmp.wordness[s] * wgt;
      }
      const t = y * dw + j;
      out.alpha[t] = A / wsum;
      out.ink[t * 3] = R / wsum;
      out.ink[t * 3 + 1] = G / wsum;
      out.ink[t * 3 + 2] = B / wsum;
      out.wordness[t] = Wd / wsum;
    }
  }
  return out;
}
/** 只截取区域再缩放：用于把「字标的图形部分」单独拉出来做图标 */
function cropAndResample(src, sw, box, dw, dh) {
  const { alpha, ink, wordness } = src;
  const sub = {
    alpha: new Float32Array(box.w * box.h),
    ink: new Float32Array(box.w * box.h * 3),
    wordness: new Float32Array(box.w * box.h),
  };
  for (let y = 0; y < box.h; y++)
    for (let x = 0; x < box.w; x++) {
      const s = (y + box.y) * sw + (x + box.x);
      const t = y * box.w + x;
      sub.alpha[t] = alpha[s];
      sub.ink[t * 3] = ink[s * 3];
      sub.ink[t * 3 + 1] = ink[s * 3 + 1];
      sub.ink[t * 3 + 2] = ink[s * 3 + 2];
      sub.wordness[t] = wordness[s];
    }
  return resample(sub, box.w, box.h, dw, dh);
}

/* ---------------- 转 RGBA 并裁掉透明留白 ---------------- */
function toRgba(res, w, h, wordColor) {
  const rgba = new Uint8Array(w * h * 4);
  let minX = w, minY = h, maxX = -1, maxY = -1;
  for (let p = 0; p < w * h; p++) {
    const a = res.alpha[p];
    if (a <= 0.004) continue;
    const x = p % w, y = (p - x) / w;
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    // 反预乘拿回墨色；wordColor 为 null 时保留原图墨色（浅色态就是这种）
    const isWord = res.wordness[p] / a > 0.5;
    const r = isWord && wordColor ? wordColor[0] : res.ink[p * 3] / a;
    const g = isWord && wordColor ? wordColor[1] : res.ink[p * 3 + 1] / a;
    const b = isWord && wordColor ? wordColor[2] : res.ink[p * 3 + 2] / a;
    rgba[p * 4] = Math.round(r);
    rgba[p * 4 + 1] = Math.round(g);
    rgba[p * 4 + 2] = Math.round(b);
    rgba[p * 4 + 3] = Math.round(a * 255);
  }
  return { rgba, box: { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 } };
}
function cropPng(rgba, w, box) {
  const out = new Uint8Array(box.w * box.h * 4);
  for (let y = 0; y < box.h; y++) {
    const s = ((y + box.y) * w + box.x) * 4;
    out.set(rgba.subarray(s, s + box.w * 4), y * box.w * 4);
  }
  return encodePng(box.w, box.h, out);
}

/* ---------------- 图标：字标的图形部分 + 白色圆角砖 ---------------- */
const insideRoundRect = (x, y, w, h, r) => {
  const cx = Math.min(Math.max(x, r), w - r);
  const cy = Math.min(Math.max(y, r), h - r);
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
};
/** 双线性把一张 RGBA 图叠到目标画布的指定矩形上 */
function blitScaled(dst, dstW, src, sw, sh, ox, oy, dw, dh) {
  for (let y = 0; y < dh; y++) {
    const sy = ((y + 0.5) / dh) * sh - 0.5;
    const y0 = Math.max(0, Math.min(sh - 1, Math.floor(sy)));
    const y1 = Math.max(0, Math.min(sh - 1, y0 + 1));
    const fy = sy - y0;
    for (let x = 0; x < dw; x++) {
      const sx = ((x + 0.5) / dw) * sw - 0.5;
      const x0 = Math.max(0, Math.min(sw - 1, Math.floor(sx)));
      const x1 = Math.max(0, Math.min(sw - 1, x0 + 1));
      const fx = sx - x0;
      let r = 0, g = 0, b = 0, a = 0;
      for (const [xx, wx] of [[x0, 1 - fx], [x1, fx]]) {
        for (const [yy, wy] of [[y0, 1 - fy], [y1, fy]]) {
          const s = (yy * sw + xx) * 4;
          const wgt = wx * wy;
          const al = src[s + 3] / 255;
          r += src[s] * al * wgt; g += src[s + 1] * al * wgt; b += src[s + 2] * al * wgt;
          a += al * wgt;
        }
      }
      const i = ((oy + y) * dstW + (ox + x)) * 4;
      if (a <= 0.001) continue;
      // source-over 合成：图标的底是白色圆角砖，必须混上去，不能直接覆盖（否则会留下透明洞）
      const da = dst[i + 3] / 255;
      const oa = a + da * (1 - a);
      for (let c = 0; c < 3; c++) {
        const sc = c === 0 ? r / a : c === 1 ? g / a : b / a;
        dst[i + c] = Math.round((sc * a + dst[i + c] * da * (1 - a)) / oa);
      }
      dst[i + 3] = Math.round(oa * 255);
    }
  }
}
/** 直通 RGBA 面积平均缩放（用于把 192 图标降采样成 64/32） */
function rgbaResample(src, sw, sh, dw, dh) {
  const out = new Uint8Array(dw * dh * 4);
  const sxr = sw / dw, syr = sh / dh;
  const tmp = new Float32Array(dw * sh * 4);
  for (let y = 0; y < sh; y++)
    for (let j = 0; j < dw; j++) {
      const a0 = j * sxr, a1 = (j + 1) * sxr;
      let ws = 0, A = 0, R = 0, G = 0, B = 0;
      for (let i = Math.floor(a0); i < Math.ceil(a1); i++) {
        const wgt = Math.min(a1, i + 1) - Math.max(a0, i);
        if (wgt <= 0 || i < 0 || i >= sw) continue;
        const s = (y * sw + i) * 4;
        const al = src[s + 3] / 255;
        ws += wgt; A += al * wgt; R += src[s] * al * wgt;
        G += src[s + 1] * al * wgt; B += src[s + 2] * al * wgt;
      }
      const t = (y * dw + j) * 4;
      tmp[t + 3] = (A / ws) * 255;
      if (A > 0) { tmp[t] = R / A; tmp[t + 1] = G / A; tmp[t + 2] = B / A; }
    }
  for (let j = 0; j < dw; j++)
    for (let y = 0; y < dh; y++) {
      const a0 = y * syr, a1 = (y + 1) * syr;
      let ws = 0, A = 0, R = 0, G = 0, B = 0;
      for (let i = Math.floor(a0); i < Math.ceil(a1); i++) {
        const wgt = Math.min(a1, i + 1) - Math.max(a0, i);
        if (wgt <= 0 || i < 0 || i >= sh) continue;
        const s = (i * dw + j) * 4;
        const al = tmp[s + 3] / 255;
        ws += wgt; A += al * wgt; R += tmp[s] * al * wgt;
        G += tmp[s + 1] * al * wgt; B += tmp[s + 2] * al * wgt;
      }
      const t = (y * dw + j) * 4;
      const al = Math.min(1, A / ws);
      out[t + 3] = Math.round(al * 255);
      if (A > 0) {
        out[t] = Math.min(255, Math.round(R / A));
        out[t + 1] = Math.min(255, Math.round(G / A));
        out[t + 2] = Math.min(255, Math.round(B / A));
      }
    }
  return out;
}

/* ---------------- 主流程 ---------------- */
const SRC = "C:/Users/54292/Downloads/为rainbow-nav导航网站设计logo-横版.png";
const WEB = "E:/nodeSpace/nav-site/nav-web";
const OUT_LIGHT = `${WEB}/public/logo.png`;
const OUT_DARK = `${WEB}/public/logo-dark.png`;
const OUT_ICON = `${WEB}/src/app/icon.png`;
const OUT_ICO = `${WEB}/src/app/favicon.ico`;
const PREVIEW = `${WEB}/.screenshots/logo-variants.png`;

// 源图 3072x768，墨迹包围盒 (100,48)-(2944,700)
const BOX = { x0: 100, y0: 48, cw: 2844, ch: 652 };
// 字标输出 120px 高（页面按 40px 显示，等于 3x，够 retina 又不浪费体积）
const OUT_H = 120;
const OUT_W = Math.round((BOX.cw * OUT_H) / BOX.ch);

const src = decodePng(SRC);
const ink = extractInk(src, BOX);
const small = resample(ink, BOX.cw, BOX.ch, OUT_W, OUT_H);

// 浅色态：字标保留原图墨色（wordColor 传 null 即不改色）
const light = toRgba(small, OUT_W, OUT_H, null);
const dark = toRgba(small, OUT_W, OUT_H, [0xe4, 0xe7, 0xec]); // 深色反白

fs.writeFileSync(OUT_LIGHT, cropPng(light.rgba, OUT_W, light.box));
fs.writeFileSync(OUT_DARK, cropPng(dark.rgba, OUT_W, dark.box));

/* 图标只用「图形部分」：把字标（文字）像素剔除，只留彩虹波浪 + 心形环。
   文字与图形在水平方向有重叠，所以不能按列切，只能按像素类别切（wordness 已经标出来了）。 */
const gAlpha = new Float32Array(BOX.cw * BOX.ch);
const gInk = new Float32Array(BOX.cw * BOX.ch * 3);
let gMinX = BOX.cw, gMinY = BOX.ch, gMaxX = -1, gMaxY = -1;
const wc = ink.wordColor;
for (let y = 0; y < BOX.ch; y++)
  for (let x = 0; x < BOX.cw; x++) {
    const p = y * BOX.cw + x;
    const a = ink.alpha[p];
    if (a <= 0.004) continue;
    // 判两次：①wordness 已标为文字 ②反解出的墨色接近字标墨色（兜住字母的抗锯齿边缘）
    const word = Math.min(1, ink.wordness[p] / a);
    const rr = ink.ink[p * 3] / a, gg = ink.ink[p * 3 + 1] / a, bb = ink.ink[p * 3 + 2] / a;
    const dist = Math.hypot(rr - wc.r, gg - wc.g, bb - wc.b);
    const isText = word > 0.15 || dist < 45;
    if (isText) continue;                             // 文字像素直接丢弃
    gAlpha[p] = a;
    gInk[p * 3] = ink.ink[p * 3];
    gInk[p * 3 + 1] = ink.ink[p * 3 + 1];
    gInk[p * 3 + 2] = ink.ink[p * 3 + 2];
    if (x < gMinX) gMinX = x; if (x > gMaxX) gMaxX = x;
    if (y < gMinY) gMinY = y; if (y > gMaxY) gMaxY = y;
  }
const graphic = { alpha: gAlpha, ink: gInk, wordness: new Float32Array(BOX.cw * BOX.ch) };
// 收紧包围盒：按列/行统计「实心像素」数量，孤立杂点不参与定框，否则宽高比会被带偏
const colHits = new Uint16Array(BOX.cw), rowHits = new Uint16Array(BOX.ch);
for (let y = 0; y < BOX.ch; y++)
  for (let x = 0; x < BOX.cw; x++)
    if (gAlpha[y * BOX.cw + x] > 0.3) { colHits[x]++; rowHits[y]++; }
let bx0 = 0, bx1 = BOX.cw - 1, by0 = 0, by1 = BOX.ch - 1;
while (bx0 < BOX.cw && colHits[bx0] < 3) bx0++;
while (bx1 > bx0 && colHits[bx1] < 3) bx1--;
while (by0 < BOX.ch && rowHits[by0] < 3) by0++;
while (by1 > by0 && rowHits[by1] < 3) by1--;
const markBox = { x: bx0, y: by0, w: bx1 - bx0 + 1, h: by1 - by0 + 1 };
const markAspect = markBox.w / markBox.h;

/** 在给定窗口内按「实心像素」收紧包围盒，剔除孤立杂点 */
function trimBox(src, sw, win) {
  const colHits = new Uint16Array(win.w), rowHits = new Uint16Array(win.h);
  for (let y = 0; y < win.h; y++)
    for (let x = 0; x < win.w; x++)
      if (src.alpha[(y + win.y) * sw + (x + win.x)] > 0.3) { colHits[x]++; rowHits[y]++; }
  let x0 = 0, x1 = win.w - 1, y0 = 0, y1 = win.h - 1;
  while (x0 < win.w && colHits[x0] < 2) x0++;
  while (x1 > x0 && colHits[x1] < 2) x1--;
  while (y0 < win.h && rowHits[y0] < 2) y0++;
  while (y1 > y0 && rowHits[y1] < 2) y1--;
  return { x: win.x + x0, y: win.y + y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/** 生成一版方形图标：白底圆角砖 + 居中图形（4x 超采样后降采样，边缘干净） */
function buildTile(size, src, box, maxW, maxH) {
  const SS = 4, W = size * SS;
  const canvas = new Uint8Array(W * W * 4);
  const radius = W * 0.22;
  for (let y = 0; y < W; y++)
    for (let x = 0; x < W; x++)
      if (insideRoundRect(x + 0.5, y + 0.5, W, W, radius)) {
        const p = (y * W + x) * 4;
        canvas[p] = 255; canvas[p + 1] = 255; canvas[p + 2] = 255; canvas[p + 3] = 255;
      }
  // 按图形是横长还是竖长决定由宽还是由高去撑满
  const aspect = box.w / box.h;
  let dw, dh;
  if (aspect >= 1) { dw = W * maxW; dh = dw / aspect; if (dh > W * maxH) { dh = W * maxH; dw = dh * aspect; } }
  else { dh = W * maxH; dw = dh * aspect; if (dw > W * maxW) { dw = W * maxW; dh = dw / aspect; } }
  const dwi = Math.round(dw), dhi = Math.round(dh);
  const m = cropAndResample(src, BOX.cw, box, dwi, dhi);
  const mRgba = new Uint8Array(dwi * dhi * 4);
  for (let p = 0; p < dwi * dhi; p++) {
    const a = m.alpha[p];
    if (a <= 0.004) continue;
    mRgba[p * 4] = Math.round(m.ink[p * 3] / a);
    mRgba[p * 4 + 1] = Math.round(m.ink[p * 3 + 1] / a);
    mRgba[p * 4 + 2] = Math.round(m.ink[p * 3 + 2] / a);
    mRgba[p * 4 + 3] = Math.round(a * 255);
  }
  blitScaled(canvas, W, mRgba, dwi, dhi, Math.round((W - dwi) / 2), Math.round((W - dhi) / 2), dwi, dhi);
  return rgbaResample(canvas, W, W, size, size);
}

// 心形环：先用「环内空洞」定位环心与环的尺寸，再据此外扩成方形裁剪框。
// 这样能把环下面那条波浪尾巴排除掉（按比例硬切会切到环本身）。
function holeBox(src, sw, win) {
  const w = win.w, h = win.h;
  const outside = new Uint8Array(w * h);      // 1 = 与窗口边界连通的空白（即环外）
  const stack = [];
  for (let x = 0; x < w; x++) { stack.push(x); stack.push((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { stack.push(y * w); stack.push(y * w + w - 1); }
  while (stack.length) {
    const i = stack.pop();
    if (outside[i]) continue;
    const a = src.alpha[(win.y + ((i / w) | 0)) * sw + (win.x + (i % w))];
    if (a > 0.15) continue;                   // 碰到图形就停：环内空洞不会被填到
    outside[i] = 1;
    const x = i % w, y = (i / w) | 0;
    if (x > 0) stack.push(i - 1);
    if (x < w - 1) stack.push(i + 1);
    if (y > 0) stack.push(i - w);
    if (y < h - 1) stack.push(i + w);
  }
  let x0 = w, x1 = -1, y0 = h, y1 = -1;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (!outside[y * w + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return { x: win.x + x0, y: win.y + y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
const heartWin = {
  x: markBox.x + Math.round(markBox.w * 0.78),
  y: markBox.y,
  w: Math.max(8, Math.round(markBox.w * 0.24)),
  h: Math.max(8, Math.round(markBox.h * 0.60)),
};
const hole = holeBox(graphic, BOX.cw, heartWin);
// 尾巴处理：环下面连着一段波浪尾巴，硬切框必然带进来。
// 先量出环的外半径（跳过朝下的射线，那里被尾巴污染），再按半径做圆形蒙版。
function ringRadius(src, sw, cx, cy, maxR) {
  const rs = [];
  for (let deg = 0; deg < 360; deg += 10) {
    const rad = (deg * Math.PI) / 180;
    if (Math.sin(rad) > 0.55) continue;      // 朝下方向（尾巴所在）不采样
    let last = -1;
    for (let r = 2; r < maxR; r += 0.5) {
      const x = Math.round(cx + Math.cos(rad) * r);
      const y = Math.round(cy + Math.sin(rad) * r);
      if (src.alpha[y * sw + x] > 0.5) last = r;
    }
    if (last > 0) rs.push(last);
  }
  rs.sort((a, b) => a - b);
  return rs[Math.floor(rs.length * 0.75)] || maxR;   // 取 75 分位，避开个别异常值
}
const holeCx = hole.x + hole.w / 2, holeCy = hole.y + hole.h / 2;
const ringR = ringRadius(graphic, BOX.cw, holeCx, holeCy, Math.max(hole.w, hole.h) * 2);
const heartAlpha = new Float32Array(gAlpha.length);
for (let y = heartWin.y; y < heartWin.y + heartWin.h; y++)
  for (let x = heartWin.x; x < heartWin.x + heartWin.w; x++) {
    const p = y * BOX.cw + x;
    if (gAlpha[p] <= 0) continue;
    const d = Math.hypot(x - holeCx, y - holeCy);
    const k = Math.min(1, Math.max(0, (ringR + 1.5 - d) / 1.5)); // 环外 1.5px 内柔化
    heartAlpha[p] = gAlpha[p] * k;
  }
const heartSrc = { alpha: heartAlpha, ink: gInk, wordness: graphic.wordness };
const heartBox = trimBox(heartSrc, BOX.cw, heartWin);

const icon192 = buildTile(192, graphic, markBox, 0.92, 0.8);   // 完整图形
fs.writeFileSync(OUT_ICON, encodePng(192, 192, icon192));
// favicon 用小尺寸：只取心形环，撑到砖宽的 62%，16px 下才看得出是「一团彩色」
const icoFrames = [64, 32].map((s) => {
  const png = buildTile(s, heartSrc, heartBox, 0.66, 0.66);
  return { size: s, png: encodePng(s, s, png) };
});
fs.writeFileSync(OUT_ICO, encodeIco(icoFrames));
// 大尺寸预览，便于核对小图标的构图
fs.writeFileSync(
  `${WEB}/.screenshots/favicon-heart.png`,
  encodePng(192, 192, buildTile(192, heartSrc, heartBox, 0.66, 0.66))
);

/* 预览：上浅底 / 下深底对比字标，附图标三档 */
const pad = 24;
const sw = Math.max(light.box.w, dark.box.w) + pad * 2;
const rowH = Math.max(light.box.h, dark.box.h) + pad * 2;
const sh = rowH * 2;
const prev = new Uint8Array(sw * sh * 4);
const fill = (y0, y1, rgb) => {
  for (let y = y0; y < y1; y++)
    for (let x = 0; x < sw; x++) {
      const p = (y * sw + x) * 4;
      prev[p] = rgb[0]; prev[p + 1] = rgb[1]; prev[p + 2] = rgb[2]; prev[p + 3] = 255;
    }
};
fill(0, sh / 2, [0xed, 0xf0, 0xf6]);  // 浅色主题 --background
fill(sh / 2, sh, [0x14, 0x15, 0x18]); // 深色主题 --background
const blit = (srcRgba, box, dy) => {
  for (let y = 0; y < box.h; y++)
    for (let x = 0; x < box.w; x++) {
      const s = (y * box.w + x) * 4;
      const d = ((dy + y) * sw + pad + x) * 4;
      const a = srcRgba[s + 3] / 255;
      for (let c = 0; c < 3; c++) prev[d + c] = Math.round(srcRgba[s + c] * a + prev[d + c] * (1 - a));
    }
};
blit(light.rgba, light.box, pad);
blit(dark.rgba, dark.box, sh / 2 + pad);
fs.writeFileSync(PREVIEW, encodePng(sw, sh, prev));

console.log(`light ${light.box.w}x${light.box.h} ${fs.statSync(OUT_LIGHT).size}B  wordmark=${ink.wordColor.r},${ink.wordColor.g},${ink.wordColor.b}`);
console.log(`dark  ${dark.box.w}x${dark.box.h} ${fs.statSync(OUT_DARK).size}B`);
console.log(`mark  ${markBox.w}x${markBox.h} at (${markBox.x},${markBox.y}) aspect=${markAspect.toFixed(2)}`);
console.log(`icon 192x192 ${fs.statSync(OUT_ICON).size}B  favicon ${fs.statSync(OUT_ICO).size}B`);
