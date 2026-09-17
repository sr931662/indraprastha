import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { ApiError } from "@/lib/http";
import { adminApi, type Setting } from "../api";
import { useCan } from "../auth";

/** Site settings, grouped as the server groups them. */
export default function AdminSettings() {
  const queryClient = useQueryClient();
  const canWrite = useCan("cms.settings.write");
  const [edited, setEdited] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<string | null>(null);

  const settings = useQuery({
    queryKey: ["admin", "settings"],
    queryFn: () => adminApi.settings.list(),
  });

  const save = useMutation({
    mutationFn: ({ key, raw }: { key: string; raw: string }) => {
      // Settings hold JSON values — strings, numbers, booleans and objects.
      // Try to parse, and fall back to the literal string, so an editor typing
      // a phone number does not have to remember to wrap it in quotes.
      let value: unknown;
      try {
        value = JSON.parse(raw);
      } catch {
        value = raw;
      }
      return adminApi.settings.save(key, value);
    },
    onSuccess: (_data, { key }) => {
      setNotice("Saved.");
      setEdited((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      void queryClient.invalidateQueries({ queryKey: ["admin", "settings"] });
    },
    onError: (error: unknown) =>
      setNotice(error instanceof ApiError ? error.message : "Could not save."),
  });

  const groups = (settings.data ?? []).reduce<Record<string, Setting[]>>((acc, setting) => {
    (acc[setting.group] ??= []).push(setting);
    return acc;
  }, {});

  return (
    <div className="adm-page">
      <header className="adm-page__head">
        <div>
          <span className="adm-eyebrow">Configuration</span>
          <h1 className="adm-title">Settings</h1>
        </div>
      </header>

      {notice ? (
        <p className="adm-notice" role="status">
          {notice}
        </p>
      ) : null}
      {settings.isLoading ? <p className="adm-empty">Loading…</p> : null}

      {Object.entries(groups).map(([group, rows]) => (
        <section key={group} className="adm-section">
          <h2 className="adm-section__title">{group}</h2>
          <div className="adm-form">
            {rows.map((setting) => {
              const current =
                edited[setting.key] ??
                (typeof setting.value === "string"
                  ? setting.value
                  : JSON.stringify(setting.value));

              return (
                <div key={setting.key} className="adm-field adm-field--wide">
                  <label className="adm-field__label" htmlFor={setting.key}>
                    {setting.label || setting.key}
                    <span className="adm-field__hint"> — {setting.key}</span>
                    {setting.is_public ? <span className="adm-field__req">public</span> : null}
                  </label>

                  <div className="adm-settingrow">
                    <input
                      id={setting.key}
                      type="text"
                      value={current}
                      disabled={!canWrite}
                      onChange={(event) =>
                        setEdited((prev) => ({ ...prev, [setting.key]: event.target.value }))
                      }
                    />
                    {canWrite ? (
                      <button
                        type="button"
                        className="adm-btn"
                        disabled={edited[setting.key] === undefined || save.isPending}
                        onClick={() => save.mutate({ key: setting.key, raw: current })}
                      >
                        Save
                      </button>
                    ) : null}
                  </div>

                  {setting.description ? (
                    <span className="adm-field__hint">{setting.description}</span>
                  ) : null}
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
