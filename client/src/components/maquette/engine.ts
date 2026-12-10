import {
  AgXToneMapping,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  LineSegments,
  type Material,
  Mesh,
  type MeshStandardMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  PointLight,
  RepeatWrapping,
  Scene as ThreeScene,
  ShaderMaterial,
  ShadowMaterial,
  SphereGeometry,
  SRGBColorSpace,
  type Texture,
  TextureLoader,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { readBinary } from "./assets";
import {
  type GlobalUniforms,
  type LayerUniforms,
  LINE_FRAGMENT,
  LINE_VERTEX,
  shadowMaterial,
  surfaceMaterial,
  UV_RANGE,
} from "./materials";
import {
  asDrawing,
  FOV,
  framing,
  type LayerState,
  MODEL_LAYERS,
  type ModelId,
  type Scene,
  STACKED,
} from "./shots";

/** Must match --stage-ground / the dark tone in stage.css. */
const PAPER = { day: "#eae6de", dusk: "#0b1628" } as const;
const LINE = { day: "#0e1f38", dusk: "#c9d3e2" } as const;
const GOLD = "#a57d33";

interface ModelSpec {
  /** Layer whose presence the baked occlusion assumes; null = always on. */
  shade: string | null;
  /** Point lights for dusk: x, y, z, reach. */
  lamps: readonly (readonly [number, number, number, number])[];
  grid: boolean;
}

const MODELS: Record<ModelId, ModelSpec> = {
  house: {
    shade: "envelope",
    lamps: [
      [-1.6, 4.4, 2.6, 12],
      [1.2, 5.8, -2.6, 11],
      [8.0, 2.3, 1.0, 9],
    ],
    grid: true,
  },
  district: { shade: null, lamps: [], grid: false },
};

interface Options {
  /** Which model to load, and the view to open on. */
  scene: Scene;
  canvas: HTMLCanvasElement;
  /** Positioned over the annotated point. */
  note: HTMLElement;
  /** Jump between states instead of moving. */
  still: boolean;
  onLost: () => void;
}

/** Everything that moves, as one flat record, so easing it is one loop. */
type Values = Record<string, number>;

function flatten(scene: Scene, zoom: number, shiftX: number, shiftY: number): Values {
  const v: Values = {
    az: scene.shot.az,
    el: scene.shot.el,
    dist: scene.shot.dist * zoom,
    tx: scene.shot.target[0],
    ty: scene.shot.target[1],
    tz: scene.shot.target[2],
    shiftX,
    shiftY,
    cut: scene.cut,
    night: scene.night,
    grid: scene.grid,
  };
  for (const layer of MODEL_LAYERS[scene.model]) {
    const s = scene.layers[layer] as LayerState;
    v[`${layer}.build`] = s.build;
    v[`${layer}.draw`] = s.draw;
    v[`${layer}.ghost`] = s.ghost;
    v[`${layer}.ink`] = s.ink;
    v[`${layer}.lift`] = s.lift;
  }
  return v;
}

/** Page colours are display values; the shader writes them after tone mapping. */
const display = (hex: string) => new Color(hex).convertLinearToSRGB();

/**
 * The live model.
 *
 * Vanilla three.js behind a small imperative surface — `show`, `point`, `turn`,
 * `dispose`. It renders only while something is moving: once the house has
 * settled the loop stops, so a visitor reading the page costs the GPU nothing.
 */
export class Maquette {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new ThreeScene();
  private readonly camera = new PerspectiveCamera(FOV, 1, 4, 260);
  private readonly sun = new DirectionalLight("#ffe9cc", 4.3);
  private readonly sky = new HemisphereLight("#4a6da8", "#0a1424", 0);
  private readonly lamps: PointLight[] = [];
  private readonly groups = new Map<string, Group>();
  private readonly uniforms = new Map<string, LayerUniforms>();
  private readonly occluded: MeshStandardMaterial[] = [];
  private readonly globals: GlobalUniforms = {
    uPaper: { value: new Color() },
    uGold: { value: display(GOLD) },
    uCut: { value: 0 },
  };
  private readonly line = { value: new Color() };
  private readonly tones = {
    paper: [display(PAPER.day), display(PAPER.dusk)] as const,
    line: [display(LINE.day), display(LINE.dusk)] as const,
  };
  private readonly grid: ShaderMaterial | null;
  private readonly ground: ShadowMaterial;
  private lampMaterial: MeshStandardMaterial | null = null;

  private readonly spec: ModelSpec;
  private readonly layers: readonly string[];
  private target: Scene;
  private readonly now: Values;
  private goal: Values;
  private size = { width: 0, height: 0 };
  private readonly pointer = { x: 0, y: 0, ex: 0, ey: 0 };
  private sectionAt = 0;
  private turnGoal = 0;
  private turnNow = 0;
  private frame = 0;
  private last = 0;
  private visible = true;
  private disposed = false;
  private ratio: number;
  private slow = 0;
  private noteWidth = 0;
  private readonly anchor = new Vector3();

  private readonly options: Options;

  private constructor(options: Options) {
    this.options = options;
    this.spec = MODELS[options.scene.model];
    this.layers = MODEL_LAYERS[options.scene.model];
    // Opens on the drawing, so the first thing anyone sees is it being built.
    this.target = asDrawing(options.scene);
    this.now = flatten(this.target, 1, 0, 0);
    this.goal = { ...this.now };
    const small = window.innerWidth < STACKED;
    const renderer = new WebGLRenderer({
      canvas: options.canvas,
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
    this.renderer = renderer;
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = AgXToneMapping;
    renderer.toneMappingExposure = 1.5;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    this.ratio = Math.min(window.devicePixelRatio || 1, small ? 1.5 : 1.75);

    const { sun } = this;
    sun.position.set(-17, 25, 17);
    sun.castShadow = true;
    sun.shadow.mapSize.setScalar(small ? 1024 : 2048);
    Object.assign(sun.shadow.camera, {
      left: -20,
      right: 20,
      top: 19,
      bottom: -17,
      near: 4,
      far: 70,
    });
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.035;
    sun.shadow.radius = 3;
    this.scene.add(sun, this.sky);

    // Lamps are always in the scene at zero, so dusk never recompiles a shader.
    for (const [x, y, z, reach] of this.spec.lamps) {
      const lamp = new PointLight("#ffac59", 0, reach, 1.6);
      lamp.position.set(x, y, z);
      this.lamps.push(lamp);
      this.scene.add(lamp);
    }

    this.ground = new ShadowMaterial({ color: "#1a1408", opacity: 0.24 });
    const ground = new Mesh(new PlaneGeometry(90, 90), this.ground);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -1.76;
    ground.receiveShadow = true;
    this.scene.add(ground);

    this.grid = this.spec.grid ? this.settingOut() : null;
    this.studio();
    options.canvas.addEventListener("webglcontextlost", this.lost);
  }

  static async create(options: Options): Promise<Maquette> {
    const engine = new Maquette(options);
    try {
      await engine.load();
    } catch (error) {
      engine.dispose();
      throw error;
    }
    return engine;
  }

  /* ---------------------------------------------------------- building -- */

  /** A soft studio sky, generated — no HDR to download. */
  private studio() {
    const room = new ThreeScene();
    const geometry = new SphereGeometry(40, 32, 16);
    const material = new ShaderMaterial({
      side: BackSide,
      vertexShader: /* glsl */ `
        varying vec3 p;
        void main() {
          p = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 p;
        void main() {
          vec3 sky = mix(vec3(0.80, 0.84, 0.90), vec3(0.42, 0.56, 0.78), smoothstep(0.0, 0.9, p.y));
          vec3 c = mix(vec3(0.50, 0.45, 0.38), sky, smoothstep(-0.12, 0.10, p.y));
          /* Two softboxes: the long highlights on glass, brass and water. */
          c += 2.6 * smoothstep(0.90, 0.97, dot(p, normalize(vec3(-0.8, 0.55, 0.45))));
          c += 1.2 * smoothstep(0.93, 0.98, dot(p, normalize(vec3(0.7, 0.35, -0.7))));
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    room.add(new Mesh(geometry, material));
    const pmrem = new PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(room, 0.02).texture;
    pmrem.dispose();
    geometry.dispose();
    material.dispose();
  }

  /** Column grid with its bubbles, and the outline of the permitted volume. */
  private settingOut(): ShaderMaterial {
    type P = readonly [number, number, number];
    const points: number[] = [];
    const seg = (a: P, b: P) => points.push(...a, ...b);
    const loop = (ps: readonly P[]) => ps.forEach((p, i) => seg(p, ps[(i + 1) % ps.length]!));
    const y = 0.03;

    const rows = [6.5, 3.9, 1.3, -1.3, -3.9, -6.5];
    for (const z of rows) seg([-7, y, z], [14.2, y, z]);
    for (const x of [-4.2, 4.2, 8.8, 12]) seg([x, y, -8.4], [x, y, 9.6]);
    const bubble = (cx: number, cz: number) =>
      loop(
        Array.from({ length: 20 }, (_, i): P => {
          const a = (i / 20) * Math.PI * 2;
          return [cx + 0.5 * Math.cos(a), y, cz + 0.5 * Math.sin(a)];
        }),
      );
    for (const z of rows) bubble(-7.5, z);
    for (const x of [-4.2, 4.2]) bubble(x, 10.1);

    const gable = (z: number): P[] => [
      [-4.85, 0, z],
      [-4.85, 6.35, z],
      [0, 11.05, z],
      [4.85, 6.35, z],
      [4.85, 0, z],
    ];
    const front = gable(7.2);
    const back = gable(-7);
    loop(front);
    loop(back);
    front.forEach((p, i) => seg(p, back[i]!));
    const wing: P[] = [
      [4.85, 3.87, 5],
      [13.4, 3.87, 5],
      [13.4, 3.87, -6],
      [4.85, 3.87, -6],
    ];
    loop(wing);
    for (const p of wing) seg(p, [p[0], 0, p[2]]);

    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
    const material = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: LINE_VERTEX,
      fragmentShader: LINE_FRAGMENT,
      uniforms: {
        uPaper: this.globals.uPaper,
        uGold: this.globals.uGold,
        uCut: { value: 99 },
        uBuild: { value: 0 },
        uGhost: { value: 1 },
        uLift: { value: 0 },
        uSpan: { value: new Vector2(0, 11.05) },
        uDraw: { value: 0 },
        uInk: { value: 1.2 },
        uLine: this.globals.uGold,
      },
    });
    const lines = new LineSegments(geometry, material);
    lines.renderOrder = 3;
    this.scene.add(lines);
    return material;
  }

  private async load() {
    const base = `${import.meta.env.BASE_URL}maquette/`;
    const model = this.options.scene.model;
    const loader = new TextureLoader();
    const tile = async (name: string): Promise<[string, Texture]> => {
      const t = await loader.loadAsync(`${base}${name}.webp`);
      t.wrapS = t.wrapT = RepeatWrapping;
      t.repeat.set(UV_RANGE, UV_RANGE);
      t.colorSpace = SRGBColorSpace;
      t.anisotropy = 4;
      return [name, t];
    };
    const [glb, lines, occlusion, ...tiles] = await Promise.all([
      readBinary(`${base}${model}.glbz`),
      readBinary(`${base}${model}.lines.binz`),
      loader.loadAsync(`${base}${model}.ao.webp`),
      tile("concrete"),
      tile("timber"),
      tile("brick"),
      tile("stone"),
    ]);
    occlusion.flipY = false;
    occlusion.channel = 1;
    const textures = Object.fromEntries(tiles);
    const gltf = await new GLTFLoader().parseAsync(glb, "");

    for (const layer of this.layers) {
      const group = new Group();
      this.groups.set(layer, group);
      this.scene.add(group);
      this.uniforms.set(layer, {
        uBuild: { value: 0 },
        uDraw: { value: 0 },
        uGhost: { value: 0 },
        uInk: { value: 1 },
        uLift: { value: 0 },
        uSpan: { value: new Vector2(Infinity, -Infinity) },
      });
    }

    for (const node of [...gltf.scene.children]) {
      if (!(node instanceof Mesh)) continue;
      const [layer, name] = node.name.split("__") as [string, string];
      const own = this.uniforms.get(layer);
      if (!own) continue;
      const uniforms = { ...this.globals, ...own };
      const baked = node.geometry.hasAttribute("uv1");
      const material = surfaceMaterial(name, uniforms, textures, baked ? occlusion : null);
      (node.material as Material).dispose();
      node.material = material;
      node.customDepthMaterial = shadowMaterial(uniforms);
      node.castShadow = !["glass", "water", "lamp"].includes(name);
      node.receiveShadow = name !== "glass";
      if (baked) this.occluded.push(material);
      if (name === "lamp") this.lampMaterial = material;

      node.geometry.computeBoundingBox();
      const box = node.geometry.boundingBox!;
      const span = own.uSpan.value;
      span.x = Math.min(span.x, box.min.y * node.scale.y);
      span.y = Math.max(span.y, box.max.y * node.scale.y);
      this.groups.get(layer)!.add(node);
    }

    this.drawings(lines);
    await this.renderer.compileAsync(this.scene, this.camera);
  }

  /** lines.bin: u32 header length, JSON header, int16 triples. */
  private drawings(buffer: ArrayBuffer) {
    const length = new DataView(buffer).getUint32(0, true);
    const header = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, length))) as {
      scale: number;
      layers: Record<string, [start: number, count: number]>;
    };
    const points = new Int16Array(buffer, 4 + length);
    for (const layer of this.layers) {
      const [start, count] = header.layers[layer]!;
      const geometry = new BufferGeometry();
      const slice = points.slice(start * 3, (start + count) * 3);
      geometry.setAttribute("position", new BufferAttribute(slice, 3, true));
      const segments = new LineSegments(
        geometry,
        new ShaderMaterial({
          transparent: true,
          depthWrite: false,
          vertexShader: LINE_VERTEX,
          fragmentShader: LINE_FRAGMENT,
          uniforms: { ...this.globals, ...this.uniforms.get(layer)!, uLine: this.line },
        }),
      );
      segments.scale.setScalar(header.scale * 32767);
      segments.renderOrder = 2;
      this.groups.get(layer)!.add(segments);
    }
  }

  /* ----------------------------------------------------------- control -- */

  show(scene: Scene) {
    if (scene === this.target || scene.model !== this.options.scene.model) return;
    this.target = scene;
    this.turnGoal = 0;
    this.options.note.textContent = scene.note?.text ?? "";
    this.noteWidth = this.options.note.offsetWidth;
    this.aim();
  }

  /** Slide the section plane, in metres from the ridge line. */
  cut(x: number) {
    this.sectionAt = x;
    if (!this.target.slides) return;
    this.goal.cut = x;
    this.wake();
  }

  /** Pointer position, -1…1 from the centre. */
  point(x: number, y: number) {
    if (this.options.still) return;
    this.pointer.x = x;
    this.pointer.y = y;
    this.wake();
  }

  /** Turn the model by hand, in degrees, within reason. */
  turn(delta: number) {
    this.turnGoal = Math.max(-75, Math.min(75, this.turnGoal + delta));
    this.wake();
  }

  setVisible(visible: boolean) {
    this.visible = visible;
    if (visible) this.wake();
  }

  resize(width: number, height: number) {
    if (!width || !height) return;
    const first = this.size.width === 0;
    this.size = { width, height };
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(width, height, false);
    this.aim();
    if (first) for (const k of ["dist", "shiftX", "shiftY"]) this.now[k] = this.goal[k]!;
  }

  private aim() {
    const f = framing(this.size.width, this.size.height);
    this.goal = flatten(this.target, f.zoom, f.shiftX, f.shiftY);
    if (this.target.slides) this.goal.cut = this.sectionAt;
    this.wake();
  }

  private wake() {
    if (this.frame || this.disposed || !this.visible || !this.size.width) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  /* ------------------------------------------------------------- frame -- */

  private readonly tick = (time: number) => {
    this.frame = 0;
    if (this.disposed || !this.visible) return;
    const elapsed = time - this.last;
    this.last = time;
    this.adapt(elapsed);
    const moving = this.step(Math.min(Math.max(elapsed, 1) / 1000, 0.05));
    this.apply();
    this.renderer.render(this.scene, this.camera);
    if (moving) this.frame = requestAnimationFrame(this.tick);
  };

  /** Advance every value toward its goal. Returns whether anything moved. */
  private step(dt: number): boolean {
    const instant = this.options.still;
    let moving = false;
    let recast = false;
    for (const key in this.goal) {
      const to = this.goal[key]!;
      const from = this.now[key]!;
      if (from === to) continue;
      let next: number;
      if (instant) {
        next = to;
      } else if (key.endsWith(".build") || key.endsWith(".draw") || key === "grid") {
        // Ink and material rise at a steady pace, like work being done.
        const pace = dt / (key.endsWith(".draw") ? 1.1 : 1.5);
        next = from < to ? Math.min(to, from + pace) : Math.max(to, from - pace * 1.6);
      } else {
        // Cameras and light ease.
        const rate = key.endsWith(".ghost") || key.endsWith(".ink") || key === "cut" ? 5 : 2.6;
        next = from + (to - from) * (1 - Math.exp(-rate * dt));
        if (Math.abs(to - next) < 0.0008 * Math.max(1, Math.abs(to))) next = to;
      }
      this.now[key] = next;
      moving = true;
      if (key === "cut" || key.includes(".")) recast = true;
    }
    if (recast) this.renderer.shadowMap.needsUpdate = true;

    const ease = (rate: number) => (instant ? 1 : 1 - Math.exp(-rate * dt));
    const p = this.pointer;
    p.ex += (p.x - p.ex) * ease(3);
    p.ey += (p.y - p.ey) * ease(3);
    this.turnNow += (this.turnGoal - this.turnNow) * ease(7);
    return (
      moving ||
      Math.abs(p.x - p.ex) + Math.abs(p.y - p.ey) > 0.002 ||
      Math.abs(this.turnGoal - this.turnNow) > 0.02
    );
  }

  private apply() {
    const v = this.now;
    const { width, height } = this.size;
    const night = v.night!;

    const az = ((v.az! + this.turnNow + this.pointer.ex * 3.2) * Math.PI) / 180;
    const el = ((v.el! - this.pointer.ey * 1.4) * Math.PI) / 180;
    const d = v.dist!;
    this.camera.position.set(
      v.tx! + d * Math.cos(el) * Math.sin(az),
      v.ty! + d * Math.sin(el),
      v.tz! + d * Math.cos(el) * Math.cos(az),
    );
    this.camera.lookAt(v.tx!, v.ty!, v.tz!);
    this.camera.aspect = width / height;
    this.camera.setViewOffset(
      width,
      height,
      -v.shiftX! * width,
      -v.shiftY! * height,
      width,
      height,
    );

    for (const layer of this.layers) {
      const u = this.uniforms.get(layer)!;
      u.uBuild.value = v[`${layer}.build`]!;
      u.uDraw.value = v[`${layer}.draw`]!;
      u.uGhost.value = v[`${layer}.ghost`]!;
      u.uInk.value = v[`${layer}.ink`]!;
      u.uLift.value = v[`${layer}.lift`]!;
      const group = this.groups.get(layer)!;
      group.position.y = u.uLift.value;
      group.visible = u.uBuild.value > 0 || u.uDraw.value > 0 || u.uGhost.value < 1;
    }
    this.globals.uCut.value = v.cut!;
    if (this.grid) this.grid.uniforms.uDraw!.value = v.grid!;

    // The bake assumes a finished house; an open site should not wear its shade.
    const { shade: by } = this.spec;
    const shade = by ? v[`${by}.build`]! * (1 - Math.min(1, v[`${by}.lift`]! / 3)) : 1;
    for (const m of this.occluded) m.aoMapIntensity = shade;

    this.globals.uPaper.value.lerpColors(...this.tones.paper, night);
    this.line.value.lerpColors(...this.tones.line, night);
    this.sun.intensity = 4.3 * (1 - night) ** 1.5;
    this.scene.environmentIntensity = 0.5 * (1 - night) + 0.07 * night;
    this.sky.intensity = 1.15 * night;
    this.ground.opacity = 0.24 * (1 - night);
    for (const lamp of this.lamps) lamp.intensity = 62 * night;
    if (this.lampMaterial) this.lampMaterial.emissiveIntensity = 0.25 + 5 * night;

    this.annotate();
  }

  private annotate() {
    const { note } = this.options;
    const at = this.target.note?.at;
    // Wait for the camera to arrive: a label that drifts is a label misread.
    const away =
      Math.abs(this.goal.az! - this.now.az!) + Math.abs(this.goal.dist! - this.now.dist!);
    if (!at || away > 1.2) {
      note.dataset.on = "false";
      return;
    }
    this.camera.updateMatrixWorld();
    this.anchor.set(...at).project(this.camera);
    const x = (this.anchor.x * 0.5 + 0.5) * this.size.width;
    const y = (-this.anchor.y * 0.5 + 0.5) * this.size.height;
    note.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    const reach = 42 + this.noteWidth;
    const flip = x + reach > this.size.width;
    note.dataset.flip = String(flip);
    note.dataset.on = String(!flip || x - reach > 0);
  }

  /** Give up resolution before smoothness. */
  private adapt(elapsed: number) {
    if (elapsed > 200) return;
    this.slow = elapsed > 26 ? this.slow + 1 : Math.max(0, this.slow - 0.5);
    if (this.slow > 24 && this.ratio > 1) {
      this.ratio = Math.max(1, this.ratio - 0.35);
      this.slow = 0;
      this.renderer.setPixelRatio(this.ratio);
      this.renderer.setSize(this.size.width, this.size.height, false);
    }
  }

  /** The last frame's cost, read by scripts/check-landing.mjs. */
  stats() {
    const { calls, triangles } = this.renderer.info.render;
    const { geometries, textures } = this.renderer.info.memory;
    return { calls, triangles, geometries, textures, ratio: this.ratio, idle: this.frame === 0 };
  }

  private readonly lost = (event: Event) => {
    event.preventDefault();
    if (!this.disposed) this.options.onLost();
  };

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.frame);
    this.options.canvas.removeEventListener("webglcontextlost", this.lost);
    const textures = new Set<Texture>();
    this.scene.traverse((object) => {
      if (!(object instanceof Mesh || object instanceof LineSegments)) return;
      object.geometry.dispose();
      object.customDepthMaterial?.dispose();
      const material = object.material as MeshStandardMaterial;
      for (const t of [material.map, material.aoMap]) if (t) textures.add(t);
      material.dispose();
    });
    for (const t of textures) t.dispose();
    this.scene.environment?.dispose();
    this.sun.dispose();
    this.renderer.dispose();
  }
}
