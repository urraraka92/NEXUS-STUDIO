
/* =====================================
   NEXUS STUDIO — APPLICATION ENGINE
===================================== */

const editor = document.getElementById("codeEditor");
const lineNumbers = document.getElementById("lineNumbers");
const previewFrame = document.getElementById("previewFrame");
const previewStage = document.getElementById("previewStage");
const currentFile = document.getElementById("currentFile");
const saveStatus = document.getElementById("saveStatus");
const toast = document.getElementById("toast");

const defaultFiles = {
  html: `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Mon premier site</title>
</head>
<body>

  <header>
    <h1>Bienvenue sur mon site</h1>
    <p>Créé avec NEXUS STUDIO</p>
  </header>

  <main>
    <h2>Mon espace créatif</h2>
    <p>Modifie le HTML, le CSS et le JavaScript pour créer ton univers.</p>
    <button id="helloBtn">Clique ici</button>
  </main>

</body>
</html>`,

  css: `* {
  box-sizing: border-box;
}

body {
  margin: 0;
  font-family: Arial, sans-serif;
  background: #f5f5fa;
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
  border: none;
  padding: 14px 25px;
  border-radius: 9px;
  cursor: pointer;
  font-size: 15px;
}

button:hover {
  background: #5438d5;
}`,

  js: `const button = document.getElementById("helloBtn");

if (button) {
  button.addEventListener("click", () => {
    alert("Bienvenue dans NEXUS STUDIO !");
  });
}`
};

// Application state
let files = { ...defaultFiles };
let activeFile = "html";
let saveTimer;
let toastTimer;

// Charger les données sauvegardées
function loadProject() {
  try {
    const saved = localStorage.getItem("nexus-studio-project");

    if (saved) {
      const parsed = JSON.parse(saved);

      if (
        parsed &&
        typeof parsed.html === "string" &&
        typeof parsed.css === "string" &&
        typeof parsed.js === "string"
      ) {
        files = parsed;
      }
    }
  } catch (error) {
    console.error("Erreur de chargement :", error);
  }
}

// Changer de fichier
function switchFile(file) {
  saveCurrentEditor();

  activeFile = file;
  editor.value = files[file];

  const names = {
    html: "index.html",
    css: "style.css",
    js: "script.js"
  };

  currentFile.textContent = names[file];

  document.querySelectorAll("[data-file]").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.file === file
    );
  });

  updateLineNumbers();
  updateLineInfo();
}

// Synchroniser l'éditeur avec les données
function saveCurrentEditor() {
  files[activeFile] = editor.value;
}

// Numéros de ligne
function updateLineNumbers() {
  const count = editor.value.split("\n").length;

  lineNumbers.textContent = Array.from(
    { length: count },
    (_, index) => index + 1
  ).join("\n");
}

// Position du curseur
function updateLineInfo() {
  const position = editor.selectionStart;
  const before = editor.value.slice(0, position);
  const lines = before.split("\n");

  const line = lines.length;
  const column = lines[lines.length - 1].length + 1;

  document.getElementById("lineInfo").textContent =
    `Ligne ${line}, Colonne ${column}`;
}

// Construire le site
function buildSite() {
  saveCurrentEditor();

  const html = files.html;
  const css = files.css;
  const js = files.js;

  const styleTag = `<style>\n${css}\n</style>`;
  const scriptTag = `<script>\n${js}\n<\/script>`;

  let output;

  if (/<\/head\s*>/i.test(html)) {
    output = html.replace(
      /<\/head\s*>/i,
      styleTag + "\n</head>"
    );
  } else {
    output = styleTag + "\n" + html;
  }

  if (/<\/body\s*>/i.test(output)) {
    output = output.replace(
      /<\/body\s*>/i,
      scriptTag + "\n</body>"
    );
  } else {
    output += scriptTag;
  }

  previewFrame.srcdoc = output;

  document.getElementById("projectStatus").textContent =
    "Aperçu actualisé";

  showToast("Site exécuté avec succès !");
}

