const defaults = {
  mode: "mono",
  pixelSize: 12,
  dither: 20,
  contrast: 18,
  brightness: 0,
  levels: { mono: 5, color: 12 },
  sharp: true,
  clean: true,
};
// 黑白模式的“灰阶数量”和原色模式的“颜色数量”共用一个滑杆，各自记住自己的值
const levelRanges = { mono: { max: 12, label: "灰阶数量" }, color: { max: 32, label: "颜色数量" } };

const state = {
  image: null,
  fileName: "pixel",
  mode: defaults.mode,
  levels: { ...defaults.levels },
  sharp: defaults.sharp,
  clean: defaults.clean,
  grid: null, // { width, height, rgb: Uint8ClampedArray(w*h*3), opaque: Uint8Array(w*h) }
  pixelSize: defaults.pixelSize,
  outputWidth: 0,
  outputHeight: 0,
};

const controls = {
  fileInput: document.querySelector("#fileInput"),
  dropZone: document.querySelector("#dropZone"),
  emptyState: document.querySelector("#emptyState"),
  previewCanvas: document.querySelector("#previewCanvas"),
  monoMode: document.querySelector("#monoMode"),
  colorMode: document.querySelector("#colorMode"),
  pixelSize: document.querySelector("#pixelSize"),
  dither: document.querySelector("#dither"),
  contrast: document.querySelector("#contrast"),
  brightness: document.querySelector("#brightness"),
  levels: document.querySelector("#levels"),
  levelsLabel: document.querySelector("#levelsLabel"),
  sharp: document.querySelector("#sharpEdges"),
  clean: document.querySelector("#cleanSpecks"),
  resetSettings: document.querySelector("#resetSettings"),
  exportPng: document.querySelector("#exportPng"),
  exportSvg: document.querySelector("#exportSvg"),
  canvasMeta: document.querySelector("#canvasMeta"),
};

const outputLabels = {
  pixelSize: document.querySelector("#pixelSizeValue"),
  dither: document.querySelector("#ditherValue"),
  contrast: document.querySelector("#contrastValue"),
  brightness: document.querySelector("#brightnessValue"),
  levels: document.querySelector("#levelsValue"),
};

const previewContext = controls.previewCanvas.getContext("2d");
const sourceCanvas = document.createElement("canvas");
const sourceContext = sourceCanvas.getContext("2d", { willReadFrequently: true });
const gridCanvas = document.createElement("canvas");
const gridContext = gridCanvas.getContext("2d");

function clamp(value, min = 0, max = 255) {
  return Math.max(min, Math.min(max, value));
}

function readSettings() {
  return {
    pixelSize: Number(controls.pixelSize.value),
    dither: Number(controls.dither.value) / 100,
    contrast: Number(controls.contrast.value),
    brightness: Number(controls.brightness.value),
    levels: Number(controls.levels.value),
    mode: state.mode,
    sharp: state.sharp,
    clean: state.clean,
  };
}

