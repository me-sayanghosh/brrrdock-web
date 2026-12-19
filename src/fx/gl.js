// A fragment shader on a canvas: compile it once, then draw it while it can be seen.

const VERTEX = 'attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }';

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.warn(gl.getShaderInfoLog(shader));
    return null;
  }
  return shader;
}

/**
 * @param {HTMLCanvasElement} canvas
 * @param {string} fragment GLSL with `u_res` (pixels), `u_time` (seconds) and any uniforms of its own
 * @param {object} options
 * @param {(set: (name: string, ...values: number[]) => void, dt: number) => void} [options.frame]
 * @param {number} [options.scale] pixels drawn per CSS pixel; soft pictures don't need many
 * @param {() => boolean} [options.moving] false holds one still picture
 * @returns {{redraw: () => void} | null} null without WebGL, leaving the canvas's CSS background
 */
export function createShader(canvas, fragment, { frame, scale = 1, moving = () => true, fps = 30 } = {}) {
  const gl = canvas.getContext('webgl', { antialias: false, premultipliedAlpha: true, powerPreference: 'low-power' });
  if (!gl) return null;
  let program = null;
  const uniforms = new Map();

  const build = () => {
    const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
    const pixel = compile(gl, gl.FRAGMENT_SHADER, fragment);
    if (!vertex || !pixel) return false;
    program = gl.createProgram();
    gl.attachShader(program, vertex);
    gl.attachShader(program, pixel);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    // One triangle that covers the whole canvas.
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, 'p');
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    uniforms.clear();
    return true;
  };
  if (!build()) return null;

  const set = (name, ...values) => {
    if (!uniforms.has(name)) uniforms.set(name, gl.getUniformLocation(program, name));
    const at = uniforms.get(name);
    if (!at) return;
    if (values[0] instanceof Float32Array) gl.uniform4fv(at, values[0]);
    else gl[`uniform${values.length}f`](at, ...values);
  };

  let time = 7;
  let last = 0;
  let handle = 0;
  let visible = false;

  const draw = (dt) => {
    const ratio = Math.min(2, window.devicePixelRatio || 1) * scale;
    const width = Math.max(1, Math.round(canvas.clientWidth * ratio));
    const height = Math.max(1, Math.round(canvas.clientHeight * ratio));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl.viewport(0, 0, width, height);
    time += dt;
    set('u_res', width, height);
    set('u_time', time);
    frame?.(set, dt);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const tick = (now) => {
    handle = requestAnimationFrame(tick);
    if (now - last < 1000 / fps - 2) return;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    draw(moving() ? dt : 0);
  };

  const run = () => {
    const wanted = visible && !document.hidden;
    if (wanted && !handle) {
      last = performance.now();
      handle = requestAnimationFrame(tick);
    } else if (!wanted && handle) {
      cancelAnimationFrame(handle);
      handle = 0;
    }
  };

  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    visible = false;
    run();
  });
  canvas.addEventListener('webglcontextrestored', () => {
    visible = build();
    run();
  });
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    run();
  }).observe(canvas);
  document.addEventListener('visibilitychange', run);
  draw(0);
  return { redraw: () => draw(0) };
}
