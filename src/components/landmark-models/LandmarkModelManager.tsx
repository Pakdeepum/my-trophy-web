"use client";

import { useEffect, useState } from "react";
import { ErrorNotice } from "@/components/common/ErrorNotice";
import { LoadingIndicator } from "@/components/common/LoadingIndicator";
import { useWording } from "@/components/wording/WordingProvider";
import { DeleteLandmarkModel, ListLandmarkModels } from "@/lib/apiClient";
import { GetErrorWordingKey } from "@/lib/errorWording";
import { FormatCount } from "@/lib/format";
import type { LandmarkModelRecord } from "@/types/api";
import { LandmarkModelForm } from "./LandmarkModelForm";

type ListState =
  | { status: "loading" }
  | { status: "error"; errorKey: string }
  | { status: "ready"; records: LandmarkModelRecord[] };

/**
 * What the page shows: the list, the form for a new model, or the form for
 * one model.
 */
type View = { kind: "list" } | { kind: "new" } | { kind: "edit"; record: LandmarkModelRecord };

/**
 * The landmark models page: the list of uploaded models with edit and
 * delete, and the form to add or edit one.
 */
export function LandmarkModelManager() {
  const { T, language } = useWording();
  const [listState, setListState] = useState<ListState>({ status: "loading" });
  const [reloadKey, setReloadKey] = useState(0);
  const [view, setView] = useState<View>({ kind: "list" });
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [actionErrorKey, setActionErrorKey] = useState<string | null>(null);

  // Fetch the models; state is set only in promise callbacks
  useEffect(() => {
    let cancelled = false;

    ListLandmarkModels().then(
      (records) => {
        if (!cancelled) {
          setListState({ status: "ready", records });
        }
      },
      (error: unknown) => {
        if (!cancelled) {
          setListState({ status: "error", errorKey: GetErrorWordingKey(error) });
        }
      },
    );

    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  /**
   * Load the list again.
   */
  function Reload() {
    setListState({ status: "loading" });
    setReloadKey((key) => key + 1);
  }

  /**
   * Back to the list after a save, with the list loaded again.
   */
  function HandleSaved() {
    setView({ kind: "list" });
    Reload();
  }

  /**
   * Delete a model and its file after a confirmation.
   */
  async function HandleDelete(record: LandmarkModelRecord) {
    if (!window.confirm(`${T("landmarkModels.deleteConfirm")}\n${record.name}`)) {
      return;
    }

    setDeletingId(record.id);
    setActionErrorKey(null);

    try {
      await DeleteLandmarkModel(record.id);
      setDeletingId(null);
      Reload();
    } catch (error) {
      setDeletingId(null);
      setActionErrorKey(GetErrorWordingKey(error));
    }
  }

  if (view.kind !== "list") {
    const record = view.kind === "edit" ? view.record : null;

    return (
      <LandmarkModelForm
        key={record ? `${record.id}|${record.updatedAt}` : "new"}
        record={record}
        OnSaved={HandleSaved}
        OnCancel={() => setView({ kind: "list" })}
      />
    );
  }

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">{T("landmarkModels.title")}</h1>
          <p className="text-sm text-zinc-500">{T("landmarkModels.intro")}</p>
        </div>
        <button
          type="button"
          onClick={() => setView({ kind: "new" })}
          className="rounded bg-zinc-900 px-4 py-2 text-white dark:bg-zinc-100 dark:text-zinc-900"
        >
          {T("landmarkModels.new")}
        </button>
      </div>

      {actionErrorKey && <ErrorNotice wordingKey={actionErrorKey} />}

      {listState.status === "loading" && <LoadingIndicator />}

      {listState.status === "error" && (
        <ErrorNotice wordingKey={listState.errorKey} onRetry={Reload} />
      )}

      {listState.status === "ready" && listState.records.length === 0 && (
        <p className="text-zinc-500">{T("landmarkModels.empty")}</p>
      )}

      {listState.status === "ready" && listState.records.length > 0 && (
        <ul className="divide-y divide-zinc-200 rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
          {listState.records.map((record) => (
            <li key={record.id} className="flex flex-wrap items-center justify-between gap-3 p-3">
              <div className="flex flex-col gap-1">
                <span className="font-medium">
                  {record.name}
                  {record.wikidata && (
                    <span className="text-sm text-zinc-500"> ({record.wikidata})</span>
                  )}
                </span>
                <span className="flex flex-wrap gap-4 text-sm text-zinc-500">
                  <span>
                    {record.osmId
                      ? `${T("landmarkModels.list.building")} ${record.osmId}`
                      : `${T("landmarkModels.list.point")} ${record.point[1].toFixed(6)}, ${record.point[0].toFixed(6)}`}
                  </span>
                  <span>
                    {T("landmarkModels.list.rotation")} {record.rotationDeg}°
                  </span>
                  <span>
                    {T("landmarkModels.list.file")} {record.file.originalName} ·{" "}
                    {FormatCount(record.file.triangleCount, language)}{" "}
                    {T("landmarkModels.list.triangles")}
                  </span>
                </span>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setView({ kind: "edit", record })}
                  disabled={deletingId !== null}
                  className="rounded border border-zinc-300 px-3 py-1 text-sm disabled:opacity-50 dark:border-zinc-700"
                >
                  {T("landmarkModels.edit")}
                </button>
                <button
                  type="button"
                  onClick={() => HandleDelete(record)}
                  disabled={deletingId !== null}
                  className="rounded border border-red-300 px-3 py-1 text-sm text-red-700 disabled:opacity-50 dark:border-red-800 dark:text-red-300"
                >
                  {T("landmarkModels.delete")}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
