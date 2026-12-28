
/* =====================================================
   NEXUS STUDIO 2.0
   Complete JavaScript Engine
===================================================== */

"use strict";

/* =====================================================
   1. DOM ELEMENTS
===================================================== */

const $ = id => document.getElementById(id);

const editor = $("codeEditor");
const fileTree = $("fileTree");
const tabsArea = $("tabsArea");
const previewFrame = $("previewFrame");
const previewStage = $("previewStage");
const modalOverlay = $("modalOverlay");
const modalInput = $("modalInput");

const STORAGE_KEY = "nexus-studio-v2";

/* =====================================================
   2. DEFAULT PROJECT
===================================================== */

const initialFiles = {
  "index.html": `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Mon site</title>
</head>
<body>
  <header>
    <h1>Bienvenue sur mon site</h1>
    <p>Créé avec NEXUS STUDIO 2.0</p>
  </header>

  <main>
    <h2>Mon espace créatif</h2>
    <p>Modifie le code pour créer ton univers.</p>
    <button id="helloBtn">Découvrir</button>
  </main>
</body>
</html>`,

  "style.css": `* {
  box-sizing: border-box;
}

body {
  margin: 0;
  font-family: Arial, sans-serif;
  background: #f4f3fa;
  color: #202034;
  text-align: center;
}

header {
  background: linear-gradient(135deg, #7255ec, #a18bff);
  color: white;
  padding: 70px 20px;
}

main {
  padding: 55px 20px;
}

button {
  background: #7255ec;
  color: white;
  border: 0;
  padding: 14px 25px;
  border-radius: 9px;
  cursor: pointer;
}

button:hover {
  background: #5438d5;
}`,

  "script.js": `const button = document.getElementById("helloBtn");

if (button) {
  button.addEventListener("click", () => {
    alert("Bienvenue sur mon site !");
  });
}`
};

/* =====================================================
   3. PROJECT STATE
===================================================== */

let project = {
  files: { ...initialFiles },
  folders: [],
  openFiles: ["index.html", "style.css", "script.js"],
  activeFile: "index.html"
};

let saveTimer = null;
let previewTimer = null;
let toastTimer = null;

let modalMode = "file";
let pendingAction = null;
let dirty = false;

/* =====================================================
   4. FILE UTILITIES
===================================================== */

function getExtension(name) {
  const index = name.lastIndexOf(".");
  return index > 0
    ? name.slice(index + 1).toLowerCase()
    : "";
}

function getFileIcon(name) {
  const icons = {
    html: ["5", "#f08c59"],
    css: ["#", "#66aaff"],
    js: ["JS", "#e7ce65"],
    json: ["{}", "#d9a6ff"],
    txt: ["T", "#9aa9bd"],
    md: ["M", "#8ba5ff"],
    svg: ["◇", "#e5b96b"],
    xml: ["X", "#ed9a65"],
    py: ["Py", "#78b7df"]
  };

  return icons[getExtension(name)] || ["·", "#a0a9ba"];
}

function normalizeName(name) {
  return String(name)
    .trim()
    .replace(/\\/g, "/")
    .replace(/^\/+/, "");
}

function validName(name) {
  if (!name || name.length > 150) return false;

  if (
    name.includes("..") ||
    name.endsWith("/") ||
    /[<>:"|?*\x00-\x1f]/.test(name)
  ) {
    return false;
  }

  return true;
}

function getFiles() {
  return Object.keys(project.files).sort((a, b) =>
    a.localeCompare(b)
  );
}

function isFolder(name) {
  return project.folders.includes(name);
}

function getFileCount() {
  const count = Object.keys(project.files).length;

  return `${count} fichier${count > 1 ? "s" : ""}`;
}

/* =====================================================
   5. PROJECT SAVE AND LOAD
===================================================== */

function loadProject() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);

    if (!saved) return;

    const data = JSON.parse(saved);

    if (!data || !data.files || typeof data.files !== "object") {
      return;
    }

    const validFiles = {};

    Object.entries(data.files).forEach(([name, content]) => {
      if (
        validName(name) &&
        typeof content === "string"
      ) {
        validFiles[name] = content;
      }
    });

    project.files = validFiles;

    project.folders = Array.isArray(data.folders)
      ? data.folders.filter(name =>
          typeof name === "string" &&
          validName(name) &&
          !name.includes("/")
        )
      : [];

    project.openFiles = Array.isArray(data.openFiles)
      ? [...new Set(data.openFiles)].filter(
          name => typeof name === "string" &&
          Object.hasOwn(project.files, name)
        )
      : [];

    project.activeFile =
      typeof data.activeFile === "string" &&
      Object.hasOwn(project.files, data.activeFile)
        ? data.activeFile
        : Object.keys(project.files)[0] || null;

    if (
      project.activeFile &&
      !project.openFiles.includes(project.activeFile)
    ) {
      project.openFiles.push(project.activeFile);
    }

  } catch (error) {
    console.error("Erreur de chargement :", error);
    notify("Impossible de charger le projet");
  }
}

