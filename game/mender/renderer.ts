import { vertices, type Matrix, type Mesh } from './geometry';
export interface Instance {
  mesh: Mesh;
  model: Matrix;
  color: number;
  glow?: number;
}
const kinds: Mesh[] = ['block', 'round', 'spire', 'rock', 'ring'];
const vertex = `#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in mat4 model;
layout(location=6) in vec4 paint;
uniform mat4 camera;
out vec3 lightColor;
out float depth;
out vec3 surface;
out float grain;
void main(){
  vec4 world=model*vec4(position,1.);
  gl_Position=camera*world;
  vec3 n=normalize(transpose(inverse(mat3(model)))*normal);
  float sun=max(dot(n,normalize(vec3(-.55,.85,.38))),0.);
  vec3 light=mix(vec3(.44,.50,.62),vec3(.72,.76,.79),n.y*.5+.5)+sun*vec3(.50,.40,.24);
  lightColor=paint.rgb*mix(light,vec3(1.18,1.12,1.02),paint.a);
  depth=gl_Position.w;
  surface=world.xyz;
  grain=(1.-paint.a)*smoothstep(.12,.65,length(model[0].xyz));
}`;
const fragment = `#version 300 es
precision mediump float;
in vec3 lightColor;
in float depth;
in vec3 surface;
in float grain;
out vec4 pixel;
void main(){
  float mottling=sin(dot(surface,vec3(2.1,3.7,.8))+1.9*sin(surface.z*2.6));
  float fleck=sin(dot(surface,vec3(15.1,11.3,9.7))+1.4*mottling);
  vec3 color=lightColor*(1.+grain*(.060*mottling+.025*fleck));
  float fog=max(smoothstep(14.,86.,depth)*.86, smoothstep(2.,17.,-surface.y)*.60);
  pixel=vec4(mix(color,vec3(.78,.82,.89),fog),1.);
}`;

export function createRenderer(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    antialias: true,
    premultipliedAlpha: false,
  });
  if (!gl)
    throw Error('WebGL 2 is unavailable. Enable hardware acceleration or try another browser.');
  const program = gl.createProgram()!;
  const resources: (() => void)[] = [() => gl.deleteProgram(program)];
  function dispose() {
    while (resources.length) resources.pop()?.();
  }
  try {
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl.createShader(type)!;
      resources.push(() => gl.deleteShader(shader));
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
        throw Error(gl.getShaderInfoLog(shader) ?? 'Shader compile failed');
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
      throw Error('Could not link the lighting shaders.');
    const camera = gl.getUniformLocation(program, 'camera');
    const geometry = new Map(
      kinds.map((kind) => {
        const data = vertices(kind),
          buf = gl.createBuffer()!;
        resources.push(() => gl.deleteBuffer(buf));
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
        return [kind, { buf, count: data.length / 6 }] as const;
      }),
    );
    function batch(dynamic: boolean) {
      return kinds.map((mesh) => {
        const vao = gl!.createVertexArray()!,
          buffer = gl!.createBuffer()!,
          geo = geometry.get(mesh)!;
        resources.push(() => {
          gl!.deleteVertexArray(vao);
          gl!.deleteBuffer(buffer);
        });
        gl!.bindVertexArray(vao);
        gl!.bindBuffer(gl!.ARRAY_BUFFER, geo.buf);
        for (let i = 0; i < 2; i++) {
          gl!.enableVertexAttribArray(i);
          gl!.vertexAttribPointer(i, 3, gl!.FLOAT, false, 24, i * 12);
        }
        gl!.bindBuffer(gl!.ARRAY_BUFFER, buffer);
        for (let i = 0; i < 5; i++) {
          gl!.enableVertexAttribArray(i + 2);
          gl!.vertexAttribPointer(i + 2, 4, gl!.FLOAT, false, 80, i * 16);
          gl!.vertexAttribDivisor(i + 2, 1);
        }
        let count = 0,
          staging = new Float32Array(0);
        return {
          upload(all: Instance[]) {
            const items = all.filter((item) => item.mesh === mesh);
            count = items.length;
            if (!count) return;
            if (staging.length < count * 20) staging = new Float32Array(count * 20);
            items.forEach(({ model, color, glow }, i) => {
              staging.set(model, i * 20);
              staging.set(
                [
                  ((color >> 16) & 255) / 255,
                  ((color >> 8) & 255) / 255,
                  (color & 255) / 255,
                  glow ?? 0,
                ],
                i * 20 + 16,
              );
            });
            gl!.bindBuffer(gl!.ARRAY_BUFFER, buffer);
            gl!.bufferData(gl!.ARRAY_BUFFER, staging, dynamic ? gl!.DYNAMIC_DRAW : gl!.STATIC_DRAW);
          },
          draw() {
            if (count) {
              gl!.bindVertexArray(vao);
              gl!.drawArraysInstanced(gl!.TRIANGLES, 0, geo.count, count);
            }
          },
        };
      });
    }
    const fixed = batch(false),
      moving = batch(true);
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0, 0, 0, 0);
    return {
      staticScene: (objects: Instance[]) => fixed.forEach((b) => b.upload(objects)),
      draw(view: Matrix, objects: Instance[]) {
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.useProgram(program);
        gl.uniformMatrix4fv(camera, false, view);
        fixed.forEach((b) => b.draw());
        moving.forEach((b) => {
          b.upload(objects);
          b.draw();
        });
      },
      dispose,
    };
  } catch (error) {
    dispose();
    throw error;
  }
}
