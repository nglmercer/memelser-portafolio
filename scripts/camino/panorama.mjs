const vertex = `
attribute vec2 point;
varying vec2 screen;
void main() { screen = point; gl_Position = vec4(point, 0.0, 1.0); }
`;

const fragment = `
precision highp float;
varying vec2 screen;
uniform sampler2D image;
uniform vec2 view;
uniform float aspect;
const float pi = 3.141592653589793;
void main() {
  float yaw = view.x;
  float pitch = view.y;
  vec3 forward = vec3(-sin(yaw) * cos(pitch), sin(pitch), cos(yaw) * cos(pitch));
  vec3 right = vec3(-cos(yaw), 0.0, -sin(yaw));
  vec3 up = cross(right, forward);
  vec3 direction = normalize(forward + 0.70 * (screen.x * aspect * right + screen.y * up));
  float longitude = atan(-direction.x, direction.z);
  float latitude = asin(clamp(direction.y, -1.0, 1.0));
  gl_FragColor = texture2D(image, vec2(0.5 + longitude / (2.0 * pi), 0.5 - latitude / pi));
}
`;

export function startPanorama(element) {
  const canvas = element.querySelector('canvas');
  const image = element.querySelector('img');
  const gl = canvas.getContext('webgl');
  if (!gl) return () => element.remove();

  const program = gl.createProgram();
  for (const [type, code] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return () => element.remove();
  gl.useProgram(program);

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const point = gl.getAttribLocation(program, 'point');
  gl.enableVertexAttribArray(point);
  gl.vertexAttribPointer(point, 2, gl.FLOAT, false, 0, 0);

  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const view = gl.getUniformLocation(program, 'view');
  const aspect = gl.getUniformLocation(program, 'aspect');
  let yaw = -0.8;
  let pitch = -0.55;
  let pointer = null;
  const eventScope = new AbortController();
  const listeners = { signal: eventScope.signal };

  function render() {
    if (canvas.hidden) return;
    const resolution = Math.min(window.devicePixelRatio, 2);
    const width = Math.max(1, Math.round(canvas.clientWidth * resolution));
    const height = Math.max(1, Math.round(canvas.clientHeight * resolution));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl.viewport(0, 0, width, height);
    gl.uniform2f(view, yaw, pitch);
    gl.uniform1f(aspect, width / height);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  function turn(dx, dy) {
    yaw = (yaw + dx) % (2 * Math.PI);
    pitch = Math.max(-1.55, Math.min(1.55, pitch + dy));
    render();
  }

  function show() {
    if (!image.naturalWidth) return;
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
    canvas.hidden = false;
    render();
  }

  image.addEventListener('load', show, listeners);
  if (image.complete) show();
  window.addEventListener('resize', render, listeners);
  canvas.addEventListener('pointerdown', (event) => {
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(event.pointerId);
  }, listeners);
  canvas.addEventListener('pointermove', (event) => {
    if (pointer?.id !== event.pointerId) return;
    turn((pointer.x - event.clientX) * 0.006, (event.clientY - pointer.y) * 0.006);
    Object.assign(pointer, { x: event.clientX, y: event.clientY });
  }, listeners);
  canvas.addEventListener('lostpointercapture', () => { pointer = null; }, listeners);
  canvas.addEventListener('keydown', (event) => {
    const movement = { ArrowLeft: [-0.1, 0], ArrowRight: [0.1, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] }[event.key];
    if (!movement) return;
    event.preventDefault();
    turn(...movement);
  }, listeners);

  return () => {
    eventScope.abort();
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    element.remove();
  };
}