function persist(showMessage = false) {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(project)
    );

    dirty = false;

    $("saveStatus").innerHTML =
      "<span></span> Sauvegardé";

    if (showMessage) {
      notify("Projet sauvegardé !");
    }

    return true;

  } catch (error) {
    console.error("Erreur de sauvegarde :", error);

    $("saveStatus").textContent =
      "Erreur de sauvegarde";

    notify("Stockage indisponible ou plein");

    return false;
  }
}

/* =====================================================
   6. FILE EXPLORER
===================================================== */

function renderTree() {
  fileTree.replaceChildren();

  getFiles().forEach(name => {
    const button = document.createElement("button");

    button.className = "tree-file";

    if (name === project.activeFile) {
      button.classList.add("active");
    }

    const [icon, color] = getFileIcon(name);

    const symbol = document.createElement("span");
    symbol.className = "tree-symbol";
    symbol.textContent = icon;
    symbol.style.color = color;

    const label = document.createElement("span");
    label.textContent = name;
    label.title = name;

    button.append(symbol, label);

    button.addEventListener("click", () => {
      openFile(name);
    });

    button.addEventListener("contextmenu", event => {
      event.preventDefault();

      const action = prompt(
        `Actions pour ${name}\n\n1 = Renommer\n2 = Supprimer`
      );

      if (action === "1") {
        renameFile(name);
      }

      if (action === "2") {
        deleteFile(name);
      }
    });

    fileTree.appendChild(button);
  });

  project.folders.forEach(name => {
    const folder = document.createElement("div");

    folder.className = "folder-item";
    folder.textContent = "▣ " + name;

    fileTree.appendChild(folder);
  });

  $("fileCount").textContent = getFileCount();
}

/* =====================================================
   7. EDITOR TABS
===================================================== */

function renderTabs() {
  tabsArea.replaceChildren();

  if (project.openFiles.length === 0) {
    const empty = document.createElement("div");

    empty.className = "empty-tabs";
    empty.textContent = "Ouvre un fichier pour commencer";

    tabsArea.appendChild(empty);
    return;
  }

  project.openFiles.forEach(name => {
    const tab = document.createElement("button");

    tab.className = "tab";

    if (name === project.activeFile) {
      tab.classList.add("active");
    }

    const [icon, color] = getFileIcon(name);

    const symbol = document.createElement("span");

    symbol.className = "tree-symbol";
    symbol.textContent = icon;
    symbol.style.color = color;

    const label = document.createElement("span");

    label.className = "tab-name";
    label.textContent = name;

    const close = document.createElement("span");

    close.className = "tab-close";
    close.textContent = "×";
    close.title = "Fermer";

    close.addEventListener("click", event => {
      event.stopPropagation();
      closeTab(name);
    });

    tab.append(symbol, label, close);

    tab.addEventListener("click", () => {
      openFile(name);
    });

    tabsArea.appendChild(tab);
  });
}

function closeTab(name) {
  saveCurrentFile();

  project.openFiles = project.openFiles.filter(
    file => file !== name
  );

  if (project.activeFile === name) {
    project.activeFile =
      project.openFiles[project.openFiles.length - 1] || null;
  }

  if (project.activeFile) {
    displayFile(project.activeFile);
  } else {
    editor.value = "";
    $("editorFilename").textContent = "Aucun fichier";
    $("languageLabel").textContent = "TEXT";

    updateLines();
    updateCursor();
  }

  renderTabs();
  renderTree();
  persist();
}