function updateLabels() {
  outputLabels.pixelSize.value = controls.pixelSize.value;
  outputLabels.dither.value = controls.dither.value;
  outputLabels.contrast.value = controls.contrast.value;
  outputLabels.brightness.value = controls.brightness.value;
  outputLabels.levels.value = controls.levels.value;
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const luma = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;
// 颜色距离按人眼对三通道的敏感度加权，比直接比 RGB 更不容易选出偏色
const distance = (r1, g1, b1, r2, g2, b2) => 2 * (r1 - r2) ** 2 + 4 * (g1 - g2) ** 2 + 3 * (b1 - b2) ** 2;

/* 第一步：缩成网格。每一格不是简单取平均——
   格内明暗差别大（说明压在边缘上）时，按亮度把像素分成两组，取占多数的那一组的颜色，
   这样边缘上的格子要么归主体、要么归背景，不会混出一圈中间色。
   透明度按覆盖率二值化：一格里过半是透明像素就整格透明，不留半透明的毛边 */
function sampleGrid(imageData, size, sharp) {
  const { data, width, height } = imageData;
  const gw = Math.ceil(width / size);
  const gh = Math.ceil(height / size);
  const rgb = new Float32Array(gw * gh * 3);
  const opaque = new Uint8Array(gw * gh);
  for (let gy = 0; gy < gh; gy += 1) {
    for (let gx = 0; gx < gw; gx += 1) {
      const x0 = gx * size, y0 = gy * size;
      const x1 = Math.min(x0 + size, width), y1 = Math.min(y0 + size, height);
      let r = 0, g = 0, b = 0, n = 0, total = 0;
      for (let y = y0; y < y1; y += 1) {
        for (let x = x0; x < x1; x += 1) {
          const i = (y * width + x) * 4;
          total += 1;
          if (data[i + 3] < 128) continue;
          r += data[i]; g += data[i + 1]; b += data[i + 2]; n += 1;
        }
      }
      const cell = gy * gw + gx;
      if (n * 2 < total || n === 0) continue;
      opaque[cell] = 1;
      r /= n; g /= n; b /= n;
      if (sharp && n > 3) {
        const mid = luma(r, g, b);
        let ar = 0, ag = 0, ab = 0, an = 0, br = 0, bg = 0, bb = 0, bn = 0;
        for (let y = y0; y < y1; y += 1) {
          for (let x = x0; x < x1; x += 1) {
            const i = (y * width + x) * 4;
            if (data[i + 3] < 128) continue;
            if (luma(data[i], data[i + 1], data[i + 2]) >= mid) { ar += data[i]; ag += data[i + 1]; ab += data[i + 2]; an += 1; }
            else { br += data[i]; bg += data[i + 1]; bb += data[i + 2]; bn += 1; }
          }
        }
        if (an && bn && distance(ar / an, ag / an, ab / an, br / bn, bg / bn, bb / bn) > 9 * 28 * 28) {
          if (an >= bn) { r = ar / an; g = ag / an; b = ab / an; } else { r = br / bn; g = bg / bn; b = bb / bn; }
        }
      }
      rgb[cell * 3] = r; rgb[cell * 3 + 1] = g; rgb[cell * 3 + 2] = b;
    }
  }
  return { width: gw, height: gh, rgb, opaque };
}

/* 第二步：调色板。黑白模式是等距灰阶；原色模式从这张图自己的颜色里提取（中位切分 + 几轮聚类修正），
   而不是三个通道各自取整——后者会在色块里冒出偏色的杂点 */
function grayPalette(levels) {
  return Array.from({ length: levels }, (_, i) => { const v = (i / (levels - 1)) * 255; return [v, v, v]; });
}
function extractPalette(grid, count) {
  const cells = grid.width * grid.height;
  const stride = Math.max(1, Math.floor(cells / 12000));
  const samples = [];
  for (let i = 0; i < cells; i += stride) if (grid.opaque[i]) samples.push([grid.rgb[i * 3], grid.rgb[i * 3 + 1], grid.rgb[i * 3 + 2]]);
  if (!samples.length) return [[0, 0, 0]];
  let boxes = [samples];
  while (boxes.length < count) {
    // 每次切开“数量 × 跨度”最大的一箱，沿跨度最大的通道在中位数处分开
    let best = -1, bestScore = 0, bestAxis = 0;
    boxes.forEach((box, index) => {
      if (box.length < 2) return;
      for (let axis = 0; axis < 3; axis += 1) {
        let lo = 255, hi = 0;
        for (const c of box) { if (c[axis] < lo) lo = c[axis]; if (c[axis] > hi) hi = c[axis]; }
        const score = (hi - lo) * [1.4, 2, 1.7][axis] * Math.sqrt(box.length);
        if (score > bestScore) { bestScore = score; best = index; bestAxis = axis; }
      }
    });
    if (best < 0 || bestScore < 1) break;
    const box = boxes[best].slice().sort((p, q) => p[bestAxis] - q[bestAxis]);
    const cut = Math.floor(box.length / 2);
    boxes.splice(best, 1, box.slice(0, cut), box.slice(cut));
  }
  let palette = boxes.map((box) => {
    const sum = [0, 0, 0];
    for (const c of box) { sum[0] += c[0]; sum[1] += c[1]; sum[2] += c[2]; }
    return sum.map((v) => v / box.length);
  });
  for (let round = 0; round < 4; round += 1) {
    const sums = palette.map(() => [0, 0, 0, 0]);
    for (const c of samples) {
      let bi = 0, bd = Infinity;
      for (let p = 0; p < palette.length; p += 1) {
        const d = distance(c[0], c[1], c[2], palette[p][0], palette[p][1], palette[p][2]);
        if (d < bd) { bd = d; bi = p; }
      }
      sums[bi][0] += c[0]; sums[bi][1] += c[1]; sums[bi][2] += c[2]; sums[bi][3] += 1;
    }
    palette = palette.map((old, p) => (sums[p][3] ? [sums[p][0] / sums[p][3], sums[p][1] / sums[p][3], sums[p][2] / sums[p][3]] : old));
  }
  return palette.map((c) => c.map((v) => Math.round(clamp(v))));
}

/* 第三步：把每一格映射到调色板。
   抖动只在两种最接近的颜色之间做，并且只用在平缓过渡的区域；
   紧挨着明显边缘的格子不抖动，直接取最接近的颜色，边缘才是一条干净的线 */
function mapToPalette(grid, palette, settings) {
  const { width, height, rgb, opaque } = grid;
  const cells = width * height;
  const index = new Int16Array(cells).fill(-1);
  const dithered = new Uint8Array(cells);
  const edgeLow = 9 * 18 * 18, edgeHigh = 9 * 46 * 46;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const cell = y * width + x;
      if (!opaque[cell]) continue;
      const r = rgb[cell * 3], g = rgb[cell * 3 + 1], b = rgb[cell * 3 + 2];
      let first = 0, second = -1, d1 = Infinity, d2 = Infinity;
      for (let p = 0; p < palette.length; p += 1) {
        const d = distance(r, g, b, palette[p][0], palette[p][1], palette[p][2]);
        if (d < d1) { d2 = d1; second = first; d1 = d; first = p; } else if (d < d2) { d2 = d; second = p; }
      }
      index[cell] = first;
      if (settings.dither <= 0 || second < 0) continue;
      // 与上下左右的最大色差：越靠近边缘，抖动越弱，直到完全不抖
      let edge = 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        const other = ny * width + nx;
        if (!opaque[other]) { edge = edgeHigh; break; }
        edge = Math.max(edge, distance(r, g, b, rgb[other * 3], rgb[other * 3 + 1], rgb[other * 3 + 2]));
      }
      const calm = 1 - clamp((edge - edgeLow) / (edgeHigh - edgeLow), 0, 1);
      const strength = settings.dither * calm;
      if (strength <= 0.02) continue;
      // 这一格的颜色落在两种调色板颜色连线上的位置（0 = 第一种，0.5 = 正中间）
      const a = palette[first], c = palette[second];
      const span = distance(a[0], a[1], a[2], c[0], c[1], c[2]);
      if (span <= 0) continue;
      const t = (2 * (r - a[0]) * (c[0] - a[0]) + 4 * (g - a[1]) * (c[1] - a[1]) + 3 * (b - a[2]) * (c[2] - a[2])) / span;
      const threshold = (BAYER[(y % 4) * 4 + (x % 4)] + 0.5) / 16;
      dithered[cell] = 1;
      if (t > threshold * strength + 0.5 * (1 - strength)) index[cell] = second;
    }
  }
  return { index, dithered };
}

