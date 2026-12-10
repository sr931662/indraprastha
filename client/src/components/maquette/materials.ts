import {
  Color,
  DoubleSide,
  FrontSide,
  type IUniform,
  type Material,
  MeshDepthMaterial,
  MeshStandardMaterial,
  type Texture,
  type Vector2,
} from "three";

/**
 * Materials for the maquette, and the one shader idea behind the page.
 *
 * Every surface can be *paper* or *built*. A fragment is built when it lies
 * below its layer's rising front and right of the section plane; otherwise it
 * is flat page colour (a hidden-line drawing) or nothing at all (an X-ray).
 * The boundary between the two carries a thin gold line — the section line.
 */

export interface GlobalUniforms {
  [key: string]: IUniform;
  uPaper: IUniform<Color>;
  uGold: IUniform<Color>;
  uCut: IUniform<number>;
}

export interface LayerUniforms {
  [key: string]: IUniform;
  uBuild: IUniform<number>;
  uDraw: IUniform<number>;
  uGhost: IUniform<number>;
  uInk: IUniform<number>;
  uLift: IUniform<number>;
  /** Bottom and top of the layer, in metres. */
  uSpan: IUniform<Vector2>;
}

const HEAD = /* glsl */ `
uniform vec3 uPaper;
uniform vec3 uGold;
uniform float uCut;
uniform float uBuild;
uniform float uGhost;
uniform float uLift;
uniform vec2 uSpan;
varying vec3 vMaquette;

/* Signed metres inside the built region; negative is still drawing. */
float maquetteInside() {
  float front = mix(uSpan.x - 0.2, uSpan.y + 0.2, uBuild);
  return min(front - (vMaquette.y - uLift), vMaquette.x - uCut);
}
/* Interleaved gradient noise: lets a surface dissolve without sorting. */
float maquetteNoise() {
  return fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
}
`;

type Kind = "surface" | "glass" | "shadow";

function patch(material: Material, uniforms: Record<string, IUniform>, kind: Kind) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vMaquette;")
      .replace(
        "#include <project_vertex>",
        "#include <project_vertex>\nvMaquette = (modelMatrix * vec4(transformed, 1.0)).xyz;",
      );

    const unbuilt = kind === "surface" ? "if (uGhost > maquetteNoise()) discard;" : "discard;";
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${HEAD}`)
      .replace(
        "#include <clipping_planes_fragment>",
        `#include <clipping_planes_fragment>
         float maquetteD = maquetteInside();
         if (maquetteD < 0.0) { ${unbuilt} }`,
      );
    if (kind === "surface") {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <dithering_fragment>",
        `#include <dithering_fragment>
         /* AgX is deliberately flat; this is its "medium high contrast" look. */
         vec3 tone = clamp(gl_FragColor.rgb, 0.0, 1.0);
         tone = mix(tone, tone * tone * (3.0 - 2.0 * tone), 0.55);
         gl_FragColor.rgb = mix(vec3(dot(tone, vec3(0.2126, 0.7152, 0.0722))), tone, 1.05);
         if (maquetteD < 0.0) {
           /* A breath of tone by orientation, so planes still turn. */
           float turn = 0.955 + 0.045 * normalize(vNormal).y;
           gl_FragColor = vec4(uPaper * turn, 1.0);
         }
         float seam = 1.0 - smoothstep(0.02, 0.055, abs(maquetteD));
         gl_FragColor.rgb = mix(gl_FragColor.rgb, uGold, seam);`,
      );
    }
  };
  material.customProgramCacheKey = () => `maquette-${kind}`;
}

interface Spec {
  colour: string;
  roughness: number;
  metalness?: number;
  texture?: "concrete" | "timber" | "brick" | "stone";
  bump?: number;
  env?: number;
}

/** Mirrors MATERIALS in build_maquette.py. */
const SPECS: Record<string, Spec> = {
  plaster: { colour: "#ece6da", roughness: 0.88, texture: "concrete", bump: 0.6 },
  concrete: { colour: "#bdb8ae", roughness: 0.82, texture: "concrete", bump: 0.8 },
  stone: { colour: "#d8d0c1", roughness: 0.78, texture: "stone", bump: 0.6 },
  brick: { colour: "#cda57a", roughness: 0.9, texture: "brick", bump: 2 },
  timber: { colour: "#8f6a4a", roughness: 0.58, texture: "timber", bump: 0.8 },
  walnut: { colour: "#4e382a", roughness: 0.46, texture: "timber", bump: 0.5 },
  steel: { colour: "#182a45", roughness: 0.42, metalness: 0.35 },
  zinc: { colour: "#222f44", roughness: 0.48, metalness: 0.45 },
  brass: { colour: "#b98a3c", roughness: 0.3, metalness: 0.95, env: 1.5 },
  water: { colour: "#11273c", roughness: 0.06, metalness: 0.1, env: 1.3 },
  lamp: { colour: "#ffe3b8", roughness: 0.5 },
  leaf: { colour: "#7f8763", roughness: 0.85 },
  figure: { colour: "#f4efe6", roughness: 0.8 },
  road: { colour: "#a39d92", roughness: 0.92, texture: "concrete", bump: 0.6 },
  ink: { colour: "#0e1f38", roughness: 0.6 },
};

/** Texture coordinates are stored divided by this; see pack.mjs. */
export const UV_RANGE = 16;

export function surfaceMaterial(
  name: string,
  uniforms: Record<string, IUniform>,
  textures: Record<string, Texture>,
  occlusion: Texture | null,
): MeshStandardMaterial {
  if (name === "glass") {
    const glass = new MeshStandardMaterial({
      color: "#8fa6b8",
      roughness: 0.04,
      metalness: 0.2,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      envMapIntensity: 2.2,
    });
    patch(glass, uniforms, "glass");
    return glass;
  }

  const spec = SPECS[name] ?? SPECS.plaster!;
  const map = (spec.texture && textures[spec.texture]) || null;
  const material = new MeshStandardMaterial({
    color: spec.colour,
    roughness: spec.roughness,
    metalness: spec.metalness ?? 0,
    map,
    bumpMap: map,
    bumpScale: spec.bump ?? 1,
    envMapIntensity: spec.env ?? 1,
    aoMap: occlusion,
    side: name === "leaf" ? DoubleSide : FrontSide,
    // Pushed back a hair so the drawn lines sit cleanly on top.
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 2,
  });
  if (name === "lamp") material.emissive = new Color("#ffb45c");
  patch(material, uniforms, "surface");
  return material;
}

/** Unbuilt work casts no shadow. */
export function shadowMaterial(uniforms: Record<string, IUniform>): MeshDepthMaterial {
  const material = new MeshDepthMaterial();
  patch(material, uniforms, "shadow");
  return material;
}

export const LINE_VERTEX = /* glsl */ `
varying vec3 vMaquette;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vMaquette = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

export const LINE_FRAGMENT = /* glsl */ `
${HEAD}
uniform vec3 uLine;
uniform float uDraw;
uniform float uInk;
void main() {
  float pen = mix(uSpan.x - 0.2, uSpan.y + 0.2, uDraw);
  if (vMaquette.y - uLift > pen) discard;
  /* Where it is built, the drawing has done its job. */
  if (maquetteInside() > 0.0) discard;
  gl_FragColor = vec4(uLine, uInk * 0.78);
}`;