function openFile(name) {
  if (!Object.hasOwn(project.files, name)) return;

  saveCurrentFile();

  if (!project.openFiles.includes(name)) {
    project.openFiles.push(name);
  }

  project.activeFile = name;

  displayFile(name);
  renderTabs();
  renderTree();
}

function displayFile(name) {
  editor.value = project.files[name] ?? "";

  $("editorFilename").textContent = name;

  $("languageLabel").textContent =
    getExtension(name).toUpperCase() || "TEXT";

  updateLines();
  updateCursor();
}

/* =====================================================
   8. CREATE FILES AND FOLDERS
===================================================== */

function showModal(mode) {
  modalMode = mode;
  pendingAction = null;

  const titles = {
    file: "Créer un fichier",
    folder: "Créer un dossier",
    rename: "Renommer le fichier"
  };

  const descriptions = {
    file: "Entre le nom et l'extension de ton nouveau fichier.",
    folder: "Donne un nom à ton nouveau dossier.",
    rename: "Entre le nouveau nom du fichier."
  };

  $("modalTitle").textContent = titles[mode];
  $("modalDescription").textContent = descriptions[mode];

  $("confirmModal").textContent =
    mode === "file" ? "Créer le fichier" :
    mode === "folder" ? "Créer le dossier" :
    "Renommer";

  modalInput.value = "";

  modalInput.placeholder =
    mode === "file"
      ? "Exemple : about.html"
      : mode === "folder"
      ? "Nom du dossier"
      : "Nouveau nom";

  modalOverlay.classList.add("open");

  setTimeout(() => modalInput.focus(), 100);
}

function hideModal() {
  modalOverlay.classList.remove("open");
  pendingAction = null;
}

function createFile(name) {
  name = normalizeName(name);

  if (!validName(name)) {
    notify("Nom de fichier invalide");
    return false;
  }

  if (
    Object.hasOwn(project.files, name) ||
    isFolder(name)
  ) {
    notify("Ce nom existe déjà");
    return false;
  }

  project.files[name] = "";

  project.openFiles.push(name);
  project.activeFile = name;

  displayFile(name);

  renderTree();
  renderTabs();

  persist();

  notify("Fichier créé : " + name);

  return true;
}

function createFolder(name) {
  name = normalizeName(name);

  if (
    !validName(name) ||
    name.includes("/") ||
    name.includes(".")
  ) {
    notify("Nom de dossier invalide");
    return false;
  }

  if (
    isFolder(name) ||
    Object.hasOwn(project.files, name)
  ) {
    notify("Ce nom existe déjà");
    return false;
  }

  project.folders.push(name);

  renderTree();
  persist();

  notify("Dossier créé : " + name);

  return true;
}

/* =====================================================
   9. RENAME FILES
===================================================== */

function renameFile(oldName) {
  if (!Object.hasOwn(project.files, oldName)) return;

  showModal("rename");

  pendingAction = oldName;

  modalInput.value = oldName;

  modalInput.focus();
  modalInput.select();
}

function performRename(oldName, newName) {
  newName = normalizeName(newName);

  if (!validName(newName)) {
    notify("Nom invalide");
    return false;
  }

  if (
    newName !== oldName &&
    (
      Object.hasOwn(project.files, newName) ||
      isFolder(newName)
    )
  ) {
    notify("Ce nom existe déjà");
    return false;
  }

  if (newName === oldName) {
    return true;
  }

  const content = project.files[oldName];

  delete project.files[oldName];

  project.files[newName] = content;

  project.openFiles = project.openFiles.map(name =>
    name === oldName ? newName : name
  );

  if (project.activeFile === oldName) {
    project.activeFile = newName;
    displayFile(newName);
  }

  renderTree();
  renderTabs();

  persist();

  notify("Fichier renommé !");

  return true;
}

/* =====================================================
   10. DELETE FILES
===================================================== */