/* 第四步：去杂点。不在抖动区域内的格子，如果周围 8 格没有一个与它同色、而其中至少 5 格是同一种颜色，
   就并入那种颜色；孤立的不透明小点（周围几乎全透明）直接去掉 */
function removeSpecks(grid, mapped) {
  const { width, height, opaque } = grid;
  const { index, dithered } = mapped;
  const source = index.slice();
  const counts = new Map();
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const cell = y * width + x;
      if (source[cell] < 0 || dithered[cell]) continue;
      counts.clear();
      let same = 0, solid = 0, neighbours = 0;
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          if (!dx && !dy) continue;
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
          neighbours += 1;
          const value = source[ny * width + nx];
          if (value < 0) continue;
          solid += 1;
          if (value === source[cell]) same += 1;
          else counts.set(value, (counts.get(value) || 0) + 1);
        }
      }
      if (neighbours === 8 && solid <= 1) { index[cell] = -1; opaque[cell] = 0; continue; }
      if (same > 0) continue;
      let top = -1, topCount = 0;
      for (const [value, count] of counts) if (count > topCount) { topCount = count; top = value; }
      if (topCount >= 5) index[cell] = top;
    }
  }
}

function adjust(value, settings) {
  const factor = (259 * (settings.contrast + 255)) / (255 * (259 - settings.contrast));
  return clamp(factor * (value - 128) + 128 + settings.brightness);
}

