import { useRef, useState, type DragEvent } from "react";
import { motion } from "framer-motion";

import { mediaSrc } from "@/lib/media";
import { ApiError } from "@/lib/http";
import { ModelViewer } from "@/components/site/ModelViewer";
import { adminApi } from "./api";
import { useCan } from "./auth";
import { AIcon, notify } from "./ui";

/**
 * Purpose-built editors for structured fields that used to be raw JSON.
 *
 * Each reads and writes exactly the shape the API already stores, so nothing
 * changes on the server: a gallery is still `string[]`, figures are still
 * `{value, label}[]`, a testimonial is still `{text, cite}`.
 */

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];

async function uploadAll(files: File[], folder: string): Promise<string[]> {
  const urls: string[] = [];
  for (const file of files) {
    if (!IMAGE_TYPES.includes(file.type)) {
      notify.error(
        `${file.name} was skipped`,
        "Only JPEG, PNG, WebP and AVIF images can be added here.",
      );
      continue;
    }
    try {
      const asset = await adminApi.media.upload(file, { folder });
      if (asset.public_url) urls.push(asset.public_url);
    } catch (error) {
      notify.error(
        `Could not upload ${file.name}`,
        error instanceof ApiError ? error.message : undefined,
      );
    }
  }
  return urls;
}

function useDropZone(onFiles: (files: File[]) => void) {
  const [over, setOver] = useState(false);
  return {
    over,
    props: {
      onDragOver: (event: DragEvent) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        setOver(true);
      },
      onDragLeave: () => setOver(false),
      onDrop: (event: DragEvent) => {
        if (!event.dataTransfer.files.length) return;
        event.preventDefault();
        setOver(false);
        onFiles([...event.dataTransfer.files]);
      },
    },
  };
}

/* ---------------------------------------------------------------- gallery */
export function GalleryManager({
  id,
  value,
  onChange,
  cover,
  onCover,
}: {
  id: string;
  value: unknown;
  onChange: (next: string[]) => void;
  cover?: string;
  onCover?: (url: string) => void;
}) {
  const canUpload = useCan("cms.media.write");
  const images = (Array.isArray(value) ? value : []).filter(
    (v): v is string => typeof v === "string",
  );
  const [busy, setBusy] = useState(false);
  const [url, setUrl] = useState("");
  const [dragging, setDragging] = useState<number | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const move = (from: number, to: number) => {
    if (to < 0 || to >= images.length || from === to) return;
    const next = [...images];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item!);
    onChange(next);
  };

  const add = async (files: File[]) => {
    if (!files.length || !canUpload) return;
    setBusy(true);
    const urls = await uploadAll(files, "projects");
    setBusy(false);
    if (urls.length) {
      onChange([...images, ...urls.filter((u) => !images.includes(u))]);
      notify.success(
        `${urls.length} image${urls.length === 1 ? "" : "s"} added`,
        "Location metadata was removed on upload.",
      );
    }
  };
  const drop = useDropZone((files) => void add(files));

  return (
    <div className="adm-gallery" data-over={drop.over} {...drop.props}>
      {images.length ? (
        <ul className="adm-gallery__grid">
          {images.map((src, index) => (
            <li
              key={src}
              className="adm-gallery__item"
              data-dragging={dragging === index}
              draggable
              onDragStart={(event) => {
                event.dataTransfer.effectAllowed = "move";
                event.dataTransfer.setData("text/x-gallery", String(index));
                setDragging(index);
              }}
              onDragOver={(event) => {
                if (dragging === null) return;
                event.preventDefault();
                if (dragging !== index) {
                  move(dragging, index);
                  setDragging(index);
                }
              }}
              onDragEnd={() => setDragging(null)}
            >
              <img src={mediaSrc(src)} alt="" draggable={false} loading="lazy" />
              <span className="adm-gallery__index">{String(index + 1).padStart(2, "0")}</span>
              {cover === src ? <span className="adm-gallery__cover">Cover</span> : null}
              <span className="adm-gallery__tools">
                <span className="adm-gallery__handle" title="Drag to reorder" aria-hidden="true">
                  <AIcon name="drag" />
                </span>
                <button
                  type="button"
                  onClick={() => move(index, index - 1)}
                  disabled={index === 0}
                  aria-label={`Move image ${index + 1} earlier`}
                >
                  <AIcon name="chevron-left" />
                </button>
                <button
                  type="button"
                  onClick={() => move(index, index + 1)}
                  disabled={index === images.length - 1}
                  aria-label={`Move image ${index + 1} later`}
                >
                  <AIcon name="chevron-right" />
                </button>
                {onCover && cover !== src ? (
                  <button
                    type="button"
                    onClick={() => onCover(src)}
                    title="Use as cover image"
                    aria-label={`Use image ${index + 1} as cover`}
                  >
                    <AIcon name="star" />
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => onChange(images.filter((i) => i !== src))}
                  title="Remove from gallery"
                  aria-label={`Remove image ${index + 1}`}
                >
                  <AIcon name="trash" />
                </button>
              </span>
            </li>
          ))}
        </ul>
      ) : null}

      <div className="adm-gallery__drop">
        <AIcon name="upload" />
        <span>
          {busy
            ? "Uploading…"
            : canUpload
              ? "Drop photographs here, or"
              : "Add images by URL (uploading needs media permission)"}
        </span>
        {canUpload ? (
          <>
            <button
              type="button"
              className="adm-btn adm-btn--sm"
              onClick={() => input.current?.click()}
              disabled={busy}
            >
              Choose files
            </button>
            <input
              ref={input}
              id={id}
              type="file"
              accept={IMAGE_TYPES.join(",")}
              multiple
              hidden
              onChange={(event) => {
                void add([...(event.target.files ?? [])]);
                event.target.value = "";
              }}
            />
          </>
        ) : null}
      </div>
      <div className="adm-gallery__url">
        <input
          type="url"
          placeholder="…or paste an image URL"
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && url.trim()) {
              event.preventDefault();
              onChange([...images, url.trim()]);
              setUrl("");
            }
          }}
          aria-label="Image URL"
        />
        <button
          type="button"
          className="adm-btn adm-btn--sm"
          disabled={!url.trim()}
          onClick={() => {
            onChange([...images, url.trim()]);
            setUrl("");
          }}
        >
          Add
        </button>
      </div>
      <p className="adm-gallery__hint">
        {images.length} image{images.length === 1 ? "" : "s"} · drag to reorder · the first three
        are used most
      </p>
    </div>
  );
}

