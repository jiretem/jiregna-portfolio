const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

const els = {
  fileInput: $("#fileInput"),
  pageList: $("#pageList"),
  sidebarEmpty: $("#sidebarEmpty"),
  pageCountBadge: $("#pageCountBadge"),
  sidebarHint: $("#sidebarHint"),
  emptyState: $("#emptyState"),
  editorState: $("#editorState"),
  activeImage: $("#activeImage"),
  pageCanvas: $("#pageCanvas"),
  activePosition: $("#activePosition"),
  exportBtn: $("#exportBtn"),
  documentName: $("#documentName"),
  saveLabel: $("#saveLabel"),
  savedState: $(".saved-state"),
  dropOverlay: $("#dropOverlay"),
  cameraDialog: $("#cameraDialog"),
  cameraVideo: $("#cameraVideo"),
  cameraMessage: $("#cameraMessage"),
  cameraPageCount: $("#cameraPageCount"),
  captureCanvas: $("#captureCanvas"),
  exportDialog: $("#exportDialog"),
  exportName: $("#exportName"),
  exportMeta: $("#exportMeta"),
  toast: $("#toast")
};

let pages = [];
let activeId = null;
let cameraStream = null;
let dragId = null;
let saveTimer = null;
let toastTimer = null;
let deferredInstallPrompt = null;
let storageWarningShown = false;

const DB_NAME = "paperly-local";
const DB_VERSION = 1;
const SESSION_STORE = "sessions";
const SESSION_KEY = "current";

const filterStyles = {
  original: "none",
  enhance: "contrast(1.12) saturate(1.08) brightness(1.03)",
  grayscale: "grayscale(1) contrast(1.06)",
  bw: "grayscale(1) contrast(1.65) brightness(1.08)"
};

function makeId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function showToast(message) {
  clearTimeout(toastTimer);
  els.toast.textContent = message;
  els.toast.classList.add("show");
  toastTimer = setTimeout(() => els.toast.classList.remove("show"), 2400);
}

function pageLabel(index) {
  return `Page ${index + 1}`;
}

function getActivePage() {
  return pages.find((page) => page.id === activeId) || null;
}

function markSaving() {
  clearTimeout(saveTimer);
  els.savedState.classList.add("saving");
  els.saveLabel.textContent = "Saving…";
  saveTimer = setTimeout(async () => {
    const saved = await saveSession();
    els.savedState.classList.remove("saving");
    els.saveLabel.textContent = saved ? "Saved locally" : "Open session only";
  }, 450);
}