function processImage() {
  if (!state.image) return;

  updateLabels();
  const settings = readSettings();
  const sourceWidth = state.image.naturalWidth;
  const sourceHeight = state.image.naturalHeight;
  const maxSourceSide = 1600;
  const sourceScale = Math.min(1, maxSourceSide / Math.max(sourceWidth, sourceHeight));
  const drawWidth = Math.max(1, Math.round(sourceWidth * sourceScale));
  const drawHeight = Math.max(1, Math.round(sourceHeight * sourceScale));

  sourceCanvas.width = drawWidth;
  sourceCanvas.height = drawHeight;
  sourceContext.clearRect(0, 0, drawWidth, drawHeight);
  sourceContext.drawImage(state.image, 0, 0, drawWidth, drawHeight);

  const grid = sampleGrid(sourceContext.getImageData(0, 0, drawWidth, drawHeight), settings.pixelSize, settings.sharp);
  const cells = grid.width * grid.height;
  // 对比度与亮度在取色之后、量化之前调整；黑白模式在这里转成灰度
  for (let i = 0; i < cells; i += 1) {
    if (!grid.opaque[i]) continue;
    let r = adjust(grid.rgb[i * 3], settings), g = adjust(grid.rgb[i * 3 + 1], settings), b = adjust(grid.rgb[i * 3 + 2], settings);
    if (settings.mode === "mono") r = g = b = luma(r, g, b);
    grid.rgb[i * 3] = r; grid.rgb[i * 3 + 1] = g; grid.rgb[i * 3 + 2] = b;
  }
  const palette = settings.mode === "mono" ? grayPalette(settings.levels) : extractPalette(grid, settings.levels);
  const mapped = mapToPalette(grid, palette, settings);
  if (settings.clean) removeSpecks(grid, mapped);

  const out = new Uint8ClampedArray(cells * 3);
  for (let i = 0; i < cells; i += 1) {
    const p = mapped.index[i];
    if (p < 0) { grid.opaque[i] = 0; continue; }
    out[i * 3] = palette[p][0]; out[i * 3 + 1] = palette[p][1]; out[i * 3 + 2] = palette[p][2];
  }
  state.grid = { width: grid.width, height: grid.height, rgb: out, opaque: grid.opaque };
  state.pixelSize = settings.pixelSize;
  state.outputWidth = grid.width * settings.pixelSize;
  state.outputHeight = grid.height * settings.pixelSize;
  renderPreview();
}

// 先按“一格一个像素”画出小图，再关闭平滑整数倍放大：每一格都是边界锐利的纯色方块
function renderPreview() {
  const { width, height, rgb, opaque } = state.grid;
  const image = new ImageData(width, height);
  for (let i = 0; i < width * height; i += 1) {
    if (!opaque[i]) continue;
    image.data[i * 4] = rgb[i * 3]; image.data[i * 4 + 1] = rgb[i * 3 + 1]; image.data[i * 4 + 2] = rgb[i * 3 + 2]; image.data[i * 4 + 3] = 255;
  }
  gridCanvas.width = width; gridCanvas.height = height;
  gridContext.putImageData(image, 0, 0);
  controls.previewCanvas.width = state.outputWidth;
  controls.previewCanvas.height = state.outputHeight;
  previewContext.imageSmoothingEnabled = false;
  previewContext.clearRect(0, 0, state.outputWidth, state.outputHeight);
  previewContext.drawImage(gridCanvas, 0, 0, state.outputWidth, state.outputHeight);

  controls.previewCanvas.hidden = false;
  controls.emptyState.hidden = true;
  controls.canvasMeta.textContent = `${state.outputWidth} × ${state.outputHeight} · ${width} × ${height} 格`;
  controls.exportPng.disabled = false;
  controls.exportSvg.disabled = false;
}

