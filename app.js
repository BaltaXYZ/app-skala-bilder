const TARGET = { width: 780, height: 520 };
const TOP_HEIGHT = 390;
const BOTTOM_HEIGHT = TARGET.height - TOP_HEIGHT;
const SEARCH_PARAMS = new URLSearchParams(window.location.search);
const IS_TEST_MODE = SEARCH_PARAMS.get("test") === "1";
const DEFAULT_NAMES = {
  full: "AgriFood_Fokus20261",
  top: "AgriFood_Fokus20261_1",
  bottom: "AgriFood_Fokus20261_2",
};

const state = {
  fullCanvas: null,
  results: new Map(),
};

const elements = {
  dropZone: document.querySelector("#drop-zone"),
  fileInput: document.querySelector("#file-input"),
  status: document.querySelector("#status"),
  progress: document.querySelector("#progress"),
  progressLabel: document.querySelector("#progress-label"),
  opacityRange: document.querySelector("#opacity-range"),
  opacityValue: document.querySelector("#opacity-value"),
  applyOpacity: document.querySelector("#apply-opacity"),
  results: document.querySelector("#results"),
  downloadAll: document.querySelector("#download-all"),
  previews: {
    full: document.querySelector("#preview-full"),
    top: document.querySelector("#preview-top"),
    bottom: document.querySelector("#preview-bottom"),
  },
  names: {
    full: document.querySelector("#name-full"),
    top: document.querySelector("#name-top"),
    bottom: document.querySelector("#name-bottom"),
  },
  downloadButtons: [...document.querySelectorAll("[data-download]")],
};

elements.fileInput.addEventListener("change", () => {
  const [file] = elements.fileInput.files;
  if (file) {
    processFile(file);
  }
});

elements.dropZone.addEventListener("dragover", (event) => {
  event.preventDefault();
  elements.dropZone.classList.add("is-dragging");
});

elements.dropZone.addEventListener("dragleave", () => {
  elements.dropZone.classList.remove("is-dragging");
});

elements.dropZone.addEventListener("drop", (event) => {
  event.preventDefault();
  elements.dropZone.classList.remove("is-dragging");

  const [file] = event.dataTransfer.files;
  if (file) {
    processFile(file);
  }
});

elements.downloadButtons.forEach((button) => {
  button.addEventListener("click", () => {
    downloadResult(button.dataset.download);
  });
});

elements.downloadAll.addEventListener("click", () => {
  ["full", "top", "bottom"].forEach((key, index) => {
    window.setTimeout(() => downloadResult(key), index * 250);
  });
});

elements.opacityRange.addEventListener("input", () => {
  elements.opacityValue.textContent = `${elements.opacityRange.value}%`;
});

elements.applyOpacity.addEventListener("click", async () => {
  await regenerateBottomImage();
});

async function processFile(file) {
  if (!file.type.startsWith("image/")) {
    setStatus("Välj en bildfil.", true);
    return;
  }

  revokeResultUrls();
  setControlsEnabled(false);
  setProgress(0);
  setStatus("Bearbetar bilden...");

  try {
    setProgress(15);
    await nextFrame();
    const image = await loadImage(file);
    setProgress(35);
    await nextFrame();
    const fullCanvas = createScaledCanvas(image);
    state.fullCanvas = fullCanvas;
    setProgress(55);
    await nextFrame();
    const topCanvas = cropCanvas(fullCanvas, 0, TOP_HEIGHT);
    const bottomCanvas = createBottomCanvas(getOpacity());
    setProgress(75);
    await nextFrame();

    await storeResult("full", fullCanvas, TARGET.width, TARGET.height);
    await storeResult("top", topCanvas, TARGET.width, TOP_HEIGHT);
    await storeResult("bottom", bottomCanvas, TARGET.width, BOTTOM_HEIGHT);

    renderResults(file.name);
    setProgress(100);
    setStatus(`Klar: ${file.name}`);
  } catch (error) {
    console.error(error);
    revokeResultUrls();
    setProgress(0);
    setStatus("Bilden kunde inte läsas in. Prova en annan bild.", true);
  }
}

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();

    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };

    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Image failed to load"));
    };

    image.src = url;
  });
}

function createScaledCanvas(image) {
  const canvas = createCanvas(TARGET.width, TARGET.height);
  const context = canvas.getContext("2d");
  const scale = Math.max(TARGET.width / image.naturalWidth, TARGET.height / image.naturalHeight);
  const scaledWidth = image.naturalWidth * scale;
  const scaledHeight = image.naturalHeight * scale;
  const offsetX = (TARGET.width - scaledWidth) / 2;
  const offsetY = (TARGET.height - scaledHeight) / 2;

  context.drawImage(image, offsetX, offsetY, scaledWidth, scaledHeight);
  return canvas;
}

function cropCanvas(sourceCanvas, y, height) {
  const canvas = createCanvas(TARGET.width, height);
  const context = canvas.getContext("2d");
  context.drawImage(
    sourceCanvas,
    0,
    y,
    TARGET.width,
    height,
    0,
    0,
    TARGET.width,
    height,
  );
  return canvas;
}

