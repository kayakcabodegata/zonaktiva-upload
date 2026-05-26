'use strict';

// ============================================================
// CONFIG
// ============================================================
const CLOUDINARY_CLOUD  = 'diwp9r7zb';
const CLOUDINARY_PRESET = 'kayak-watermark';
const CLOUDINARY_URL    = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD}/image/upload`;

const ROUTES = {
  kayak: [
    'Las Negras',
    'La Fabriquilla – Arrecife de las Sirenas',
    'Agua Amarga',
    'Los Escullos'
  ],
  barco: [
    'La Isleta del Moro',
    'Las Negras',
    'La Fabriquilla'
  ]
};

// ============================================================
// STATE
// ============================================================
const state = {
  type:  null,   // 'kayak' | 'barco'
  route: null,   // route display name
  files: []      // File objects selected
};

// ============================================================
// NAVIGATION
// ============================================================
function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  const el = document.getElementById(id);
  el.classList.add('active');
  window.scrollTo(0, 0);
}

function goBack(targetScreen) {
  showScreen(targetScreen);
}

// ============================================================
// STEP 1 → TYPE SELECTION
// ============================================================
function selectType(type) {
  state.type  = type;
  state.route = null;
  state.files = [];

  const label = type === 'kayak' ? '🌊 KAYAK' : '⚓ BARCO';
  document.getElementById('route-title').textContent = `Ruta de ${label}`;

  const container = document.getElementById('route-buttons');
  container.innerHTML = '';

  ROUTES[type].forEach(route => {
    const btn = document.createElement('button');
    btn.className = 'btn-big btn-route';
    btn.textContent = route;
    btn.onclick = () => selectRoute(route);
    container.appendChild(btn);
  });

  showScreen('screen-route');
}

// ============================================================
// STEP 2 → ROUTE SELECTION
// ============================================================
function selectRoute(route) {
  state.route = route;
  state.files = [];

  const badge = document.getElementById('upload-badge');
  badge.textContent = state.type === 'kayak' ? '🌊 Kayak' : '⚓ Barco';
  badge.className   = `badge badge-${state.type}`;

  document.getElementById('upload-route').textContent = route;

  resetUploadScreen();
  showScreen('screen-upload');
}

// ============================================================
// STEP 3 → UPLOAD SCREEN
// ============================================================
function openCamera() {
  const input = document.getElementById('input-camera');
  input.value = '';
  input.click();
}

function openGallery() {
  const input = document.getElementById('input-gallery');
  input.value = '';
  input.click();
}

function openAddMore() {
  const input = document.getElementById('input-add-more');
  input.value = '';
  input.click();
}

// ============================================================
// FILE HANDLING
// ============================================================
function handleFiles(fileList) {
  const incoming = Array.from(fileList).filter(f => f.type.startsWith('image/'));
  if (!incoming.length) return;

  state.files = [...state.files, ...incoming];
  renderPreviews();
}

function removeFile(index) {
  state.files.splice(index, 1);
  renderPreviews();
}

function renderPreviews() {
  const selectSection  = document.getElementById('section-select');
  const previewSection = document.getElementById('section-preview');
  const grid           = document.getElementById('photo-grid');
  const countEl        = document.getElementById('photo-count');

  if (state.files.length === 0) {
    previewSection.style.display = 'none';
    selectSection.style.display  = 'flex';
    return;
  }

  selectSection.style.display  = 'none';
  previewSection.style.display = 'flex';

  const n = state.files.length;
  countEl.textContent = `${n} foto${n !== 1 ? 's' : ''} seleccionada${n !== 1 ? 's' : ''}`;

  grid.innerHTML = '';

  state.files.forEach((file, i) => {
    const wrap = document.createElement('div');
    wrap.className = 'thumb-wrap';

    const img = document.createElement('img');
    img.className = 'thumb-img';
    img.src = URL.createObjectURL(file);
    img.alt = `Foto ${i + 1}`;

    const del = document.createElement('button');
    del.className = 'thumb-remove';
    del.textContent = '✕';
    del.setAttribute('aria-label', `Eliminar foto ${i + 1}`);
    del.onclick = () => removeFile(i);

    wrap.appendChild(img);
    wrap.appendChild(del);
    grid.appendChild(wrap);
  });
}

// ============================================================
// CLOUDINARY FOLDER
// ============================================================
function buildFolder() {
  const now   = new Date();
  const year  = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day   = String(now.getDate()).padStart(2, '0');
  const date  = `${year}-${month}-${day}`;

  const slug = state.route
    .replace(/[–—]/g, '-')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, '-')
    .replace(/[^a-zA-Z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

  const base = state.type === 'kayak'
    ? `Kayak-${year}`
    : `Barco-${year}`;

  return `${base}/${date}-${slug}`;
}

// ============================================================
// UPLOAD
// ============================================================
async function uploadPhotos() {
  if (!state.files.length) return;

  const folder = buildFolder();
  const total  = state.files.length;
  let   done   = 0;

  // Show progress screen
  document.getElementById('section-preview').style.display  = 'none';
  document.getElementById('section-progress').style.display = 'flex';

  setProgress(0, total);
  setProgressLabel(`Preparando subida...`);

  const errors = [];

  for (let i = 0; i < state.files.length; i++) {
    setProgressLabel(`Subiendo foto ${i + 1} de ${total}...`);

    try {
      await uploadSingle(state.files[i], folder);
      done++;
    } catch (err) {
      errors.push(err.message || 'Error desconocido');
    }

    setProgress(i + 1, total);
  }

  // Show success
  document.getElementById('section-progress').style.display = 'none';
  document.getElementById('section-success').style.display  = 'flex';

  const msg = document.getElementById('success-msg');
  if (errors.length === 0) {
    msg.textContent = `${done} foto${done !== 1 ? 's' : ''} subida${done !== 1 ? 's' : ''} correctamente en:\n${folder}`;
  } else {
    msg.textContent = `${done} subidas correctamente, ${errors.length} con error. Carpeta: ${folder}`;
  }
}

function uploadSingle(file, folder) {
  return new Promise((resolve, reject) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', CLOUDINARY_PRESET);
    formData.append('folder', folder);

    const xhr = new XMLHttpRequest();
    xhr.open('POST', CLOUDINARY_URL);

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve(JSON.parse(xhr.responseText));
        } catch {
          resolve({});
        }
      } else {
        let msg = `HTTP ${xhr.status}`;
        try {
          const body = JSON.parse(xhr.responseText);
          msg = body.error?.message || msg;
        } catch { /* empty */ }
        reject(new Error(msg));
      }
    };

    xhr.onerror  = () => reject(new Error('Error de red'));
    xhr.ontimeout = () => reject(new Error('Tiempo de espera agotado'));
    xhr.timeout  = 60000;

    xhr.send(formData);
  });
}

// ============================================================
// PROGRESS HELPERS
// ============================================================
function setProgress(done, total) {
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  document.getElementById('progress-bar').style.width     = `${pct}%`;
  document.getElementById('progress-numbers').textContent = `${done} / ${total}`;
}

function setProgressLabel(text) {
  document.getElementById('progress-label').textContent = text;
}

// ============================================================
// POST-UPLOAD ACTIONS
// ============================================================
function uploadMore() {
  state.files = [];
  resetUploadScreen();
}

function newExcursion() {
  state.type  = null;
  state.route = null;
  state.files = [];
  showScreen('screen-type');
}

// ============================================================
// RESET UPLOAD SCREEN
// ============================================================
function resetUploadScreen() {
  ['input-camera', 'input-gallery', 'input-add-more'].forEach(id => {
    document.getElementById(id).value = '';
  });

  document.getElementById('photo-grid').innerHTML = '';
  document.getElementById('section-select').style.display   = 'flex';
  document.getElementById('section-preview').style.display  = 'none';
  document.getElementById('section-progress').style.display = 'none';
  document.getElementById('section-success').style.display  = 'none';

  setProgress(0, 0);
}

// ============================================================
// ONLINE / OFFLINE
// ============================================================
function updateOnlineStatus() {
  const bar = document.getElementById('offline-bar');
  bar.style.display = navigator.onLine ? 'none' : 'block';
}

window.addEventListener('online',  updateOnlineStatus);
window.addEventListener('offline', updateOnlineStatus);
updateOnlineStatus();

// ============================================================
// SERVICE WORKER
// ============================================================
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(err => {
      console.warn('Service worker no registrado:', err);
    });
  });
}
