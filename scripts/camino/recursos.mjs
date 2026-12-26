import { startPanorama } from './panorama.mjs';

const marker = 'camino-horizon-resources-v1';
const panel = document.querySelector('#camino-resources');
const routePanel = document.querySelector('details.camino-panel');
const picker = panel.querySelector('#camino-resource-file');
const play = panel.querySelector('#camino-play');
const help = panel.querySelector('#camino-resource-help');
const message = panel.querySelector('[role="status"]');
const closePanorama = startPanorama(document.querySelector('#camino-panorama'));

routePanel.hidden = true;
panel.hidden = false;

export function showPanoramaOnly() {
  document.querySelector('#status').textContent = '';
  play.textContent = 'Requiere WebGPU';
}

help.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && help.open) {
    help.open = false;
    help.querySelector('summary').focus();
  }
});

export function pickResources(status) {
  status.textContent = '';
  play.disabled = false;
  picker.disabled = false;
  play.addEventListener('click', () => picker.click());

  return new Promise((resolve) => {
    picker.addEventListener('change', async () => {
      const resourceFile = picker.files[0];
      if (!resourceFile || play.disabled) return;
      help.open = false;
      play.disabled = true;
      picker.disabled = true;
      play.textContent = 'Cargando…';
      message.hidden = true;
      try {
        const stream = resourceFile.stream().pipeThrough(new DecompressionStream('gzip'));
        const tar = new Uint8Array(await new Response(stream).arrayBuffer());
        const name = new TextDecoder().decode(tar.subarray(0, 100)).split('\0')[0];
        if (name !== marker) throw new Error('Archivo de recursos de Camino no reconocido.');
        closePanorama();
        panel.hidden = true;
        routePanel.hidden = false;
        resolve(tar);
      } catch {
        message.textContent = 'Elige un archivo .tar.gz creado con el preparador de Camino.';
        message.hidden = false;
        play.textContent = 'Cargar recursos';
        play.disabled = false;
        picker.disabled = false;
        picker.value = '';
      }
    });
  });
}
