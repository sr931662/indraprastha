/**
 * Packs Blender's raw export for the web. No dependencies.
 *
 *   node scripts/maquette/pack.mjs
 *
 * Reads  public/maquette/house.raw.glb   (float32, unwelded, ~3.4 MB)
 * Writes public/maquette/house.glbz      (int16/int8, welded, gzipped)
 *
 * The result is an ordinary GLB using KHR_mesh_quantization, which three.js
 * reads natively — so no Draco or meshopt decoder has to ship with the page.
 * It is gzipped here rather than by the host because most static hosts do not
 * compress model/gltf-binary, and the browser can inflate it itself.
 */
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const DIR = fileURLToPath(new URL("../../public/maquette/", import.meta.url));
const RANGE = 20; // metres; the board fits inside ±20 on every axis
const TEXTURED = new Set(["plaster", "concrete", "stone", "brick", "timber", "walnut", "road"]);

for (const name of ["house", "district"]) if (existsSync(join(DIR, `${name}.raw.glb`))) pack(name);

function pack(name) {
  const raw = readFileSync(join(DIR, `${name}.raw.glb`));
  const jsonLength = raw.readUInt32LE(12);
  const gltf = JSON.parse(raw.subarray(20, 20 + jsonLength).toString());
  const bin = raw.subarray(20 + jsonLength + 8);

  const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3 };
  const READ = {
    5121: [Uint8Array, 1],
    5123: [Uint16Array, 2],
    5125: [Uint32Array, 4],
    5126: [Float32Array, 4],
  };

  function read(index) {
    const a = gltf.accessors[index];
    const view = gltf.bufferViews[a.bufferView];
    const [Type, bytes] = READ[a.componentType];
    const start = bin.byteOffset + (view.byteOffset ?? 0) + (a.byteOffset ?? 0);
    const length = a.count * SIZE[a.type];
    return new Type(bin.buffer.slice(start, start + length * bytes));
  }

  const out = {
    asset: { version: "2.0", generator: "indraprastha maquette pack" },
    extensionsUsed: ["KHR_mesh_quantization"],
    extensionsRequired: ["KHR_mesh_quantization"],
    scene: 0,
    scenes: [{ nodes: [] }],
    nodes: [],
    meshes: [],
    accessors: [],
    bufferViews: [],
    buffers: [{ byteLength: 0 }],
  };
  const chunks = [];
  let offset = 0;

  function push(typed, target, stride) {
    const buffer = Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength);
    const pad = (4 - (buffer.length % 4)) % 4;
    out.bufferViews.push({
      buffer: 0,
      byteOffset: offset,
      byteLength: buffer.length,
      target,
      ...(stride ? { byteStride: stride } : {}),
    });
    chunks.push(buffer, Buffer.alloc(pad));
    offset += buffer.length + pad;
    return out.bufferViews.length - 1;
  }

  let vertsIn = 0;
  let vertsOut = 0;

  for (const node of gltf.nodes) {
    if (node.mesh === undefined) continue;
    const prim = gltf.meshes[node.mesh].primitives[0];
    const material = node.name.split("__")[1];
    const P = read(prim.attributes.POSITION);
    const N = read(prim.attributes.NORMAL);
    const T0 = TEXTURED.has(material) ? read(prim.attributes.TEXCOORD_0) : null;
    const T1raw = read(prim.attributes.TEXCOORD_1);
    // Meshes that were never unwrapped carry the white-texel UV everywhere.
    const T1 = T1raw.some((v, i) => (i % 2 ? Math.abs(v - 0.001) : Math.abs(v - 0.999)) > 0.002)
      ? T1raw
      : null;
    const I = read(prim.indices);
    const count = P.length / 3;
    vertsIn += count;

    // Texture coordinates tile, so they go well past 1. Store them in a fixed
    // range and let the node's material scale them back up in the browser.
    const seen = new Map();
    const pos = [],
      nor = [],
      uv0 = [],
      uv1 = [];
    const remap = new Uint32Array(count);
    const q = (v, s) => Math.max(-s, Math.min(s, Math.round(v * s)));
    for (let i = 0; i < count; i++) {
      const p = [0, 1, 2].map((k) => q(P[i * 3 + k] / RANGE, 32767));
      const n = [0, 1, 2].map((k) => q(N[i * 3 + k], 127));
      const a = T0 ? [q(T0[i * 2] / 16, 32767), q(T0[i * 2 + 1] / 16, 32767)] : [];
      const b = T1 ? [Math.round(T1[i * 2] * 65535), Math.round(T1[i * 2 + 1] * 65535)] : [];
      const key = `${p}|${n}|${a}|${b}`;
      let at = seen.get(key);
      if (at === undefined) {
        at = pos.length / 4;
        seen.set(key, at);
        pos.push(...p, 0);
        nor.push(...n, 0);
        uv0.push(...a);
        uv1.push(...b);
      }
      remap[i] = at;
    }
    const n = pos.length / 4;
    vertsOut += n;

    const attributes = {};
    const accessor = (view, componentType, type, extra = {}) =>
      out.accessors.push({ bufferView: view, componentType, count: n, type, ...extra }) - 1;

    const min = [0, 1, 2].map((k) => Math.min(...chunkMin(pos, k)));
    const max = [0, 1, 2].map((k) => Math.max(...chunkMax(pos, k)));
    attributes.POSITION = accessor(push(new Int16Array(pos), 34962, 8), 5122, "VEC3", {
      normalized: true,
      min,
      max,
    });
    attributes.NORMAL = accessor(push(new Int8Array(nor), 34962, 4), 5120, "VEC3", {
      normalized: true,
    });
    if (T0)
      attributes.TEXCOORD_0 = accessor(push(new Int16Array(uv0), 34962, 4), 5122, "VEC2", {
        normalized: true,
      });
    if (T1)
      attributes.TEXCOORD_1 = accessor(push(new Uint16Array(uv1), 34962, 4), 5123, "VEC2", {
        normalized: true,
      });

    const index = n < 65536 ? new Uint16Array(I.length) : new Uint32Array(I.length);
    for (let i = 0; i < I.length; i++) index[i] = remap[I[i]];
    const indices =
      out.accessors.push({
        bufferView: push(index, 34963),
        componentType: n < 65536 ? 5123 : 5125,
        count: index.length,
        type: "SCALAR",
      }) - 1;

    out.meshes.push({ name: node.name, primitives: [{ attributes, indices }] });
    out.nodes.push({ name: node.name, mesh: out.meshes.length - 1, scale: [RANGE, RANGE, RANGE] });
    out.scenes[0].nodes.push(out.nodes.length - 1);
  }

  function* column(a, k) {
    for (let i = k; i < a.length; i += 4) yield a[i];
  }
  function chunkMin(a, k) {
    let m = Infinity;
    for (const v of column(a, k)) if (v < m) m = v;
    return [m];
  }
  function chunkMax(a, k) {
    let m = -Infinity;
    for (const v of column(a, k)) if (v > m) m = v;
    return [m];
  }

  out.buffers[0].byteLength = offset;
  let json = Buffer.from(JSON.stringify(out));
  json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 0x20)]);
  const head = Buffer.alloc(20);
  head.writeUInt32LE(0x46546c67, 0);
  head.writeUInt32LE(2, 4);
  head.writeUInt32LE(28 + json.length + offset, 8);
  head.writeUInt32LE(json.length, 12);
  head.writeUInt32LE(0x4e4f534a, 16);
  const binHead = Buffer.alloc(8);
  binHead.writeUInt32LE(offset, 0);
  binHead.writeUInt32LE(0x004e4942, 4);
  const glb = Buffer.concat([head, json, binHead, ...chunks]);

  const zipped = gzipSync(glb, { level: 9 });
  writeFileSync(join(DIR, `${name}.glbz`), zipped);
  const lines = gzipSync(readFileSync(join(DIR, `${name}.lines.bin`)), { level: 9 });
  writeFileSync(join(DIR, `${name}.lines.binz`), lines);
  rmSync(join(DIR, `${name}.raw.glb`));
  rmSync(join(DIR, `${name}.lines.bin`));

  const kb = (n) => `${(n / 1024).toFixed(0)} KB`;
  console.log(name);
  console.log(`vertices ${vertsIn} -> ${vertsOut}`);
  console.log(`model ${kb(raw.length)} -> ${kb(glb.length)} -> ${kb(zipped.length)} gzipped`);
  console.log(`lines -> ${kb(lines.length)} gzipped`);
}