function deleteFile(name) {
  if (!Object.hasOwn(project.files, name)) return;

  const confirmed = confirm(
    `Supprimer définitivement ${name} ?`
  );

  if (!confirmed) return;

  delete project.files[name];

  project.openFiles = project.openFiles.filter(
    file => file !== name
  );

  if (project.activeFile === name) {
    project.activeFile =
      project.openFiles[project.openFiles.length - 1] ||
      Object.keys(project.files)[0] ||
      null;
  }

  if (project.activeFile) {
    if (!project.openFiles.includes(project.activeFile)) {
      project.openFiles.push(project.activeFile);
    }

    displayFile(project.activeFile);

  } else {
    editor.value = "";

    $("editorFilename").textContent = "Aucun fichier";
    $("languageLabel").textContent = "TEXT";

    updateLines();
    updateCursor();
  }

  renderTree();
  renderTabs();

  persist();

  notify("Fichier supprimé");
}

/* =====================================================
   11. EDITOR FUNCTIONS
===================================================== */

function saveCurrentFile() {
  if (
    project.activeFile &&
    Object.hasOwn(project.files, project.activeFile)
  ) {
    project.files[project.activeFile] = editor.value;
  }
}

function updateLines() {
  const count = Math.max(
    1,
    editor.value.split("\n").length
  );

  $("lineNumbers").textContent = Array.from(
    { length: count },
    (_, index) => index + 1
  ).join("\n");
}

function updateCursor() {
  const before = editor.value.slice(
    0,
    editor.selectionStart
  );

  const parts = before.split("\n");

  $("cursorPosition").textContent =
    `Ln ${parts.length}, Col ${parts[parts.length - 1].length + 1}`;
}

function onEdit() {
  saveCurrentFile();

  dirty = true;

  updateLines();
  updateCursor();

  $("saveStatus").innerHTML =
    '<span style="background:#e8bc5c"></span> Modifications';

  clearTimeout(saveTimer);

  saveTimer = setTimeout(() => {
    persist();
  }, 1000);

  clearTimeout(previewTimer);

  previewTimer = setTimeout(() => {
    buildPreview();
  }, 700);
}

editor.addEventListener("input", onEdit);

editor.addEventListener("click", updateCursor);
editor.addEventListener("keyup", updateCursor);

editor.addEventListener("scroll", () => {
  $("lineNumbers").scrollTop = editor.scrollTop;
});

editor.addEventListener("keydown", event => {
  if (event.key === "Tab") {
    event.preventDefault();

    editor.setRangeText(
      "  ",
      editor.selectionStart,
      editor.selectionEnd,
      "end"
    );

    onEdit();
  }

  if (
    (event.ctrlKey || event.metaKey) &&
    event.key.toLowerCase() === "s"
  ) {
    event.preventDefault();

    saveCurrentFile();
    persist(true);
  }
});

/* =====================================================
   12. LIVE PREVIEW
===================================================== */