function openDatabase() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) {
      reject(new Error("Local database is unavailable"));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(SESSION_STORE)) database.createObjectStore(SESSION_STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function readStoredSession() {
  try {
    const database = await openDatabase();
    const result = await new Promise((resolve, reject) => {
      const transaction = database.transaction(SESSION_STORE, "readonly");
      const request = transaction.objectStore(SESSION_STORE).get(SESSION_KEY);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
    database.close();
    return result;
  } catch (_) {
    return null;
  }
}

async function saveSession() {
  try {
    const database = await openDatabase();
    await new Promise((resolve, reject) => {
      const transaction = database.transaction(SESSION_STORE, "readwrite");
      transaction.objectStore(SESSION_STORE).put({
        documentName: els.documentName.value,
        activeId,
        pages,
        savedAt: new Date().toISOString()
      }, SESSION_KEY);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
    database.close();
    try { localStorage.setItem("paperly-document-name", els.documentName.value); } catch (_) {}
    return true;
  } catch (_) {
    if (!storageWarningShown && pages.length) {
      storageWarningShown = true;
      showToast("Device storage is full. Export this document before leaving.");
    }
    return false;
  }
}

function render() {
  const hasPages = pages.length > 0;
  els.emptyState.hidden = hasPages;
  els.editorState.hidden = !hasPages;
  els.sidebarEmpty.hidden = hasPages;
  els.exportBtn.disabled = !hasPages;
  els.pageCountBadge.textContent = String(pages.length);
  els.sidebarHint.textContent = hasPages ? `${pages.length} ${pages.length === 1 ? "page" : "pages"} in this document` : "Add several photos at once";

  els.pageList.innerHTML = "";
  pages.forEach((page, index) => {
    const item = document.createElement("div");
    item.className = `page-item${page.id === activeId ? " active" : ""}`;
    item.draggable = true;
    item.dataset.id = page.id;
    item.setAttribute("role", "button");
    item.setAttribute("tabindex", "0");
    item.setAttribute("aria-label", `Select ${pageLabel(index)}`);
    item.innerHTML = `
      <div class="page-thumb"><img src="${page.url}" alt="" style="transform:rotate(${page.rotation}deg);filter:${filterStyles[page.filter]}"></div>
      <div class="page-info"><strong>${pageLabel(index)}</strong><span>${page.filter === "bw" ? "B&W" : page.filter[0].toUpperCase() + page.filter.slice(1)}</span></div>
      <span class="drag-handle" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="9" cy="7" r="1.2"/><circle cx="15" cy="7" r="1.2"/><circle cx="9" cy="12" r="1.2"/><circle cx="15" cy="12" r="1.2"/><circle cx="9" cy="17" r="1.2"/><circle cx="15" cy="17" r="1.2"/></svg></span>`;
    item.addEventListener("click", () => selectPage(page.id));
    item.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") { event.preventDefault(); selectPage(page.id); }
    });
    item.addEventListener("dragstart", () => {
      dragId = page.id;
      item.classList.add("dragging");
    });
    item.addEventListener("dragend", () => {
      dragId = null;
      item.classList.remove("dragging");
      $$(".page-item").forEach((node) => node.classList.remove("drag-over"));
    });
    item.addEventListener("dragover", (event) => {
      event.preventDefault();
      if (dragId && dragId !== page.id) item.classList.add("drag-over");
    });
    item.addEventListener("dragleave", () => item.classList.remove("drag-over"));
    item.addEventListener("drop", (event) => {
      event.preventDefault();
      reorderPages(dragId, page.id);
    });
    els.pageList.appendChild(item);
  });

  if (hasPages) renderActivePage();
}

function renderActivePage() {
  const page = getActivePage() || pages[0];
  if (!page) return;
  if (!activeId) activeId = page.id;
  const index = pages.findIndex((item) => item.id === page.id);
  els.activeImage.src = page.url;
  els.activeImage.style.transform = `rotate(${page.rotation}deg)`;
  els.activeImage.style.filter = filterStyles[page.filter];
  els.activeImage.classList.toggle("rotated-sideways", page.rotation % 180 !== 0);
  els.activePosition.textContent = `Page ${index + 1} of ${pages.length}`;
  $$(".filter-chip").forEach((chip) => chip.classList.toggle("active", chip.dataset.filter === page.filter));
}

function selectPage(id) {
  activeId = id;
  render();
}

function reorderPages(fromId, toId) {
  if (!fromId || !toId || fromId === toId) return;
  const from = pages.findIndex((page) => page.id === fromId);
  const to = pages.findIndex((page) => page.id === toId);
  const [moved] = pages.splice(from, 1);
  pages.splice(to, 0, moved);
  render();
  markSaving();
}

function loadImageFiles(files) {
  const validFiles = [...files].filter((file) => file.type.startsWith("image/"));
  if (!validFiles.length) {
    showToast("Choose image files such as JPG, PNG, or WebP");
    return;
  }
  let loaded = 0;
  validFiles.forEach((file) => {
    const reader = new FileReader();
    reader.onload = () => {
      const page = { id: makeId(), url: reader.result, rotation: 0, filter: "enhance", name: file.name };
      pages.push(page);
      loaded += 1;
      if (!activeId) activeId = page.id;
      if (loaded === validFiles.length) {
        render();
        markSaving();
        showToast(`${loaded} ${loaded === 1 ? "page" : "pages"} added`);
      }
    };
    reader.onerror = () => showToast(`Couldn’t read ${file.name}`);
    reader.readAsDataURL(file);
  });
}

function openFilePicker() {
  els.fileInput.value = "";
  els.fileInput.click();
}

function rotateActive(amount) {
  const page = getActivePage();
  if (!page) return;
  page.rotation = (page.rotation + amount + 360) % 360;
  render();
  markSaving();
}

function deleteActive() {
  const index = pages.findIndex((page) => page.id === activeId);
  if (index < 0) return;
  pages.splice(index, 1);
  activeId = pages[Math.min(index, pages.length - 1)]?.id || null;
  render();
  markSaving();
  showToast("Page removed");
}

function setFilter(filter) {
  const page = getActivePage();
  if (!page || !filterStyles[filter]) return;
  page.filter = filter;
  render();
  markSaving();
}

async function openCamera() {
  els.cameraDialog.showModal();
  els.cameraMessage.hidden = true;
  els.cameraVideo.hidden = false;
  updateCameraCount();
  try {
    cameraStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1440 } },
      audio: false
    });
    els.cameraVideo.srcObject = cameraStream;
  } catch (error) {
    els.cameraVideo.hidden = true;
    els.cameraMessage.hidden = false;
    els.cameraMessage.textContent = location.protocol === "file:"
      ? "Camera access may be blocked for local files. Open the app through a local web server, or use Import pages instead."
      : "Camera access is unavailable. Check your browser permission, or use Import pages instead.";
  }
}

