import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { ApiError } from "@/lib/http";
import { adminApi, type MediaAsset } from "../api";
import { useCan } from "../auth";
import { mediaSrc } from "@/lib/media";

function size(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export default function MediaLibrary() {
  const queryClient = useQueryClient();
  const canWrite = useCan("cms.media.write");
  const input = useRef<HTMLInputElement>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const assets = useQuery({ queryKey: ["admin", "media"], queryFn: () => adminApi.media.list() });

  const upload = useMutation({
    mutationFn: (file: File) => adminApi.media.upload(file),
    onSuccess: () => {
      setNotice("Uploaded.");
      void queryClient.invalidateQueries({ queryKey: ["admin", "media"] });
    },
    onError: (error: unknown) =>
      setNotice(error instanceof ApiError ? error.message : "Upload failed."),
  });

  const remove = useMutation({
    mutationFn: (id: string) => adminApi.media.remove(id),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["admin", "media"] }),
  });

  return (
    <div className="adm-page">
      <header className="adm-page__head">
        <div>
          <span className="adm-eyebrow">Library</span>
          <h1 className="adm-title">Media</h1>
        </div>

        {canWrite ? (
          <>
            <input
              ref={input}
              type="file"
              hidden
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) upload.mutate(file);
                event.target.value = "";
              }}
            />
            <button
              type="button"
              className="adm-btn adm-btn--primary"
              onClick={() => input.current?.click()}
              disabled={upload.isPending}
            >
              {upload.isPending ? "Uploading…" : "Upload"}
            </button>
          </>
        ) : null}
      </header>

      {notice ? (
        <p className="adm-notice" role="status">
          {notice}
        </p>
      ) : null}
      {assets.isLoading ? <p className="adm-empty">Loading…</p> : null}
      {assets.data?.length === 0 ? <p className="adm-empty">No files yet.</p> : null}

      <div className="adm-media">
        {assets.data?.map((asset: MediaAsset) => (
          <figure key={asset.id} className="adm-media__item">
            {asset.public_url && asset.kind === "image" ? (
              <img src={mediaSrc(asset.public_url)} alt={asset.alt_text ?? ""} loading="lazy" />
            ) : (
              <div className="adm-media__file">
                {/* A protected asset has no URL at all — it is reachable only
                    through a download grant, so there is nothing to preview. */}
                <span className="adm-mono">{asset.mime_type.split("/").pop()}</span>
                {asset.is_protected ? <span className="adm-media__lock">protected</span> : null}
              </div>
            )}

            <figcaption>
              <span className="adm-media__name" title={asset.original_filename}>
                {asset.original_filename}
              </span>
              <span className="adm-mono">{size(asset.size_bytes)}</span>

              <div className="adm-media__actions">
                {asset.public_url ? (
                  <button
                    type="button"
                    className="adm-link"
                    onClick={() => {
                      void navigator.clipboard.writeText(asset.public_url ?? "");
                      setCopied(asset.id);
                      window.setTimeout(() => setCopied(null), 1500);
                    }}
                  >
                    {copied === asset.id ? "Copied" : "Copy URL"}
                  </button>
                ) : null}
                {canWrite ? (
                  <button
                    type="button"
                    className="adm-link adm-link--danger"
                    onClick={() => remove.mutate(asset.id)}
                  >
                    Delete
                  </button>
                ) : null}
              </div>
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}
