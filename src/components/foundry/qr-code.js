import { h, svg, withDefaults, assignOptions } from "../../core/element.js";
import { warnUnless } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";

/*
 * QR Code Model 2 (ISO/IEC 18004), byte mode, error correction level M, versions 1-6 (up to 106 bytes of UTF-8).
 * Written for this kit: Reed-Solomon over GF(256), function patterns, zigzag placement, the eight masks and the
 * standard penalty rules to pick one. No network, no logo, no library.
 */

// [error correction codewords per block, number of blocks] for level M, versions 1-6
const ECC_M = [null, [10, 1], [16, 1], [26, 1], [18, 2], [24, 2], [16, 4]];
const ALIGN = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34]];
const MAX_VERSION = 6;

/** Codewords a version holds in total (data + error correction). */
function totalCodewords(version) {
  let bits = (16 * version + 128) * version + 64;
  if (version >= 2) {
    const n = Math.floor(version / 7) + 2;
    bits -= (25 * n - 10) * n - 55;
  }
  return Math.floor(bits / 8);
}
const dataCodewords = (version) => totalCodewords(version) - ECC_M[version][0] * ECC_M[version][1];
/** Bytes of payload a version holds in byte mode at level M (4 mode bits + 8 count bits). */
export const qrCapacity = (version) => Math.floor((dataCodewords(version) * 8 - 12) / 8);

/* ---- Reed-Solomon over GF(256), polynomial 0x11D ---- */
function multiply(x, y) {
  let z = 0;
  for (let i = 7; i >= 0; i -= 1) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d);
    z ^= ((y >>> i) & 1) * x;
  }
  return z & 0xff;
}
function divisor(degree) {
  const result = new Array(degree).fill(0);
  result[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i += 1) {
    for (let j = 0; j < degree; j += 1) {
      result[j] = multiply(result[j], root);
      if (j + 1 < degree) result[j] ^= result[j + 1];
    }
    root = multiply(root, 0x02);
  }
  return result;
}
function remainder(data, div) {
  const result = new Array(div.length).fill(0);
  for (const b of data) {
    const factor = b ^ result.shift();
    result.push(0);
    div.forEach((coef, i) => { result[i] ^= multiply(coef, factor); });
  }
  return result;
}

/* ---- the code ---- */
/**
 * Encode text as a QR code (byte mode, level M, smallest version 1-6 that fits).
 * @param {string} text
 * @param {{ mask?: number }} [options] force one of the eight masks (0-7) instead of the one with the lowest penalty
 * @returns {{ version: number, size: number, mask: number, modules: boolean[][] }} modules[y][x], true = dark
 * @throws {RangeError} when the UTF-8 text is longer than 106 bytes
 */
