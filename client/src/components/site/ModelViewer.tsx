import { useReducedMotion } from "framer-motion";
import { useCallback, useEffect, useRef, useState } from "react";

import { canRunLive } from "@/components/maquette/assets";
import { mediaSrc } from "@/lib/media";

/**
 * An interactive 3D model of a project: drag to turn it, scroll or pinch to
 * zoom, right-drag to slide it.
 *
 * Built so a model never costs a visitor more than they asked for:
 *   - three.js and the model load only when the viewer is on screen
 *   - until then (and on devices that cannot run WebGL) the poster render shows
 *   - with Save-Data on, the model waits for an explicit "Load 3D model"
 *   - it renders only while visible, and frees the GPU when the page closes
 *
 * The camera is framed from the model's own bounds, so any reasonably exported
 * GLB sits centred on the ground at a sensible distance without per-file setup.
 */

type Mode = "idle" | "loading" | "live" | "static" | "error";

interface Props {
  src: string;
  poster?: string | null;
  /** What the model depicts, for assistive technology. */
  title: string;
  /** Smaller chrome, for previews inside the console. */
  compact?: boolean;
}

interface Handle {
  reset: () => void;
  setAutoRotate: (on: boolean) => void;
  orbit: (dx: number, dy: number) => void;
}

const saveData = () =>
  Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);