/* ------------------------------------------------------------- one image */
export function ImageInput({
  id,
  value,
  onChange,
}: {
  id: string;
  value: string;
  onChange: (next: string) => void;
}) {
  const canUpload = useCan("cms.media.write");
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const put = async (files: File[]) => {
    if (!files.length || !canUpload) return;
    setBusy(true);
    const [first] = await uploadAll(files.slice(0, 1), "covers");
    setBusy(false);
    if (first) {
      onChange(first);
      notify.success("Image uploaded");
    }
  };
  const drop = useDropZone((files) => void put(files));

  return (
    <div className="adm-imageinput" data-over={drop.over} {...drop.props}>
      <span className="adm-imageinput__frame">
        {value ? (
          <img src={mediaSrc(value)} alt="" />
        ) : (
          <span className="adm-imageinput__empty">
            <AIcon name="image" />
            {canUpload ? "Drop an image" : "No image"}
          </span>
        )}
      </span>
      <span className="adm-imageinput__controls">
        <input
          id={id}
          type="url"
          value={value}
          placeholder="Image URL"
          onChange={(e) => onChange(e.target.value)}
        />
        <span className="adm-actions">
          {canUpload ? (
            <>
              <button
                type="button"
                className="adm-btn adm-btn--sm"
                disabled={busy}
                onClick={() => input.current?.click()}
              >
                <AIcon name="upload" />
                {busy ? "Uploading…" : "Upload"}
              </button>
              <input
                ref={input}
                type="file"
                accept={IMAGE_TYPES.join(",")}
                hidden
                onChange={(event) => {
                  void put([...(event.target.files ?? [])]);
                  event.target.value = "";
                }}
              />
            </>
          ) : null}
          {value ? (
            <button
              type="button"
              className="adm-btn adm-btn--sm adm-btn--ghost"
              onClick={() => onChange("")}
            >
              Remove
            </button>
          ) : null}
        </span>
      </span>
    </div>
  );
}