function buildPreview() {
  saveCurrentFile();

  const htmlName =
    project.activeFile &&
    getExtension(project.activeFile) === "html"
      ? project.activeFile
      : Object.hasOwn(project.files, "index.html")
        ? "index.html"
        : getFiles().find(
            name => getExtension(name) === "html"
          );

  if (!htmlName) {
    previewFrame.srcdoc = `
      <!DOCTYPE html>
      <html lang="fr">
      <body style="font-family:Arial;text-align:center;padding:70px;color:#555">
        <h2>Aucun fichier HTML</h2>
        <p>Crée un fichier HTML pour afficher ton site.</p>
      </body>
      </html>
    `;

    return;
  }

  let html = project.files[htmlName];

  // CSS
  const cssFiles = getFiles().filter(
    name => getExtension(name) === "css"
  );

  const cssCode = cssFiles.map(name =>
    `/* ${name} */\n${project.files[name]}`
  ).join("\n");

  const cssTag = `<style>\n${cssCode}\n</style>`;

  // Supprimer les anciennes références CSS locales.
  html = html.replace(
    /<link\b(?=[^>]*\bhref=["'][^"']+\.css(?:\?[^"']*)?["'])[^>]*>/gi,
    ""
  );

  if (/<\/head\s*>/i.test(html)) {
    html = html.replace(
      /<\/head\s*>/i,
      cssTag + "\n</head>"
    );
  } else {
    html = cssTag + "\n" + html;
  }

  // JavaScript
  const jsFiles = getFiles().filter(
    name => getExtension(name) === "js"
  );

  const jsCode = jsFiles.map(name =>
    `/* ${name} */\n${project.files[name]}`
  ).join("\n");

  // JSON safely encoded into script content.
  const jsTag =
    `<script>\n${jsCode.replace(/<\/script/gi, "<\\/script")}\n<\/script>`;

  // Remove existing local JS references.
  html = html.replace(
    /<script\b(?=[^>]*\bsrc=["'][^"']+\.js(?:\?[^"']*)?["'])[^>]*>\s*<\/script>/gi,
    ""
  );

  if (/<\/body\s*>/i.test(html)) {
    html = html.replace(
      /<\/body\s*>/i,
      jsTag + "\n</body>"
    );
  } else {
    html += jsTag;
  }

  previewFrame.srcdoc = html;

  $("projectInfo").textContent = "Aperçu actualisé";
}

/* =====================================================
   13. EXPORT
===================================================== */

function download(name, content) {
  const blob = new Blob(
    [content],
    { type: "application/octet-stream" }
  );

  const url = URL.createObjectURL(blob);

  const anchor = document.createElement("a");

  anchor.href = url;
  anchor.download = name;

  document.body.appendChild(anchor);

  anchor.click();
  anchor.remove();

  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1500);
}

function exportProject() {
  saveCurrentFile();

  if (!persist()) return;

  const files = getFiles();

  if (!files.length) {
    notify("Aucun fichier à exporter");
    return;
  }

  files.forEach((name, index) => {
    setTimeout(() => {
      download(name, project.files[name]);
    }, index * 250);
  });

  notify("Export des fichiers lancé !");
}

/* =====================================================
   14. IMPORT FILES
===================================================== */

function importFiles(fileList) {
  const files = Array.from(fileList);

  if (!files.length) return;

  let completed = 0;
  let imported = 0;

  files.forEach(file => {
    const name = normalizeName(file.name);

    if (
      !validName(name) ||
      Object.hasOwn(project.files, name)
    ) {
      completed++;

      if (completed === files.length) {
        finishImport();
      }

      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      project.files[name] = String(reader.result);
      imported++;
      completed++;

      if (completed === files.length) {
        finishImport();
      }
    };

    reader.onerror = () => {
      completed++;

      notify("Erreur de lecture : " + name);

      if (completed === files.length) {
        finishImport();
      }
    };

    reader.readAsText(file);
  });

  function finishImport() {
    renderTree();
    persist();

    notify(
      `${imported} fichier(s) importé(s)`
    );

    if (imported > 0) {
      const lastImported = files
        .map(file => normalizeName(file.name))
        .filter(name => Object.hasOwn(project.files, name))
        .at(-1);

      if (lastImported) {
        openFile(lastImported);
      }
    }
  }
}

/* =====================================================
   15. DEVICE PREVIEW
===================================================== */

function changeDevice(device) {
  previewStage.classList.remove(
    "mobile",
    "tablet"
  );

  if (device !== "desktop") {
    previewStage.classList.add(device);
  }

  document.querySelectorAll("[data-device]").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.device === device
    );
  });

  const labels = {
    desktop: "Desktop · 100%",
    tablet: "Tablet · 768px",
    mobile: "Mobile · 375px"
  };

  $("deviceLabel").textContent = labels[device];
}

/* =====================================================
   16. TOAST NOTIFICATIONS
===================================================== */

function notify(message) {
  const element = $("toast");

  element.textContent = message;

  element.classList.add("show");

  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => {
    element.classList.remove("show");
  }, 2500);
}

/* =====================================================
   17. MODAL EVENTS
===================================================== */

$("newFileBtn").addEventListener("click", () => {
  showModal("file");
});

$("newFileTreeBtn").addEventListener("click", () => {
  showModal("file");
});

$("newFolderBtn").addEventListener("click", () => {
  showModal("folder");
});

$("closeModal").addEventListener("click", hideModal);
$("cancelModal").addEventListener("click", hideModal);

modalOverlay.addEventListener("click", event => {
  if (event.target === modalOverlay) {
    hideModal();
  }
});