function stopCamera() {
  if (cameraStream) cameraStream.getTracks().forEach((track) => track.stop());
  cameraStream = null;
  els.cameraVideo.srcObject = null;
}

function closeCamera() {
  stopCamera();
  els.cameraDialog.close();
}

function updateCameraCount() {
  els.cameraPageCount.textContent = `${pages.length} ${pages.length === 1 ? "page" : "pages"} captured`;
}

function capturePage() {
  const video = els.cameraVideo;
  if (!cameraStream || !video.videoWidth) {
    showToast("Camera is not ready yet");
    return;
  }
  const canvas = els.captureCanvas;
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  canvas.getContext("2d").drawImage(video, 0, 0);
  const page = { id: makeId(), url: canvas.toDataURL("image/jpeg", .9), rotation: 0, filter: "enhance", name: `Camera page ${pages.length + 1}` };
  pages.push(page);
  activeId = page.id;
  updateCameraCount();
  render();
  markSaving();
  els.cameraDialog.animate([{ opacity: .86 }, { opacity: 1 }], { duration: 120 });
  showToast("Page captured — keep going");
}

function safeDocumentName() {
  return (els.documentName.value.trim() || "Untitled scan").replace(/[\\/:*?\"<>|]/g, "-");
}

function openExport() {
  if (!pages.length) return;
  els.exportName.textContent = `${safeDocumentName()}.pdf`;
  els.exportMeta.textContent = `${pages.length} ${pages.length === 1 ? "page" : "pages"} · PDF document`;
  els.exportDialog.showModal();
}

function htmlEscape(value) {
  return value.replace(/[&<>'"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[char]));
}

function printPdf() {
  const pageSize = $("#pageSize").value;
  const margin = $("#pageMargin").value;
  const sizeRule = pageSize === "a4" ? "A4" : pageSize === "letter" ? "letter" : "auto";
  const marginRule = margin === "small" ? "8mm" : margin === "normal" ? "16mm" : "0";
  const popup = window.open("", "_blank");
  if (!popup) {
    showToast("Allow pop-ups to open the PDF export");
    return;
  }
  const imagePages = pages.map((page, index) => `
    <section class="print-page" aria-label="Page ${index + 1}">
      <img class="${page.rotation % 180 !== 0 ? "sideways" : ""}" src="${page.url}" alt="${htmlEscape(pageLabel(index))}" style="transform:rotate(${page.rotation}deg);filter:${filterStyles[page.filter]}">
    </section>`).join("");
  popup.document.write(`<!doctype html><html><head><title>${htmlEscape(safeDocumentName())}</title><style>
    @page{size:${sizeRule};margin:${marginRule}}
    *{box-sizing:border-box}html,body{margin:0;padding:0;background:white}
    .print-page{width:100vw;height:100vh;display:flex;align-items:center;justify-content:center;page-break-after:always;break-after:page;overflow:hidden}
    .print-page:last-child{page-break-after:auto;break-after:auto}
    img{display:block;max-width:100%;max-height:100%;object-fit:contain}
    img.sideways{max-width:100vh;max-height:100vw}
    @media screen{body{background:#e6e9e8}.print-page{width:210mm;height:297mm;margin:16px auto;background:white;box-shadow:0 5px 25px #0002}}
  </style></head><body>${imagePages}<script>window.addEventListener('load',()=>setTimeout(()=>window.print(),250));<\/script></body></html>`);
  popup.document.close();
  els.exportDialog.close();
}

function newScan() {
  if (pages.length && !window.confirm("Start a new scan? The current pages will be cleared.")) return;
  pages = [];
  activeId = null;
  els.documentName.value = "Untitled scan";
  render();
  markSaving();
}

function isInstalledApp() {
  return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true || window.Capacitor?.isNativePlatform?.();
}

function showInstallInstructions() {
  const instructions = $("#installInstructions");
  const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
  if (isIos) {
    instructions.innerHTML = `<strong>Install on iPhone or iPad</strong><ol><li>Open Paperly in <b>Safari</b>.</li><li>Tap the <b>Share</b> button.</li><li>Choose <b>Add to Home Screen</b>, then tap <b>Add</b>.</li></ol>`;
  } else {
    instructions.innerHTML = `<strong>Install Paperly from your browser</strong><ol><li>Open the browser menu.</li><li>Choose <b>Install app</b> or <b>Add to Home screen</b>.</li><li>Confirm the installation.</li></ol>`;
  }
  $("#installDialog").showModal();
}

async function requestInstall() {
  if (!deferredInstallPrompt) {
    showInstallInstructions();
    return;
  }
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  $("#installBtn").hidden = true;
}

function setupInstallation() {
  const installButton = $("#installBtn");
  if (isInstalledApp()) return;
  if (/iphone|ipad|ipod/i.test(navigator.userAgent)) installButton.hidden = false;
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredInstallPrompt = event;
    installButton.hidden = false;
  });
  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    installButton.hidden = true;
    showToast("Paperly installed");
  });
  installButton.addEventListener("click", requestInstall);
  $("#closeInstallBtn").addEventListener("click", () => $("#installDialog").close());
}