/* ---------------------------------------------------------- string lists */
export function StringList({
  id,
  value,
  onChange,
  placeholder,
  chips,
}: {
  id: string;
  value: unknown;
  onChange: (next: string[]) => void;
  placeholder: string;
  chips?: boolean;
}) {
  const items = (Array.isArray(value) ? value : []).filter(
    (v): v is string => typeof v === "string",
  );
  const [entry, setEntry] = useState("");
  const add = () => {
    const next = entry.trim();
    if (next && !items.includes(next)) onChange([...items, next]);
    setEntry("");
  };
  return (
    <div className={`adm-strings${chips ? " adm-strings--chips" : ""}`}>
      {items.length ? (
        <ul>
          {items.map((item, index) => (
            <motion.li key={item} layout>
              {chips ? null : (
                <span className="adm-strings__no">{String(index + 1).padStart(2, "0")}</span>
              )}
              <span className="adm-strings__text">{item}</span>
              <button
                type="button"
                onClick={() => onChange(items.filter((i) => i !== item))}
                aria-label={`Remove ${item}`}
              >
                <AIcon name="close" />
              </button>
            </motion.li>
          ))}
        </ul>
      ) : null}
      <span className="adm-strings__add">
        <input
          id={id}
          type="text"
          value={entry}
          placeholder={placeholder}
          onChange={(e) => setEntry(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
        />
        <button
          type="button"
          className="adm-btn adm-btn--sm"
          onClick={add}
          disabled={!entry.trim()}
        >
          <AIcon name="plus" />
          Add
        </button>
      </span>
    </div>
  );
}

/* ------------------------------------------------------------ pair lists */
export function PairList({
  id,
  value,
  onChange,
  keys,
  labels,
}: {
  id: string;
  value: unknown;
  onChange: (next: Record<string, string>[]) => void;
  keys: [string, string];
  labels: [string, string];
}) {
  const rows = (Array.isArray(value) ? value : []).filter(
    (v): v is Record<string, string> => typeof v === "object" && v !== null,
  );
  const set = (index: number, key: string, next: string) =>
    onChange(rows.map((row, i) => (i === index ? { ...row, [key]: next } : row)));
  return (
    <div className="adm-pairs">
      {rows.map((row, index) => (
        <div key={index} className="adm-pairs__row">
          <input
            id={index === 0 ? id : undefined}
            type="text"
            value={row[keys[0]] ?? ""}
            placeholder={labels[0]}
            aria-label={`${labels[0]} ${index + 1}`}
            onChange={(e) => set(index, keys[0], e.target.value)}
          />
          <input
            type="text"
            value={row[keys[1]] ?? ""}
            placeholder={labels[1]}
            aria-label={`${labels[1]} ${index + 1}`}
            onChange={(e) => set(index, keys[1], e.target.value)}
          />
          <button
            type="button"
            className="adm-btn adm-btn--sm adm-btn--ghost adm-btn--icon"
            onClick={() => onChange(rows.filter((_, i) => i !== index))}
            aria-label={`Remove row ${index + 1}`}
          >
            <AIcon name="trash" />
          </button>
        </div>
      ))}
      <button
        type="button"
        className="adm-btn adm-btn--sm"
        onClick={() => onChange([...rows, { [keys[0]]: "", [keys[1]]: "" }])}
      >
        <AIcon name="plus" />
        Add row
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ quote */
export function QuoteInput({
  id,
  value,
  onChange,
}: {
  id: string;
  value: unknown;
  onChange: (next: Record<string, string>) => void;
}) {
  const quote = (typeof value === "object" && value !== null ? value : {}) as Record<
    string,
    string
  >;
  return (
    <div className="adm-quote">
      <textarea
        id={id}
        rows={4}
        value={quote.text ?? ""}
        placeholder="The client's own words, exactly as approved"
        onChange={(e) => onChange({ ...quote, text: e.target.value })}
      />
      <input
        type="text"
        value={quote.cite ?? ""}
        placeholder="Attribution, e.g. The owner, Gomti Nagar residence"
        aria-label="Attribution"
        onChange={(e) => onChange({ ...quote, cite: e.target.value })}
      />
    </div>
  );
}

/* ------------------------------------------------------------- 3D model */
const MODEL_WARN_MB = 30;

/**
 * Upload a GLB and preview it in the same viewer visitors will use, so the
 * editor sees exactly what will be published before switching it on.
 */
export function ModelInput({
  id,
  value,
  onChange,
}: {
  id: string;
  value: string;
  onChange: (next: string) => void;
}) {
  const canUpload = useCan("cms.media.write");
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const put = async (file: File | undefined) => {
    if (!file || !canUpload) return;
    if (!file.name.toLowerCase().endsWith(".glb")) {
      notify.error(
        "Not a GLB file",
        "Export from Blender as glTF 2.0 → Format: glTF Binary (.glb).",
      );
      return;
    }
    if (file.size > MODEL_WARN_MB * 1024 * 1024) {
      notify.error(
        `${Math.round(file.size / 1024 / 1024)} MB is heavy for phones`,
        "Try decimating the mesh or shrinking textures to 2K. Uploading anyway.",
      );
    }
    setBusy(true);
    try {
      const asset = await adminApi.media.upload(file, { folder: "models" });
      if (asset.public_url) {
        onChange(asset.public_url);
        notify.success("Model uploaded", "Names and author details inside the file were removed.");
      }
    } catch (error) {
      notify.error(
        "Could not upload the model",
        error instanceof ApiError ? error.message : undefined,
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="adm-modelinput">
      {value ? (
        <ModelViewer src={value} title="Model preview" compact />
      ) : (
        <span className="adm-modelinput__empty">
          <AIcon name="layers" />
          No model yet — export a .glb from Blender and upload it here
        </span>
      )}
      <span className="adm-modelinput__controls">
        <input
          id={id}
          type="text"
          value={value}
          placeholder="/media/public/….glb"
          onChange={(e) => onChange(e.target.value)}
        />
        {canUpload ? (
          <>
            <button
              type="button"
              className="adm-btn adm-btn--sm"
              disabled={busy}
              onClick={() => input.current?.click()}
            >
              <AIcon name="upload" />
              {busy ? "Uploading…" : value ? "Replace" : "Upload .glb"}
            </button>
            <input
              ref={input}
              type="file"
              accept=".glb,model/gltf-binary"
              hidden
              onChange={(event) => {
                void put(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
          </>
        ) : null}
        {value ? (
          <button
            type="button"
            className="adm-btn adm-btn--sm adm-btn--ghost"
            onClick={() => onChange("")}
          >
            Remove
          </button>
        ) : null}
      </span>
    </div>
  );
}