function createBottomCanvas(opacity) {
  const bottomCanvas = cropCanvas(state.fullCanvas, TOP_HEIGHT, BOTTOM_HEIGHT);
  const bottomContext = bottomCanvas.getContext("2d");
  bottomContext.fillStyle = `rgba(255, 255, 255, ${opacity})`;
  bottomContext.fillRect(0, 0, TARGET.width, BOTTOM_HEIGHT);
  return bottomCanvas;
}

function createCanvas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

async function storeResult(key, canvas, width, height) {
  const previous = state.results.get(key);
  if (previous) {
    URL.revokeObjectURL(previous.url);
  }

  const blob = await canvasToBlob(canvas);
  const url = URL.createObjectURL(blob);
  state.results.set(key, { blob, height, url, width });
}

function canvasToBlob(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
      } else {
        reject(new Error("Canvas export failed"));
      }
    }, "image/png");
  });
}

function renderResults() {
  for (const key of ["full", "top", "bottom"]) {
    const result = state.results.get(key);
    elements.previews[key].src = result.url;
    elements.previews[key].dataset.width = String(result.width);
    elements.previews[key].dataset.height = String(result.height);
    elements.names[key].value = DEFAULT_NAMES[key];
  }

  elements.results.hidden = false;
  setControlsEnabled(true);
}

async function regenerateBottomImage() {
  if (!state.fullCanvas) {
    return;
  }

  setControlsEnabled(false);
  setStatus("Ändrar transparensen...");
  setProgress(10);
  await nextFrame();

  try {
    const bottomCanvas = createBottomCanvas(getOpacity());
    setProgress(65);
    await nextFrame();
    await storeResult("bottom", bottomCanvas, TARGET.width, BOTTOM_HEIGHT);

    const result = state.results.get("bottom");
    elements.previews.bottom.src = result.url;
    elements.previews.bottom.dataset.width = String(result.width);
    elements.previews.bottom.dataset.height = String(result.height);
    setProgress(100);
    setStatus(`Nederdelen är uppdaterad med ${elements.opacityRange.value}% vitt lager.`);
  } catch (error) {
    console.error(error);
    setStatus("Nederdelen kunde inte uppdateras.", true);
  } finally {
    setControlsEnabled(true);
  }
}

function downloadResult(key) {
  const result = state.results.get(key);
  if (!result) {
    return;
  }

  const link = document.createElement("a");
  const fileName = normalizeFileName(elements.names[key].value, DEFAULT_NAMES[key]);

  if (IS_TEST_MODE) {
    const downloads = JSON.parse(document.body.dataset.downloads || "[]");
    downloads.push({ key, fileName });
    document.body.dataset.downloads = JSON.stringify(downloads);
    return;
  }

  link.href = result.url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
}

function normalizeFileName(value, fallback) {
  const trimmed = value.trim();
  const name = trimmed || fallback;
  return name.toLowerCase().endsWith(".png") ? name : `${name}.png`;
}

function setControlsEnabled(enabled) {
  elements.downloadAll.disabled = !enabled;
  elements.applyOpacity.disabled = !enabled;
  elements.downloadButtons.forEach((button) => {
    button.disabled = !enabled;
  });
}

function setStatus(message, isError = false) {
  elements.status.textContent = message;
  elements.status.classList.toggle("is-error", isError);
}

function revokeResultUrls() {
  state.results.forEach((result) => URL.revokeObjectURL(result.url));
  state.results.clear();
  state.fullCanvas = null;
  elements.results.hidden = true;
}

function getOpacity() {
  return Number(elements.opacityRange.value) / 100;
}

function setProgress(value) {
  const safeValue = Math.max(0, Math.min(100, Math.round(value)));
  elements.progress.value = safeValue;
  elements.progressLabel.textContent = `${safeValue}%`;
}

function nextFrame() {
  return new Promise((resolve) => {
    requestAnimationFrame(() => resolve());
  });
}

async function processImageForTest(width = 1200, height = 900) {
  const canvas = createCanvas(width, height);
  const context = canvas.getContext("2d");
  const gradient = context.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, "#1f7a6d");
  gradient.addColorStop(0.45, "#f3d36b");
  gradient.addColorStop(1, "#d07828");
  context.fillStyle = gradient;
  context.fillRect(0, 0, width, height);
  context.fillStyle = "rgba(255, 255, 255, 0.65)";
  context.fillRect(width * 0.18, height * 0.22, width * 0.62, height * 0.34);

  const blob = await canvasToBlob(canvas);
  const file = new File([blob], "testbild.png", { type: "image/png" });
  await processFile(file);
  return window.__bildskalareTest.getResults();
}

window.__bildskalareTest = {
  getResults() {
    return ["full", "top", "bottom"].map((key) => {
      const result = state.results.get(key);
      return result ? { key, width: result.width, height: result.height, type: result.blob.type } : null;
    });
  },
  normalizeFileName,
  processImageForTest,
  regenerateBottomImage,
};

if (IS_TEST_MODE) {
  processImageForTest().then((results) => {
    document.body.dataset.testResults = JSON.stringify(results);
  });
}
