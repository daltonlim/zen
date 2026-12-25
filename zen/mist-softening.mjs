const MAX_SIZE = 448;
const SCALE = 0.36;
// At this scale and size cap the CSS blur needs at most 18 texels of support.
const TAP_PAIRS = 9;

const BLUR_VERTEX = `
attribute vec2 aPos;
uniform vec4 uRegion;
varying mediump vec2 vUv;
void main() {
  vUv = (aPos * 0.5 + 0.5) * uRegion.xy + uRegion.zw;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const BLUR_FRAGMENT = `
precision mediump float;
varying mediump vec2 vUv;
uniform sampler2D uSource;
uniform vec2 uAxis;
uniform float uCenterWeight;
uniform vec2 uTaps[${TAP_PAIRS}];
uniform float uSaturation;
void main() {
  vec4 sum = texture2D(uSource, vUv) * uCenterWeight;
  for (int i = 0; i < ${TAP_PAIRS}; i++) {
    vec2 delta = uAxis * uTaps[i].x;
    sum += (texture2D(uSource, vUv - delta) + texture2D(uSource, vUv + delta)) * uTaps[i].y;
  }
  float luma = dot(sum.rgb, vec3(0.213, 0.715, 0.072));
  gl_FragColor = vec4(mix(vec3(luma), sum.rgb, uSaturation), sum.a);
}`;

export function linkMistProgram(gl, vertexSource, fragmentSource) {
  const compile = (type, source) => {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return shader;
  };
  const vertex = compile(gl.VERTEX_SHADER, vertexSource);
  const fragment = compile(gl.FRAGMENT_SHADER, fragmentSource);
  const program = vertex && fragment ? gl.createProgram() : null;
  if (program) {
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.bindAttribLocation(program, 0, 'aPos');
    gl.linkProgram(program);
  }
  if (vertex) gl.deleteShader(vertex);
  if (fragment) gl.deleteShader(fragment);
  if (!program || gl.getProgramParameter(program, gl.LINK_STATUS)) return program;
  gl.deleteProgram(program);
  return null;
}

export function mistBufferSize(cssWidth, cssHeight) {
  const scale = Math.min(SCALE, MAX_SIZE / Math.max(cssWidth, cssHeight));
  return [Math.max(1, Math.round(cssWidth * scale)), Math.max(1, Math.round(cssHeight * scale))];
}

export function gaussianKernel(sigma) {
  const radius = Math.min(TAP_PAIRS * 2, Math.ceil(sigma * 3));
  const weight = (i) => i <= radius ? Math.exp(-0.5 * (i / sigma) ** 2) : 0;
  const taps = new Float32Array(TAP_PAIRS * 2);
  let total = 1;
  for (let i = 1; i <= radius; i += 2) {
    const a = weight(i);
    const b = weight(i + 1);
    const pair = a + b;
    if (!pair) break;
    // Let bilinear filtering combine neighbouring Gaussian taps in one read.
    taps[i - 1] = i + b / pair;
    taps[i] = pair;
    total += pair * 2;
  }
  for (let i = 1; i < taps.length; i += 2) taps[i] /= total;
  return { radius, taps, center: 1 / total };
}

export function createMistSoftener(gl) {
  const program = linkMistProgram(gl, BLUR_VERTEX, BLUR_FRAGMENT);
  if (!program) return null;
  const targets = Array.from({ length: 2 }, () => ({
    texture: gl.createTexture(),
    framebuffer: gl.createFramebuffer()
  }));
  const dispose = () => {
    for (const { texture, framebuffer } of targets) {
      gl.deleteTexture(texture);
      gl.deleteFramebuffer(framebuffer);
    }
    gl.deleteProgram(program);
  };
  if (targets.some(({ texture, framebuffer }) => !texture || !framebuffer)) {
    dispose();
    return null;
  }

  const region = gl.getUniformLocation(program, 'uRegion');
  const axis = gl.getUniformLocation(program, 'uAxis');
  const saturation = gl.getUniformLocation(program, 'uSaturation');
  const centerWeight = gl.getUniformLocation(program, 'uCenterWeight');
  const taps = gl.getUniformLocation(program, 'uTaps[0]');
  const [scene, horizontal] = targets;
  let width, height, paddedWidth, paddedHeight, padX, padY, kernelX, kernelY;

  const allocate = ({ texture, framebuffer }, w, h) => {
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    return gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  };
  const pass = (source, kernel, dx, dy, sx, sy, ox, oy, sat) => {
    gl.bindTexture(gl.TEXTURE_2D, source);
    gl.uniform4f(region, sx, sy, ox, oy);
    gl.uniform2f(axis, dx, dy);
    gl.uniform1f(centerWeight, kernel.center);
    gl.uniform2fv(taps, kernel.taps);
    gl.uniform1f(saturation, sat);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  return {
    resize(w, h, sigmaX, sigmaY) {
      kernelX = gaussianKernel(sigmaX);
      kernelY = gaussianKernel(sigmaY);
      const x = kernelX.radius;
      const y = kernelY.radius;
      if (width === w && height === h && padX === x && padY === y) return true;
      width = w;
      height = h;
      padX = x;
      padY = y;
      paddedWidth = w + padX * 2;
      paddedHeight = h + padY * 2;
      const ready = allocate(scene, paddedWidth, paddedHeight) && allocate(horizontal, w, paddedHeight);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return ready;
    },
    beginScene() {
      gl.bindFramebuffer(gl.FRAMEBUFFER, scene.framebuffer);
      // The untouched transparent border reproduces CSS blur's edge fade.
      gl.viewport(padX, padY, width, height);
    },
    finishScene() {
      gl.useProgram(program);
      gl.bindFramebuffer(gl.FRAMEBUFFER, horizontal.framebuffer);
      gl.viewport(0, 0, width, paddedHeight);
      pass(scene.texture, kernelX, 1 / paddedWidth, 0, width / paddedWidth, 1, padX / paddedWidth, 0, 1);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, width, height);
      pass(horizontal.texture, kernelY, 0, 1 / paddedHeight, 1, height / paddedHeight, 0, padY / paddedHeight, 1.04);
    },
    dispose
  };
}
