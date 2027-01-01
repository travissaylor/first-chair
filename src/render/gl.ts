/** The little of WebGL 2 the game needs, with everything rebuilt when a phone takes the drawing context away. */
export type GL = WebGL2RenderingContext;
export interface Prog {
  p: WebGLProgram;
  u: Record<string, WebGLUniformLocation | null>;
}
export function program(gl: GL, vs: string, fs: string, attribs: string[] = []): Prog {
  const p = gl.createProgram()!;
  for (const [type, src] of [
    [gl.VERTEX_SHADER, vs],
    [gl.FRAGMENT_SHADER, fs],
  ] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(
      s,
      `#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D;\n${src}`,
    );
    gl.compileShader(s);
    gl.attachShader(p, s);
    if (import.meta.env?.DEV && !gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost())
      throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
  }
  attribs.forEach((a, i) => gl.bindAttribLocation(p, i, a));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost())
    throw new Error(gl.getProgramInfoLog(p) ?? 'link');
  const u: Prog['u'] = {},
    n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) as number;
  for (let i = 0; i < n; i++) {
    const name = gl.getActiveUniform(p, i)!.name.replace('[0]', '');
    u[name] = gl.getUniformLocation(p, name);
  }
  return { p, u };
}
export interface TexOpts {
  mip?: boolean;
  repeat?: boolean;
  near?: boolean;
}
export function texture(
  gl: GL,
  w: number,
  h: number,
  data: ArrayBufferView | TexImageSource | null,
  o: TexOpts & { fmt?: 'rgba8' | 'r8' | 'r16f'; premul?: boolean } = {},
): WebGLTexture {
  const t = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, t);
  const [inner, fmt, type] =
    o.fmt === 'r8'
      ? [gl.R8, gl.RED, gl.UNSIGNED_BYTE]
      : o.fmt === 'r16f'
        ? [gl.R16F, gl.RED, gl.FLOAT]
        : [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE];
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!o.premul);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  if (data && !ArrayBuffer.isView(data)) gl.texImage2D(gl.TEXTURE_2D, 0, inner, fmt, type, data);
  else gl.texImage2D(gl.TEXTURE_2D, 0, inner, w, h, 0, fmt, type, data as ArrayBufferView | null);
  const wrap = o.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE,
    mag = o.near ? gl.NEAREST : gl.LINEAR;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, mag);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, o.mip ? gl.LINEAR_MIPMAP_LINEAR : mag);
  if (o.mip) gl.generateMipmap(gl.TEXTURE_2D);
  return t;
}
export interface Target {
  t: WebGLTexture;
  f: WebGLFramebuffer;
  w: number;
  h: number;
}
export function target(gl: GL, w: number, h: number): Target {
  const t = texture(gl, w, h, null),
    f = gl.createFramebuffer()!;
  gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { t, f, w, h };
}
export function bind(gl: GL, unit: number, t: WebGLTexture): void {
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, t);
}
export function buffer(
  gl: GL,
  data: ArrayBufferView | number,
  kind: number = gl.ARRAY_BUFFER,
  use: number = gl.STATIC_DRAW,
): WebGLBuffer {
  const b = gl.createBuffer()!;
  gl.bindBuffer(kind, b);
  if (typeof data === 'number') gl.bufferData(kind, data, use);
  else gl.bufferData(kind, data, use);
  return b;
}
