
/* =========================================
   NEXUS STUDIO 2.0
   Dynamic project and file management
========================================= */

const $ = id => document.getElementById(id);

const editor = $("codeEditor");
const fileTree = $("fileTree");
const tabsArea = $("tabsArea");
const previewFrame = $("previewFrame");
const previewStage = $("previewStage");
const modalOverlay = $("modalOverlay");
const modalInput = $("modalInput");

const STORAGE_KEY = "nexus-studio-v2";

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

let project = {
  files: { ...initialFiles },
  folders: [],
  openFiles: ["index.html", "style.css", "script.js"],
  activeFile: "index.html"
};

let saveTimer;
let previewTimer;
let toastTimer;
let modalMode = "file";
let pendingAction = null;
let dirty = false;

/* =========================================
   FILE UTILITIES
========================================= */

function getExtension(name) {
  const index = name.lastIndexOf(".");
  return index > 0 ? name.slice(index + 1).toLowerCase() : "";
}

function getFileIcon(name) {
  const ext = getExtension(name);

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

  return icons[ext] || ["·", "#a0a9ba"];
}

function normalizeName(name) {
  return name.trim().replace(/\\/g, "/").replace(/^\/+/, "");
}

function validName(name) {
  if (!name || name.length > 150) return false;
  if (name.includes("..") || name.endsWith("/")) return false;
  if (/[<>:"|?*\x00-\x1f]/.test(name)) return false;
  return true;
}

function isFolder(name) {
  return project.folders.includes(name);
}

function getFiles() {
  return Object.keys(project.files).sort((a, b) => a.localeCompare(b));
}

function getFileCount() {
  const count = Object.keys(project.files).length;
  return `${count} fichier${count > 1 ? "s" : ""}`;
}

/* =========================================
   INITIALIZATION
========================================= */

function loadProject() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return;

    const data = JSON.parse(saved);

    if (data && data.files && typeof data.files === "object") {
      const validFiles = {};

      Object.entries(data.files).forEach(([name, content]) => {
        if (typeof content === "string" && validName(name)) {
          validFiles[name] = content;
        }
      });

      project.files = validFiles;
      project.folders = Array.isArray(data.folders)
        ? data.folders.filter(validName)
        : [];

      project.openFiles = Array.isArray(data.openFiles)
        ? data.openFiles.filter(name => name in project.files)
        : [];

      project.activeFile =
        data.activeFile in project.files
          ? data.activeFile
          : Object.keys(project.files)[0];

      if (!project.openFiles.includes(project.activeFile)) {
        project.openFiles.push(project.activeFile);
      }
    }
  } catch (error) {
    console.error("Chargement impossible :", error);
    notify("Erreur de chargement du projet");
  }
}

function persist(showMessage = false) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
    $("saveStatus").innerHTML = "<span></span> Sauvegardé";
    dirty = false;

    if (showMessage) notify("Projet sauvegardé !");
    return true;
  } catch (error) {
    $("saveStatus").textContent = "Erreur de sauvegarde";
    notify("Stockage indisponible ou plein");
    return false;
  }
}

/* =========================================
   FILE EXPLORER
========================================= */

