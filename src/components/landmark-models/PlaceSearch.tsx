"use client";

import { useState, type KeyboardEvent } from "react";
import { useWording } from "@/components/wording/WordingProvider";
import { SearchPlaces } from "@/lib/apiClient";
import { placeSearchLimits, type PlaceSearchResult } from "@/types/api";

type SearchState =
  | { status: "idle" }
  | { status: "searching" }
  | { status: "done"; results: PlaceSearchResult[] }
  | { status: "failed" };

/**
 * Search a place by name or Wikidata QID. Picking a result hands it to the
 * parent (which sets the QID and flies the map to it). It sits inside the
 * model form, so it is not a form itself (a form cannot hold a form):
 * Enter in the box searches instead of submitting the model form.
 */
export function PlaceSearch({ OnPick }: { OnPick: (result: PlaceSearchResult) => void }) {
  const { T, language } = useWording();
  const [query, setQuery] = useState("");
  const [searchState, setSearchState] = useState<SearchState>({ status: "idle" });

  /**
   * Ask the backend (Wikidata) in the current UI language.
   */
  async function Search() {
    if (
      searchState.status === "searching" ||
      query.trim().length < placeSearchLimits.minQueryLength
    ) {
      return;
    }

    setSearchState({ status: "searching" });

    try {
      setSearchState({ status: "done", results: await SearchPlaces(query, language) });
    } catch {
      setSearchState({ status: "failed" });
    }
  }

  /**
   * Enter searches; it must not submit the model form around this box.
   */
  function HandleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      void Search();
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex flex-1 flex-col gap-1">
          <span className="text-sm font-medium">{T("landmarkModels.search.label")}</span>
          <input
            type="search"
            value={query}
            maxLength={placeSearchLimits.maxQueryLength}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={HandleKeyDown}
            className="rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
          />
        </label>
        <button
          type="button"
          onClick={() => void Search()}
          disabled={
            searchState.status === "searching" ||
            query.trim().length < placeSearchLimits.minQueryLength
          }
          className="rounded border border-zinc-300 px-4 py-2 disabled:opacity-50 dark:border-zinc-700"
        >
          {searchState.status === "searching"
            ? T("landmarkModels.search.searching")
            : T("landmarkModels.search.submit")}
        </button>
      </div>

      {searchState.status === "failed" && (
        <p className="text-sm text-red-700 dark:text-red-300">{T("landmarkModels.search.failed")}</p>
      )}
      {searchState.status === "done" && searchState.results.length === 0 && (
        <p className="text-sm text-zinc-500">{T("landmarkModels.search.none")}</p>
      )}
      {searchState.status === "done" && searchState.results.length > 0 && (
        <ul className="flex flex-col divide-y divide-zinc-200 rounded border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
          {searchState.results.map((result) => (
            <li key={result.wikidata}>
              <button
                type="button"
                onClick={() => OnPick(result)}
                className="flex w-full flex-col items-start px-3 py-2 text-left hover:bg-zinc-50 dark:hover:bg-zinc-900"
              >
                <span className="font-medium">
                  {result.label} <span className="text-sm text-zinc-500">({result.wikidata})</span>
                </span>
                {result.description && (
                  <span className="text-sm text-zinc-500">{result.description}</span>
                )}
                {!result.point && (
                  <span className="text-sm text-amber-700 dark:text-amber-300">
                    {T("landmarkModels.search.noPoint")}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