export function encodeQR(text, options = {}) {
  const bytes = [...new TextEncoder().encode(String(text ?? ""))];
  let version = 1;
  while (version <= MAX_VERSION && bytes.length > qrCapacity(version)) version += 1;
  if (version > MAX_VERSION) throw new RangeError(`QR code: ${bytes.length} bytes do not fit (version ${MAX_VERSION}, level M holds ${qrCapacity(MAX_VERSION)})`);

  // data bits: mode 0100, 8-bit count, the bytes, terminator, byte padding, pad codewords
  const bits = [];
  const put = (value, length) => { for (let i = length - 1; i >= 0; i -= 1) bits.push((value >>> i) & 1); };
  put(0b0100, 4);
  put(bytes.length, 8);
  for (const b of bytes) put(b, 8);
  const capacity = dataCodewords(version) * 8;
  put(0, Math.min(4, capacity - bits.length));
  put(0, (8 - (bits.length % 8)) % 8);
  for (let pad = 0xec; bits.length < capacity; pad ^= 0xec ^ 0x11) put(pad, 8);
  const data = [];
  for (let i = 0; i < bits.length; i += 8) data.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));

  // split into blocks, add error correction, interleave
  const [eccLength, blockCount] = ECC_M[version];
  const total = totalCodewords(version);
  const shortBlocks = blockCount - (total % blockCount);
  const shortLength = Math.floor(total / blockCount);
  const div = divisor(eccLength);
  const blocks = [];
  for (let i = 0, k = 0; i < blockCount; i += 1) {
    const take = shortLength - eccLength + (i < shortBlocks ? 0 : 1);
    const part = data.slice(k, k + take);
    k += take;
    const ecc = remainder(part, div);
    if (i < shortBlocks) part.push(0); // keeps the columns aligned while interleaving
    blocks.push([...part, ...ecc]);
  }
  const codewords = [];
  for (let i = 0; i < blocks[0].length; i += 1) {
    blocks.forEach((block, j) => { if (i !== shortLength - eccLength || j >= shortBlocks) codewords.push(block[i]); });
  }

  // function patterns
  const size = version * 4 + 17;
  const modules = Array.from({ length: size }, () => new Array(size).fill(false));
  const fixed = Array.from({ length: size }, () => new Array(size).fill(false));
  const set = (x, y, dark) => { modules[y][x] = dark; fixed[y][x] = true; };
  for (let i = 0; i < size; i += 1) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  const finder = (cx, cy) => {
    for (let dy = -4; dy <= 4; dy += 1) {
      for (let dx = -4; dx <= 4; dx += 1) {
        const x = cx + dx;
        const y = cy + dy;
        const d = Math.max(Math.abs(dx), Math.abs(dy));
        if (x >= 0 && x < size && y >= 0 && y < size) set(x, y, d !== 2 && d !== 4);
      }
    }
  };
  finder(3, 3);
  finder(size - 4, 3);
  finder(3, size - 4);
  const align = ALIGN[version];
  for (let i = 0; i < align.length; i += 1) {
    for (let j = 0; j < align.length; j += 1) {
      if ((i === 0 && j === 0) || (i === 0 && j === align.length - 1) || (i === align.length - 1 && j === 0)) continue;
      for (let dy = -2; dy <= 2; dy += 1) for (let dx = -2; dx <= 2; dx += 1) set(align[i] + dx, align[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }
  }
  const drawFormat = (mask) => {
    const value = (0 << 3) | mask; // level M is 00
    let rem = value;
    for (let i = 0; i < 10; i += 1) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    const word = ((value << 10) | rem) ^ 0x5412;
    const bit = (i) => ((word >>> i) & 1) === 1;
    for (let i = 0; i <= 5; i += 1) set(8, i, bit(i));
    set(8, 7, bit(6));
    set(8, 8, bit(7));
    set(7, 8, bit(8));
    for (let i = 9; i < 15; i += 1) set(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i += 1) set(size - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i += 1) set(8, size - 15 + i, bit(i));
    set(8, size - 8, true); // the dark module
  };
  drawFormat(0); // reserves the format areas before the data goes in

  // data in the zigzag
  let index = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert += 1) {
      for (let j = 0; j < 2; j += 1) {
        const x = right - j;
        const upward = ((right + 1) & 2) === 0;
        const y = upward ? size - 1 - vert : vert;
        if (fixed[y][x] || index >= codewords.length * 8) continue;
        modules[y][x] = ((codewords[index >>> 3] >>> (7 - (index & 7))) & 1) === 1;
        index += 1;
      }
    }
  }

  // the mask with the lowest penalty wins
  const MASKS = [
    (x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
    (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
    (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
  ];
  const applyMask = (mask) => {
    for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) if (!fixed[y][x] && MASKS[mask](x, y)) modules[y][x] = !modules[y][x];
  };
  let best = Number.isInteger(options.mask) && options.mask >= 0 && options.mask < 8 ? options.mask : 0;
  let bestScore = Number.isInteger(options.mask) ? -Infinity : Infinity;
  for (let mask = 0; mask < 8 && bestScore !== -Infinity; mask += 1) {
    applyMask(mask);
    drawFormat(mask);
    const score = penalty(modules, size);
    if (score < bestScore) { best = mask; bestScore = score; }
    applyMask(mask); // XOR again undoes it
  }
  applyMask(best);
  drawFormat(best);
  return { version, size, mask: best, modules };
}

/** The standard penalty: runs of five or more, 2x2 blocks, finder-like patterns and the dark/light balance. */
function penalty(m, size) {
  let score = 0;
  const addHistory = (run, history) => {
    if (history[0] === 0) run += size; // the light border before the first run
    history.pop();
    history.unshift(run);
  };
  const countFinders = (hst) => {
    const n = hst[1];
    const core = n > 0 && hst[2] === n && hst[3] === n * 3 && hst[4] === n && hst[5] === n;
    return (core && hst[0] >= n * 4 && hst[6] >= n ? 1 : 0) + (core && hst[6] >= n * 4 && hst[0] >= n ? 1 : 0);
  };
  const line = (get) => {
    let color = false;
    let run = 0;
    const history = [0, 0, 0, 0, 0, 0, 0];
    for (let i = 0; i < size; i += 1) {
      if (get(i) === color) {
        run += 1;
        if (run === 5) score += 3;
        else if (run > 5) score += 1;
      } else {
        addHistory(run, history);
        if (!color) score += countFinders(history) * 40;
        color = get(i);
        run = 1;
      }
    }
    // end of the line: close the run against the light border
    if (color) { addHistory(run, history); run = 0; }
    run += size;
    addHistory(run, history);
    score += countFinders(history) * 40;
  };
  for (let y = 0; y < size; y += 1) line((x) => m[y][x]);
  for (let x = 0; x < size; x += 1) line((y) => m[y][x]);
  for (let y = 0; y < size - 1; y += 1) {
    for (let x = 0; x < size - 1; x += 1) {
      const c = m[y][x];
      if (c === m[y][x + 1] && c === m[y + 1][x] && c === m[y + 1][x + 1]) score += 3;
    }
  }
  let dark = 0;
  for (const row of m) for (const cell of row) if (cell) dark += 1;
  const total = size * size;
  score += (Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1) * 10;
  return score;
}

/**
 * A QR code for a short text or URL, drawn as SVG squares with a 4-module quiet zone. Dark modules are black on white by default
 * (--vui-qr-dark / --vui-qr-light) because many readers cannot scan inverted codes. `label` is the accessible name ("QR code for
 * example.com"); the drawing itself is hidden from assistive tech. Up to 106 bytes of UTF-8 (version 6, level M); longer text
 * renders nothing and says so.
 * @param {{ value: string, label: string, size?: string, className?: string }} options `size` is the CSS width (default "10rem").
 */
export function QRCode(options) {
  const props = withDefaults({ size: "10rem" }, options);
  warnUnless(props.label, "QRCode needs a `label` (its accessible name)");
  const disposer = new Disposer();
  const root = h("div", { class: ["vui-qr", props.className].filter(Boolean).join(" "), role: "img" });
  let code = null;
  function render() {
    root.style.setProperty("--vui-qr-size", props.size);
    root.setAttribute("aria-label", props.label ?? msg("QR code"));
    try {
      code = encodeQR(props.value);
    } catch {
      code = null;
    }
    if (!code) {
      root.dataset.error = "true";
      root.replaceChildren(h("span", { class: "vui-qr__error" }, msg("Too long for a QR code")));
      return;
    }
    delete root.dataset.error;
    const quiet = 4;
    const span = code.size + quiet * 2;
    let d = "";
    code.modules.forEach((row, y) => row.forEach((dark, x) => { if (dark) d += `M${x + quiet} ${y + quiet}h1v1h-1z`; }));
    root.dataset.version = String(code.version);
    root.replaceChildren(svg("svg", { class: "vui-qr__svg", viewBox: `0 0 ${span} ${span}`, "aria-hidden": "true", focusable: "false", "shape-rendering": "crispEdges" },
      svg("rect", { class: "vui-qr__light", width: String(span), height: String(span) }),
      svg("path", { class: "vui-qr__dark", d })));
  }
  render();
  return defineComponent(root, "qr-code", disposer, {
    /** Version (1-6), size in modules and the mask used, or null when the value is too long. */
    getInfo: () => (code ? { version: code.version, size: code.size, mask: code.mask } : null),
    /** Change value, label or size. */
    update(patch) { assignOptions(props, patch); render(); },
  });
}