function registerServiceWorker() {
  if (!("serviceWorker" in navigator) || location.protocol === "file:") return;
  navigator.serviceWorker.register("service-worker.js").catch(() => {});
}

function bindEvents() {
  ["#addFilesBtn", "#addFilesCompact", "#uploadHeroBtn"].forEach((selector) => $(selector).addEventListener("click", openFilePicker));
  els.fileInput.addEventListener("change", (event) => loadImageFiles(event.target.files));
  $("#cameraBtn").addEventListener("click", openCamera);
  $("#closeCameraBtn").addEventListener("click", closeCamera);
  $("#finishCameraBtn").addEventListener("click", closeCamera);
  $("#captureBtn").addEventListener("click", capturePage);
  $("#rotateLeftBtn").addEventListener("click", () => rotateActive(-90));
  $("#rotateRightBtn").addEventListener("click", () => rotateActive(90));
  $("#deletePageBtn").addEventListener("click", deleteActive);
  $("#filterGroup").addEventListener("click", (event) => {
    const button = event.target.closest("[data-filter]");
    if (button) setFilter(button.dataset.filter);
  });
  els.exportBtn.addEventListener("click", openExport);
  $("#closeExportBtn").addEventListener("click", () => els.exportDialog.close());
  $("#printPdfBtn").addEventListener("click", printPdf);
  $("#newScanBtn").addEventListener("click", newScan);
  els.documentName.addEventListener("input", markSaving);
  els.documentName.addEventListener("keydown", (event) => { if (event.key === "Enter") els.documentName.blur(); });

  [els.cameraDialog, els.exportDialog, $("#installDialog")].forEach((dialog) => {
    dialog.addEventListener("click", (event) => {
      const bounds = dialog.getBoundingClientRect();
      const outside = event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom;
      if (outside) dialog === els.cameraDialog ? closeCamera() : dialog.close();
    });
    dialog.addEventListener("cancel", () => { if (dialog === els.cameraDialog) stopCamera(); });
  });

  let dragDepth = 0;
  document.addEventListener("dragenter", (event) => {
    if ([...event.dataTransfer.types].includes("Files")) { dragDepth += 1; els.dropOverlay.classList.add("active"); }
  });
  document.addEventListener("dragover", (event) => { if ([...event.dataTransfer.types].includes("Files")) event.preventDefault(); });
  document.addEventListener("dragleave", () => { dragDepth -= 1; if (dragDepth <= 0) { dragDepth = 0; els.dropOverlay.classList.remove("active"); } });
  document.addEventListener("drop", (event) => {
    if (event.dataTransfer.files.length) {
      event.preventDefault();
      dragDepth = 0;
      els.dropOverlay.classList.remove("active");
      loadImageFiles(event.dataTransfer.files);
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Delete" && pages.length && !["INPUT", "SELECT"].includes(document.activeElement.tagName)) deleteActive();
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "o") { event.preventDefault(); openFilePicker(); }
  });
}

async function init() {
  const stored = await readStoredSession();
  if (stored?.pages?.length) {
    pages = stored.pages;
    activeId = pages.some((page) => page.id === stored.activeId) ? stored.activeId : pages[0].id;
    els.documentName.value = stored.documentName || "Untitled scan";
  } else {
    try { els.documentName.value = localStorage.getItem("paperly-document-name") || "Untitled scan"; } catch (_) {}
  }
  bindEvents();
  render();
  setupInstallation();
  registerServiceWorker();
}

init();
