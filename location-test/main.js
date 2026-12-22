// @ts-check
'use strict';

/** Messages for each GeolocationPositionError code. */
const ERROR_MESSAGES = {
  1: 'FALLO: permiso denegado',
  2: 'FALLO: posición no disponible',
  3: 'FALLO: se agotó el tiempo',
};

/** Labels for each PermissionState value. */
const PERMISSION_LABELS = {
  granted: 'Concedido',
  denied: 'Denegado',
  prompt: 'Se preguntará',
};

/**
 * Write text into the element with the given id.
 * @param {string} id
 * @param {string} text
 * @returns {void}
 */
function show(id, text) {
  const element = document.getElementById(id);
  if (element) element.textContent = text;
}

/**
 * Tell whether the page runs as an installed Home Screen web app.
 * @returns {boolean}
 */
function isInstalled() {
  return matchMedia('(display-mode: standalone)').matches;
}

/**
 * Display the geolocation permission state reported by the browser.
 * @returns {Promise<void>}
 */
async function showPermission() {
  try {
    const status = await navigator.permissions.query({ name: 'geolocation' });
    show('permission', PERMISSION_LABELS[status.state]);
  } catch {
    show('permission', 'No se puede saber');
  }
}

/**
 * Request the current position once and display the outcome.
 * @returns {void}
 */
function locate() {
  const button = /** @type {HTMLButtonElement} */ (document.getElementById('locate'));
  if (!('geolocation' in navigator)) {
    show('result', 'FALLO: este navegador no ofrece ubicación');
    return;
  }

  const start = performance.now();
  button.disabled = true;
  show('result', 'Buscando...');

  /** @returns {void} */
  const finish = () => {
    button.disabled = false;
    show('elapsed', `${((performance.now() - start) / 1000).toFixed(1)} s`);
    void showPermission();
  };

  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      show('result', 'FUNCIONA');
      show('coords', `${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}`);
      show('accuracy', `${Math.round(coords.accuracy)} m`);
      finish();
    },
    (error) => {
      show('result', `${ERROR_MESSAGES[error.code]}\n${error.message}`);
      show('coords', 'Ninguna');
      show('accuracy', 'Ninguna');
      finish();
    },
    { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 },
  );
}

show('mode', isInstalled() ? 'App instalada' : 'Página de Safari');
void showPermission();
document.getElementById('locate')?.addEventListener('click', locate);