export function ModelViewer({ src, poster, title, compact = false }: Props) {
  const reduced = Boolean(useReducedMotion());
  const root = useRef<HTMLDivElement>(null);
  const canvasHost = useRef<HTMLDivElement>(null);
  const handle = useRef<Handle | null>(null);
  const [capable] = useState(canRunLive);
  const [mode, setMode] = useState<Mode>(capable ? "idle" : "static");
  const [requested, setRequested] = useState(() => !saveData());
  const [progress, setProgress] = useState(0);
  const [spinning, setSpinning] = useState(!reduced);
  const [touched, setTouched] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  // Touch screens have no scroll wheel or right button: say what works there.
  const [coarse] = useState(() => window.matchMedia("(pointer: coarse)").matches);

  useEffect(() => {
    if (!capable || !requested) return;
    let cancelled = false;
    let cleanup: (() => void) | undefined;

    const start = async () => {
      setMode("loading");
      try {
        const THREE = await import("three");
        const { GLTFLoader } = await import("three/addons/loaders/GLTFLoader.js");
        const { OrbitControls } = await import("three/addons/controls/OrbitControls.js");
        const { RoomEnvironment } = await import("three/addons/environments/RoomEnvironment.js");
        if (cancelled) return;

        const host = canvasHost.current!;
        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.setSize(host.clientWidth, host.clientHeight);
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.05;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        host.appendChild(renderer.domElement);

        const scene = new THREE.Scene();
        const pmrem = new THREE.PMREMGenerator(renderer);
        const environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
        scene.environment = environment;
        scene.add(new THREE.HemisphereLight(0xffffff, 0xb8a98f, 0.6));
        const sun = new THREE.DirectionalLight(0xfff1e0, 2.2);
        sun.castShadow = true;
        sun.shadow.mapSize.set(2048, 2048);
        sun.shadow.bias = -0.0004;
        scene.add(sun);

        const camera = new THREE.PerspectiveCamera(
          35,
          host.clientWidth / host.clientHeight,
          0.05,
          2000,
        );
        const controls = new OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        controls.dampingFactor = 0.08;
        controls.autoRotateSpeed = 0.7;
        controls.autoRotate = !reduced;
        // Never below the ground: the underside of a model says nothing.
        controls.maxPolarAngle = Math.PI * 0.49;

        const gltf = await new GLTFLoader().loadAsync(mediaSrc(src), (event) => {
          if (event.total) setProgress(Math.round((event.loaded / event.total) * 100));
        });
        if (cancelled) {
          renderer.dispose();
          return;
        }
        const model = gltf.scene;
        model.traverse((node) => {
          const mesh = node as import("three").Mesh;
          if (mesh.isMesh) {
            mesh.castShadow = true;
            mesh.receiveShadow = true;
          }
        });

        // Sit the model on the ground, centred, whatever units and origin it came with.
        const box = new THREE.Box3().setFromObject(model);
        const size = box.getSize(new THREE.Vector3());
        const centre = box.getCenter(new THREE.Vector3());
        model.position.sub(new THREE.Vector3(centre.x, box.min.y, centre.z));
        scene.add(model);
        const radius = Math.max(size.length() / 2, 0.001);
        const target = new THREE.Vector3(0, size.y * 0.38, 0);

        // A soft contact shadow, so the model sits on something.
        const ground = new THREE.Mesh(
          new THREE.CircleGeometry(radius * 2.2, 64),
          new THREE.ShadowMaterial({ opacity: 0.22 }),
        );
        ground.rotation.x = -Math.PI / 2;
        ground.receiveShadow = true;
        scene.add(ground);

        sun.position.set(radius * 1.2, radius * 2, radius * 1.4);
        sun.target.position.copy(target);
        scene.add(sun.target);
        const s = sun.shadow.camera as import("three").OrthographicCamera;
        s.left = s.bottom = -radius * 1.6;
        s.right = s.top = radius * 1.6;
        s.near = 0.1;
        s.far = radius * 6;
        s.updateProjectionMatrix();

        // Frame the model from the camera's field of view, so it fills the
        // viewer instead of sitting small in a corner.
        const fit =
          (size.y * 0.5 + Math.max(size.x, size.z) * 0.32) / Math.tan((camera.fov * Math.PI) / 360);
        const home = new THREE.Vector3(-0.58, 0.36, 0.73)
          .normalize()
          .multiplyScalar(Math.max(fit, radius * 0.8));
        home.add(target);
        camera.near = radius / 100;
        camera.far = radius * 20;
        camera.updateProjectionMatrix();
        const resetView = () => {
          camera.position.copy(home);
          controls.target.copy(target);
          controls.update();
        };
        resetView();
        controls.minDistance = radius * 0.6;
        controls.maxDistance = radius * 4;

        // Keep panning within the model's neighbourhood.
        const bounds = new THREE.Box3(
          new THREE.Vector3(-size.x * 0.6, 0, -size.z * 0.6),
          new THREE.Vector3(size.x * 0.6, size.y, size.z * 0.6),
        );
        controls.addEventListener("change", () =>
          bounds.clampPoint(controls.target, controls.target),
        );
        controls.addEventListener("start", () => {
          controls.autoRotate = false;
          setSpinning(false);
          setTouched(true);
        });

        let visible = true;
        let frame = 0;
        const loop = () => {
          frame = requestAnimationFrame(loop);
          if (!visible) return;
          controls.update();
          renderer.render(scene, camera);
        };
        loop();

        const resize = new ResizeObserver(() => {
          const { clientWidth: w, clientHeight: h } = host;
          if (!w || !h) return;
          renderer.setSize(w, h);
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
        });
        resize.observe(host);
        const seen = new IntersectionObserver(([entry]) => (visible = entry!.isIntersecting));
        seen.observe(host);

        const spherical = new THREE.Spherical();
        const offset = new THREE.Vector3();
        handle.current = {
          reset: resetView,
          setAutoRotate: (on) => (controls.autoRotate = on),
          orbit: (dx, dy) => {
            offset.copy(camera.position).sub(controls.target);
            spherical.setFromVector3(offset);
            spherical.theta += dx;
            spherical.phi = Math.min(controls.maxPolarAngle, Math.max(0.05, spherical.phi + dy));
            offset.setFromSpherical(spherical);
            camera.position.copy(controls.target).add(offset);
            controls.update();
          },
        };
        setMode("live");

        cleanup = () => {
          cancelAnimationFrame(frame);
          resize.disconnect();
          seen.disconnect();
          controls.dispose();
          model.traverse((node) => {
            const mesh = node as import("three").Mesh;
            if (!mesh.isMesh) return;
            mesh.geometry.dispose();
            const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            for (const material of materials) {
              for (const value of Object.values(material)) {
                if (value && typeof value === "object" && "isTexture" in value)
                  (value as import("three").Texture).dispose();
              }
              material.dispose();
            }
          });
          ground.geometry.dispose();
          (ground.material as import("three").Material).dispose();
          environment.dispose();
          pmrem.dispose();
          renderer.dispose();
          renderer.domElement.remove();
          handle.current = null;
        };
      } catch (error) {
        console.warn("3D model unavailable; showing the poster.", error);
        if (!cancelled) setMode("error");
      }
    };

    // Not before the viewer is near the screen: a long page must not fetch a
    // model nobody scrolls to.
    const near = new IntersectionObserver(
      ([entry]) => {
        if (!entry!.isIntersecting) return;
        near.disconnect();
        void start();
      },
      { rootMargin: "200px 0px" },
    );
    near.observe(root.current!);

    return () => {
      cancelled = true;
      near.disconnect();
      cleanup?.();
    };
  }, [capable, requested, src, reduced]);

  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement === root.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const toggleSpin = useCallback(() => {
    setSpinning((on) => {
      handle.current?.setAutoRotate(!on);
      return !on;
    });
  }, []);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void root.current?.requestFullscreen?.();
  };

  const onKey = (event: React.KeyboardEvent) => {
    const step = 0.12;
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    const move = moves[event.key];
    if (move && handle.current) {
      event.preventDefault();
      handle.current.orbit(...move);
      setTouched(true);
    }
  };

  const live = mode === "live";

  return (
    <div
      ref={root}
      className={`mv${compact ? " mv--compact" : ""}`}
      data-mode={mode}
      data-fullscreen={fullscreen}
    >
      {poster ? <img className="mv__poster" src={mediaSrc(poster)} alt="" loading="lazy" /> : null}
      <div
        ref={canvasHost}
        className="mv__canvas"
        role="img"
        aria-label={`Interactive 3D model of ${title}. Drag or use the arrow keys to turn it.`}
        tabIndex={live ? 0 : -1}
        onKeyDown={onKey}
      />

      {mode === "loading" ? (
        <div className="mv__status" role="status">
          <span className="mv__spinner" aria-hidden="true" />
          Loading model{progress ? ` · ${progress}%` : "…"}
        </div>
      ) : null}
      {!requested && capable ? (
        <div className="mv__status">
          <button type="button" className="mv__load" onClick={() => setRequested(true)}>
            Load 3D model
          </button>
        </div>
      ) : null}
      {mode === "error" ? (
        <div className="mv__status" role="alert">
          The 3D model could not be loaded.
        </div>
      ) : null}
      {mode === "static" && !compact ? (
        <div className="mv__status mv__status--soft">
          3D viewing is not available on this device.
        </div>
      ) : null}

      {live ? (
        <>
          {!touched ? (
            <p className="mv__hint" aria-hidden="true">
              {coarse
                ? "Drag to rotate · Pinch to zoom"
                : "Drag to rotate · Scroll to zoom · Right-drag to move"}
            </p>
          ) : null}
          <div className="mv__tools">
            <button
              type="button"
              onClick={() => handle.current?.reset()}
              title="Reset view"
              aria-label="Reset view"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4.5h4.5" />
              </svg>
            </button>
            <button
              type="button"
              onClick={toggleSpin}
              aria-pressed={spinning}
              title={spinning ? "Stop turning" : "Turn slowly"}
              aria-label="Turn the model slowly"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <ellipse cx="12" cy="12" rx="9" ry="4" />
                <path d="M17 7.5 19 8l-.5 2" />
              </svg>
            </button>
            <button
              type="button"
              onClick={toggleFullscreen}
              title={fullscreen ? "Exit full screen" : "Full screen"}
              aria-label={fullscreen ? "Exit full screen" : "Full screen"}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                {fullscreen ? (
                  <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />
                ) : (
                  <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
                )}
              </svg>
            </button>
          </div>
        </>
      ) : null}
    </div>
  );
}