function renderTree() {
  fileTree.replaceChildren();

  const files = getFiles();

  files.forEach(name => {
    const button = document.createElement("button");
    button.className = "tree-file";
    button.classList.toggle("active", name === project.activeFile);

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
        `Actions pour ${name} :\n1 = Renommer\n2 = Supprimer\n\nEntre 1 ou 2`
      );

      if (action === "1") renameFile(name);
      if (action === "2") deleteFile(name);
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

/* =========================================
   TABS
========================================= */

function renderTabs() {
  tabsArea.replaceChildren();

  if (!project.openFiles.length) {
    const empty = document.createElement("div");
    empty.className = "empty-tabs";
    empty.textContent = "Ouvre un fichier pour commencer";
    tabsArea.appendChild(empty);
    return;
  }

  project.openFiles.forEach(name => {
    const tab = document.createElement("button");

    tab.className = "tab";
    tab.classList.toggle("active", name === project.activeFile);

    const [icon, color] = getFileIcon(name);

    const symbol = document.createElement("span");
    symbol.className = "tree-symbol";
    symbol.style.color = color;
    symbol.textContent = icon;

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

    tab.addEventListener("click", () => openFile(name));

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
  }

  renderTabs();
  renderTree();
  persist();
}

function openFile(name) {
  if (!(name in project.files)) return;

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

/* =========================================
   CREATE FILE / FOLDER
========================================= */

function showModal(mode) {
  modalMode = mode;

  $("modalTitle").textContent =
    mode === "file" ? "Créer un fichier" :
    mode === "folder" ? "Créer un dossier" :
    "Renommer le fichier";

  $("modalDescription").textContent =
    mode === "file"
      ? "Entre le nom et l'extension de ton nouveau fichier."
      : mode === "folder"
      ? "Donne un nom à ton nouveau dossier."
      : "Entre le nouveau nom du fichier.";

  modalInput.value = "";
  modalInput.placeholder =
    mode === "file" ? "Exemple : about.html" : "Nom du dossier";

  $("confirmModal").textContent =
    mode === "file" ? "Créer le fichier" :
    mode === "folder" ? "Créer le dossier" : "Renommer";

  pendingAction = null;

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
    return;
  }

  if (name in project.files || isFolder(name)) {
    notify("Ce nom existe déjà");
    return;
  }

  project.files[name] = "";
  project.openFiles.push(name);
  project.activeFile = name;

  displayFile(name);
  renderTree();
  renderTabs();
  persist();

  notify("Fichier créé : " + name);
}

function createFolder(name) {
  name = normalizeName(name);

  if (!validName(name) || name.includes("/")) {
    notify("Nom de dossier invalide");
    return;
  }

  if (isFolder(name) || name in project.files) {
    notify("Ce nom existe déjà");
    return;
  }

  project.folders.push(name);
  renderTree();
  persist();

  notify("Dossier créé : " + name);
}

function renameFile(oldName) {
  pendingAction = oldName;
  showModal("rename");
  modalInput.value = oldName;
}

function performRename(oldName, newName) {
  newName = normalizeName(newName);

  if (!validName(newName)) {
    notify("Nom invalide");
    return;
  }

  if (newName !== oldName &&
      (newName in project.files || isFolder(newName))) {
    notify("Ce nom existe déjà");
    return;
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
}

function deleteFile(name) {
  if (!confirm(`Supprimer définitivement ${name} ?`)) return;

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
    displayFile(project.activeFile);
  } else {
    editor.value = "";
    $("editorFilename").textContent = "Aucun fichier";
  }

  renderTree();
  renderTabs();
  persist();

  notify("Fichier supprimé");
}

/* =========================================
   EDITOR
========================================= */

function saveCurrentFile() {
  if (project.activeFile &&
      project.activeFile in project.files) {
    project.files[project.activeFile] = editor.value;
  }
}

function updateLines() {
  const count = editor.value.split("\n").length;

  $("lineNumbers").textContent = Array.from(
    { length: count },
    (_, index) => index + 1
  ).join("\n");
}

function updateCursor() {
  const before = editor.value.slice(0, editor.selectionStart);
  const parts = before.split("\n");

  $("cursorPosition").textContent =
    `Ln ${parts.length}, Col ${parts.at(-1).length + 1}`;
}

function onEdit() {
  saveCurrentFile();

  updateLines();
  updateCursor();

  dirty = true;
  $("saveStatus").innerHTML =
    '<span style="background:#e8bc5c"></span> Modifications';

  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => persist(), 1000);

  clearTimeout(previewTimer);
  previewTimer = setTimeout(buildPreview, 700);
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

  if ((event.ctrlKey || event.metaKey) && event.key === "s") {
    event.preventDefault();
    saveCurrentFile();
    persist(true);
  }
});

/* =========================================
   LIVE PREVIEW
========================================= */

function buildPreview() {
  saveCurrentFile();

  const htmlName =
    project.activeFile &&
    getExtension(project.activeFile) === "html"
      ? project.activeFile
      : ("index.html" in project.files
          ? "index.html"
          : getFiles().find(name => getExtension(name) === "html"));

  if (!htmlName) {
    previewFrame.srcdoc = `
      <body style="font-family:Arial;text-align:center;padding:70px;color:#555">
        <h2>Aucun fichier HTML</h2>
        <p>Crée un fichier HTML pour afficher ton site.</p>
      </body>`;
    return;
  }

  let html = project.files[htmlName];

  const styles = getFiles().filter(name =>
    getExtension(name) === "css"
  );

  const scripts = getFiles().filter(name =>
    getExtension(name) === "js"
  );

  // CSS : injecter les feuilles de style du projet.
  const cssCode = styles.map(name => {
    return `/* ${name} */\n${project.files[name]}`;
  }).join("\n");

  const cssTag = `<style>\n${cssCode}\n</style>`;

  // Supprimer les anciennes références vers les CSS
  // pour éviter de les charger deux fois.
  html = html.replace(
    /<link\b[^>]*href=["'][^"']+\.css(?:\?[^"']*)?["'][^>]*>/gi,
    ""
  );

  if (/<\/head\s*>/i.test(html)) {
    html = html.replace(/<\/head\s*>/i, cssTag + "\n</head>");
  } else {
    html = cssTag + "\n" + html;
  }

  // JavaScript
  const jsCode = scripts.map(name => {
    return `/* ${name} */\n${project.files[name]}`;
  }).join("\n");

  const jsTag = `<script>\n${jsCode}\n<\/script>`;

  // Supprimer les anciennes références JS locales.
  html = html.replace(
    /<script\b(?=[^>]*\bsrc=["'][^"']+\.js(?:\?[^"']*)?["'])[^>]*>\s*<\/script>/gi,
    ""
  );

  if (/<\/body\s*>/i.test(html)) {
    html = html.replace(/<\/body\s*>/i, jsTag + "\n</body>");
  } else {
    html += jsTag;
  }

  previewFrame.srcdoc = html;

  $("projectInfo").textContent = "Aperçu actualisé";
}

/* =========================================
   SAVE AND EXPORT
========================================= */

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

  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function exportProject() {
  saveCurrentFile();
  persist();

  const files = getFiles();

  files.forEach((name, index) => {
    setTimeout(() => {
      download(name, project.files[name]);
    }, index * 250);
  });

  notify("Export des fichiers lancé !");
}

function importFiles(fileList) {
  const files = Array.from(fileList);

  if (!files.length) return;

  let imported = 0;

  files.forEach(file => {
    const name = normalizeName(file.name);

    if (!validName(name) || name in project.files) return;

    const reader = new FileReader();

    reader.onload = () => {
      project.files[name] = String(reader.result);
      imported++;

      if (imported === files.length ||
          imported + files.filter(f =>
            !validName(normalizeName(f.name)) ||
            normalizeName(f.name) in project.files
          ).length === files.length) {
        renderTree();
        persist();
        notify(`${imported} fichier(s) importé(s)`);
      }
    };

    reader.onerror = () => notify("Erreur de lecture : " + name);
    reader.readAsText(file);
  });
}

/* =========================================
   DEVICE PREVIEW
========================================= */

function changeDevice(device) {
  previewStage.classList.remove("mobile", "tablet");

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

/* =========================================
   NOTIFICATIONS
========================================= */

function notify(message) {
  const element = $("toast");

  element.textContent = message;
  element.classList.add("show");

  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => {
    element.classList.remove("show");
  }, 2500);
}

/* =========================================
   EVENTS
========================================= */

// Create files
$("newFileBtn").addEventListener("click", () => showModal("file"));
$("newFileTreeBtn").addEventListener("click", () => showModal("file"));
$("newFolderBtn").addEventListener("click", () => showModal("folder"));

// Modal
$("closeModal").addEventListener("click", hideModal);
$("cancelModal").addEventListener("click", hideModal);

modalOverlay.addEventListener("click", event => {
  if (event.target === modalOverlay) hideModal();
});

$("confirmModal").addEventListener("click", () => {
  const name = modalInput.value;

  if (modalMode === "file") createFile(name);
  if (modalMode === "folder") createFolder(name);
  if (modalMode === "rename" && pendingAction) {
    performRename(pendingAction, name);
  }

  if (modalMode !== "rename" || validName(normalizeName(name))) {
    hideModal();
  }
});

modalInput.addEventListener("keydown", event => {
  if (event.key === "Enter") $("confirmModal").click();
  if (event.key === "Escape") hideModal();
});

// File deletion
$("deleteFileBtn").addEventListener("click", () => {
  if (project.activeFile) deleteFile(project.activeFile);
});

// Save
$("saveBtn").addEventListener("click", () => {
  saveCurrentFile();
  persist(true);
});

// Preview
$("runBtn").addEventListener("click", () => {
  buildPreview();
  notify("Site exécuté !");
});

$("refreshBtn").addEventListener("click", buildPreview);

// Export
$("exportBtn").addEventListener("click", exportProject);
$("exportSideBtn").addEventListener("click", exportProject);

// Import
$("importBtn").addEventListener("click", () => {
  $("fileInput").click();
});

$("fileInput").addEventListener("change", event => {
  importFiles(event.target.files);
  event.target.value = "";
});

// Devices
document.querySelectorAll("[data-device]").forEach(button => {
  button.addEventListener("click", () => {
    changeDevice(button.dataset.device);
  });
});

// Reset
$("resetBtn").addEventListener("click", () => {
  if (!confirm("Réinitialiser tout le projet ?")) return;

  project = {
    files: { ...initialFiles },
    folders: [],
    openFiles: ["index.html", "style.css", "script.js"],
    activeFile: "index.html"
  };

  displayFile("index.html");
  renderTree();
  renderTabs();
  persist();
  buildPreview();

  notify("Projet réinitialisé");
});

// Fullscreen
$("fullscreenBtn").addEventListener("click", () => {
  if (!document.fullscreenElement) {
    previewFrame.requestFullscreen?.().catch(() => {
      notify("Plein écran indisponible");
    });
  } else {
    document.exitFullscreen?.();
  }
});

// Sidebar
$("sidebarToggle").addEventListener("click", () => {
  $("sidebar").classList.toggle("collapsed");
});

$("mobileMenu").addEventListener("click", () => {
  $("sidebar").classList.toggle("mobile-open");
});

// Initial load
loadProject();
renderTree();
renderTabs();

if (project.activeFile) {
  displayFile(project.activeFile);
}

buildPreview();