function syncLevels() {
  const range = levelRanges[state.mode];
  controls.levels.max = range.max;
  controls.levels.value = state.levels[state.mode];
  controls.levelsLabel.textContent = range.label;
}

function setMode(mode) {
  state.mode = mode;
  controls.monoMode.classList.toggle("active", mode === "mono");
  controls.colorMode.classList.toggle("active", mode === "color");
  controls.monoMode.setAttribute("aria-pressed", String(mode === "mono"));
  controls.colorMode.setAttribute("aria-pressed", String(mode === "color"));
  syncLevels();
  updateLabels();
  processImage();
}

function setSwitch(key, on) {
  state[key] = on;
  controls[key].setAttribute("aria-checked", String(on));
}

function resetSettings() {
  controls.pixelSize.value = defaults.pixelSize;
  controls.dither.value = defaults.dither;
  controls.contrast.value = defaults.contrast;
  controls.brightness.value = defaults.brightness;
  state.levels = { ...defaults.levels };
  setSwitch("sharp", defaults.sharp);
  setSwitch("clean", defaults.clean);
  setMode(defaults.mode);
  updateLabels();
}

function loadFile(file) {
  if (!file || !file.type.startsWith("image/")) return;
  state.fileName = file.name.replace(/\.[^.]+$/, "") || "pixel";

  const reader = new FileReader();
  reader.onload = () => {
    const image = new Image();
    image.onload = () => {
      state.image = image;
      processImage();
    };
    image.src = reader.result;
  };
  reader.readAsDataURL(file);
}

function downloadBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function exportPng() {
  controls.previewCanvas.toBlob((blob) => {
    if (blob) downloadBlob(blob, `${state.fileName}-pixel.png`);
  }, "image/png");
}

function exportSvg() {
  const { width, height, rgb, opaque } = state.grid;
  const size = state.pixelSize;
  const hex = (i) => "#" + [rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2]].map((v) => v.toString(16).padStart(2, "0")).join("");
  const rects = [];
  // 同一行里相邻且同色的格子合并成一个矩形，文件更小，也不会在格子之间露出细缝
  for (let y = 0; y < height; y += 1) {
    let x = 0;
    while (x < width) {
      const start = y * width + x;
      if (!opaque[start]) { x += 1; continue; }
      const color = hex(start);
      let run = 1;
      while (x + run < width && opaque[start + run] && hex(start + run) === color) run += 1;
      rects.push(`<rect x="${x * size}" y="${y * size}" width="${run * size}" height="${size}" fill="${color}"/>`);
      x += run;
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${state.outputWidth}" height="${state.outputHeight}" viewBox="0 0 ${state.outputWidth} ${state.outputHeight}" shape-rendering="crispEdges">${rects.join("")}</svg>`;
  downloadBlob(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }), `${state.fileName}-pixel.svg`);
}

for (const control of [
  controls.pixelSize,
  controls.dither,
  controls.contrast,
  controls.brightness,
  controls.levels,
]) {
  control.addEventListener("input", processImage);
}
controls.levels.addEventListener("input", () => { state.levels[state.mode] = Number(controls.levels.value); });
for (const key of ["sharp", "clean"]) {
  controls[key].addEventListener("click", () => { setSwitch(key, !state[key]); processImage(); });
}

controls.fileInput.addEventListener("change", (event) => {
  loadFile(event.target.files[0]);
});

controls.monoMode.addEventListener("click", () => setMode("mono"));
controls.colorMode.addEventListener("click", () => setMode("color"));
controls.resetSettings.addEventListener("click", resetSettings);
controls.exportPng.addEventListener("click", exportPng);
controls.exportSvg.addEventListener("click", exportSvg);

controls.dropZone.addEventListener("dragover", (event) => {
  event.preventDefault();
  controls.dropZone.classList.add("drag-over");
});

controls.dropZone.addEventListener("dragleave", () => {
  controls.dropZone.classList.remove("drag-over");
});

controls.dropZone.addEventListener("drop", (event) => {
  event.preventDefault();
  controls.dropZone.classList.remove("drag-over");
  loadFile(event.dataTransfer.files[0]);
});

syncLevels();
updateLabels();