// Mise à jour automatique
function schedulePreview() {
  saveCurrentEditor();

  saveStatus.textContent = "● Modifications...";

  clearTimeout(saveTimer);

  saveTimer = setTimeout(() => {
    buildSite();
    saveProject(false);
  }, 650);
}

// Sauvegarder
function saveProject(showMessage = true) {
  saveCurrentEditor();

  try {
    localStorage.setItem(
      "nexus-studio-project",
      JSON.stringify(files)
    );

    saveStatus.textContent = "● Sauvegardé";

    if (showMessage) {
      showToast("Projet sauvegardé localement !");
    }
  } catch (error) {
    saveStatus.textContent = "● Erreur";
    showToast("Impossible de sauvegarder le projet.");
  }
}

// Notification
function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => {
    toast.classList.remove("show");
  }, 2500);
}

// Télécharger un fichier
function downloadFile(filename, content) {
  const blob = new Blob(
    [content],
    { type: "text/plain;charset=utf-8" }
  );

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;

  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Exporter les trois fichiers
function exportProject() {
  saveCurrentEditor();

  downloadFile("index.html", files.html);
  setTimeout(() => {
    downloadFile("style.css", files.css);
  }, 300);

  setTimeout(() => {
    downloadFile("script.js", files.js);
  }, 600);

  showToast("Export des fichiers lancé !");
}

// Réinitialiser
function resetProject() {
  const confirmed = confirm(
    "Veux-tu vraiment réinitialiser ton projet ?"
  );

  if (!confirmed) return;

  files = { ...defaultFiles };

  editor.value = files[activeFile];

  saveProject(false);
  updateLineNumbers();
  buildSite();

  showToast("Projet réinitialisé !");
}

// Changer la taille de l'aperçu
function changeDevice(device) {
  previewStage.classList.remove("tablet", "mobile");

  if (device !== "desktop") {
    previewStage.classList.add(device);
  }

  document.querySelectorAll(".device-btn").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.device === device
    );
  });

  const labels = {
    desktop: "Ordinateur · 100%",
    tablet: "Tablette · 768px",
    mobile: "Mobile · 375px"
  };

  document.getElementById("previewSize").textContent =
    labels[device];
}

// Plein écran
function toggleFullscreen() {
  if (!document.fullscreenElement) {
    previewFrame.requestFullscreen?.().catch(() => {
      showToast("Plein écran indisponible.");
    });
  } else {
    document.exitFullscreen?.();
  }
}

// Événements fichiers
document.querySelectorAll("[data-file]").forEach(button => {
  button.addEventListener("click", () => {
    switchFile(button.dataset.file);
  });
});

// Éditeur
editor.addEventListener("input", () => {
  updateLineNumbers();
  updateLineInfo();
  schedulePreview();
});

editor.addEventListener("click", updateLineInfo);
editor.addEventListener("keyup", updateLineInfo);

editor.addEventListener("scroll", () => {
  lineNumbers.scrollTop = editor.scrollTop;
});

// Tabulation dans l'éditeur
editor.addEventListener("keydown", event => {
  if (event.key === "Tab") {
    event.preventDefault();

    const start = editor.selectionStart;
    const end = editor.selectionEnd;

    editor.setRangeText("  ", start, end, "end");

    updateLineNumbers();
    updateLineInfo();
    schedulePreview();
  }

  if ((event.ctrlKey || event.metaKey) && event.key === "s") {
    event.preventDefault();
    saveProject();
  }
});

// Boutons
document.getElementById("runBtn").addEventListener(
  "click",
  buildSite
);

document.getElementById("refreshBtn").addEventListener(
  "click",
  buildSite
);

document.getElementById("saveBtn").addEventListener(
  "click",
  () => saveProject()
);

document.getElementById("exportBtn").addEventListener(
  "click",
  exportProject
);

document.getElementById("resetBtn").addEventListener(
  "click",
  resetProject
);

document.getElementById("fullscreenBtn").addEventListener(
  "click",
  toggleFullscreen
);

// Contrôles de périphériques
document.querySelectorAll("[data-device]").forEach(button => {
  button.addEventListener("click", () => {
    changeDevice(button.dataset.device);
  });
});

// Initialisation
loadProject();
switchFile("html");
buildSite();
