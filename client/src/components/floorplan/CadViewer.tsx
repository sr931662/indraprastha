import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useMemo, useState } from "react";
import { FloorPlanDrawing } from "./FloorPlan";
import { Watermark } from "./Watermark";
import { DEFAULT_LAYERS, PAID_LAYERS, type LayerState } from "./geometry";
import { Icon } from "@/components/ui/Icon";
import { Button } from "@/components/ui/Button";
import { usePanState } from "@/hooks";
import { toast } from "@/store/toasts";
import { PREVIEW_MAX_ZOOM, VIEWER_MAX_ZOOM } from "@/lib/constants";
import { EASE } from "@/motion/variants";
import type { FloorPlan } from "@/types";

interface LayerDef {
  id: keyof LayerState;
  name: string;
  colour: string;
}

const LAYER_DEFS: LayerDef[] = [
  { id: "grid", name: "Reference grid", colour: "#9fb39c" },
  { id: "walls", name: "Walls & structure", colour: "#1f2a22" },
  { id: "openings", name: "Doors & windows", colour: "#6b7a70" },
  { id: "dimensions", name: "Dimensions", colour: "#9aa89d" },
  { id: "furniture", name: "Furniture layout", colour: "#7d8f80" },
  { id: "electrical", name: "Electrical points", colour: "#b0761f" },
  { id: "plumbing", name: "Plumbing runs", colour: "#3a6ea8" },
];

interface CadViewerProps {
  plan: FloorPlan;
  locked: boolean;
  onUnlock: () => void;
}

export function CadViewer({ plan, locked, onUnlock }: CadViewerProps) {
  const [layers, setLayers] = useState<LayerState>(DEFAULT_LAYERS);
  const [zoom, setZoom] = useState(1);
  const { pan, dragging, reset: resetPan, handlers } = usePanState();

  const maxZoom = locked ? PREVIEW_MAX_ZOOM : VIEWER_MAX_ZOOM;

  const changeZoom = useCallback(
    (next: number) => {
      if (locked && next > maxZoom) {
        toast.show(
          "Zoom is limited on previews",
          "Licence the plan to inspect it at full scale.",
          "security",
        );
      }
      setZoom(Math.max(0.5, Math.min(maxZoom, next)));
    },
    [locked, maxZoom],
  );

  const resetView = useCallback(() => {
    setZoom(1);
    resetPan();
  }, [resetPan]);

  const toggleLayer = useCallback(
    (id: keyof LayerState) => {
      const isPaid = PAID_LAYERS.includes(id);
      if (locked && isPaid) return; // gated in geometry too — this is just UI
      setLayers((current) => ({ ...current, [id]: !current[id] }));
    },
    [locked],
  );

  const withheld = plan.rooms.length - 1;

  const activeLayers = useMemo(() => layers, [layers]);

  return (
    <>
      <h2 className="sr-only">Drawing viewer</h2>

      <div className="viewer">
        <div className="viewer__main">
          <div className="viewer__bar">
            <span className="viewer__file">
              <Icon name="layers" />
              {plan.code}
              <span className="ext">DWG</span>
            </span>

            <button
              type="button"
              className="viewer__tool"
              onClick={() => changeZoom(zoom - 0.25)}
              aria-label="Zoom out"
            >
              <Icon name="minus" />
            </button>

            <span className="viewer__zoom" aria-live="polite">
              {Math.round(zoom * 100)}%
            </span>

            <button
              type="button"
              className="viewer__tool"
              onClick={() => changeZoom(zoom + 0.25)}
              aria-label="Zoom in"
            >
              <Icon name="plus" />
            </button>

            <button type="button" className="viewer__tool" onClick={resetView} aria-label="Reset view">
              <Icon name="target" />
            </button>

            <button
              type="button"
              className="viewer__tool"
              disabled={locked}
              onClick={() =>
                toast.show("Preparing sheets", "Your 1:100 sheet set is being generated.", "download")
              }
              aria-label="Print drawing"
            >
              <Icon name="download" />
            </button>
          </div>

          <div
            className={`viewer__stage fp-sheet${locked ? " fp-protected is-locked" : ""}${dragging ? " is-panning" : ""}`}
            data-testid="viewer-stage"
            onContextMenu={(event) => {
              if (!locked) return;
              event.preventDefault();
              toast.show(
                "Preview is protected",
                "Licence the plan to download the drawing set.",
                "security",
              );
            }}
            onDragStart={(event) => event.preventDefault()}
            {...handlers}
          >
            <motion.div
              className="viewer__canvas"
              animate={{ x: pan.x, y: pan.y, scale: zoom }}
              transition={dragging ? { duration: 0 } : { type: "spring", stiffness: 260, damping: 30 }}
            >
              <FloorPlanDrawing plan={plan} locked={locked} layers={activeLayers} />
            </motion.div>

            {locked ? <Watermark mark={`${plan.code} PREVIEW ONLY  `} /> : null}

            <AnimatePresence>
              {locked ? (
                <motion.div
                  className="lock-strip"
                  initial={{ y: 24, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: 24, opacity: 0 }}
                  transition={{ duration: 0.34, ease: EASE }}
                >
                  <span className="lock-strip__icon">
                    <Icon name="security" />
                  </span>
                  <span className="lock-strip__text">
                    <strong>
                      Preview — {withheld} of {plan.rooms.length} rooms withheld
                    </strong>
                    <span>
                      Dimensions, door and window detail, furniture and MEP layers unlock with a licence.
                    </span>
                  </span>
                  <Button variant="primary" icon="arrow-right" onClick={onUnlock}>
                    Unlock full plan
                  </Button>
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>
        </div>

        <div className="viewer__side">
          <div>
            <h3>Layers</h3>
            <div className="layer-list">
              {LAYER_DEFS.map((layer) => {
                const gated = locked && PAID_LAYERS.includes(layer.id);
                const on = gated ? false : activeLayers[layer.id];

                return (
                  <button
                    key={layer.id}
                    type="button"
                    className={`layer-toggle${on ? " is-on" : ""}`}
                    style={{ color: layer.colour }}
                    disabled={gated}
                    aria-pressed={on}
                    data-layer={layer.id}
                    onClick={() => toggleLayer(layer.id)}
                  >
                    <span className="layer-toggle__swatch" aria-hidden="true" />
                    <span>{layer.name}</span>
                    {gated ? (
                      <span className="layer-toggle__lock">
                        <Icon name="security" title="Included with a licence" />
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="viewer__legend">
            <div>
              <span>Scale</span>
              <span className="v">1 : 100</span>
            </div>
            <div>
              <span>Units</span>
              <span className="v">Feet &amp; inches</span>
            </div>
            <div>
              <span>Level</span>
              <span className="v">01 of {plan.floors}</span>
            </div>
            <div>
              <span>Rooms</span>
              <span className="v">{plan.rooms.length}</span>
            </div>
            <div>
              <span>Drawn by</span>
              <span className="v">{plan.author}</span>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