$("confirmModal").addEventListener("click", () => {
  const name = modalInput.value;

  let success = false;

  if (modalMode === "file") {
    success = createFile(name);
  }

  if (modalMode === "folder") {
    success = createFolder(name);
  }

  if (modalMode === "rename" && pendingAction) {
    success = performRename(
      pendingAction,
      name
    );
  }

  if (success) {
    hideModal();
  }
});

modalInput.addEventListener("keydown", event => {
  if (event.key === "Enter") {
    $("confirmModal").click();
  }

  if (event.key === "Escape") {
    hideModal();
  }
});

/* =====================================================
   18. FILE ACTIONS
===================================================== */

$("deleteFileBtn").addEventListener("click", () => {
  if (project.activeFile) {
    deleteFile(project.activeFile);
  }
});

/* =====================================================
   19. SAVE BUTTON
===================================================== */

$("saveBtn").addEventListener("click", () => {
  saveCurrentFile();
  persist(true);
});

/* =====================================================
   20. PREVIEW BUTTONS
===================================================== */

$("runBtn").addEventListener("click", () => {
  buildPreview();
  notify("Site exécuté !");
});

$("refreshBtn").addEventListener("click", buildPreview);

/* =====================================================
   21. EXPORT AND IMPORT BUTTONS
===================================================== */

$("exportBtn").addEventListener(
  "click",
  exportProject
);

$("exportSideBtn").addEventListener(
  "click",
  exportProject
);

$("importBtn").addEventListener("click", () => {
  $("fileInput").click();
});

$("fileInput").addEventListener("change", event => {
  importFiles(event.target.files);

  event.target.value = "";
});

/* =====================================================
   22. DEVICE BUTTONS
===================================================== */

document.querySelectorAll("[data-device]").forEach(button => {
  button.addEventListener("click", () => {
    changeDevice(button.dataset.device);
  });
});

/* =====================================================
   23. RESET PROJECT
===================================================== */

$("resetBtn").addEventListener("click", () => {
  if (!confirm("Réinitialiser tout le projet ?")) {
    return;
  }

  project = {
    files: { ...initialFiles },
    folders: [],
    openFiles: [
      "index.html",
      "style.css",
      "script.js"
    ],
    activeFile: "index.html"
  };

  displayFile("index.html");

  renderTree();
  renderTabs();

  persist();
  buildPreview();

  notify("Projet réinitialisé");
});

/* =====================================================
   24. FULLSCREEN
===================================================== */

$("fullscreenBtn").addEventListener("click", async () => {
  try {
    if (!document.fullscreenElement) {
      await previewFrame.requestFullscreen();
    } else {
      await document.exitFullscreen();
    }
  } catch (error) {
    console.error(error);
    notify("Plein écran indisponible");
  }
});

/* =====================================================
   25. SIDEBAR
===================================================== */

$("sidebarToggle").addEventListener("click", () => {
  $("sidebar").classList.toggle("collapsed");
});

$("mobileMenu").addEventListener("click", () => {
  $("sidebar").classList.toggle("mobile-open");
});

/* =====================================================
   26. KEYBOARD SHORTCUTS
===================================================== */

document.addEventListener("keydown", event => {
  if (
    (event.ctrlKey || event.metaKey) &&
    event.key.toLowerCase() === "s"
  ) {
    event.preventDefault();

    saveCurrentFile();
    persist(true);
  }

  if (
    (event.ctrlKey || event.metaKey) &&
    event.key.toLowerCase() === "n"
  ) {
    event.preventDefault();

    showModal("file");
  }
});

/* =====================================================
   27. INITIALIZATION
===================================================== */

function initializeNexus() {
  loadProject();

  renderTree();
  renderTabs();

  if (project.activeFile) {
    displayFile(project.activeFile);
  } else {
    editor.value = "";
    $("editorFilename").textContent = "Aucun fichier";
  }

  changeDevice("desktop");

  buildPreview();

  console.log(
    "%c NEXUS STUDIO 2.0 ",
    "background:#7655df;color:white;padding:10px;font-weight:bold;border-radius:5px"
  );

  console.log("NEXUS STUDIO initialisé !");
}

initializeNexus();
