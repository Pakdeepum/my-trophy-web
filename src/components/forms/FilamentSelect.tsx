"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import type { Filament } from "@/types/api";

/**
 * Filaments of one brand and product line.
 */
export interface FilamentGroup {
  label: string;
  filaments: Filament[];
}

/**
 * Filament name with its product code when known.
 */
export function FilamentOptionLabel(filament: Filament): string {
  return filament.code ? `${filament.name} (${filament.code})` : filament.name;
}

/**
 * Round color swatch of a filament.
 */
function Swatch({ hex, size }: { hex: string; size: "sm" | "md" }) {
  return (
    <span
      className={`${size === "md" ? "h-5 w-5" : "h-4 w-4"} shrink-0 rounded-full border border-zinc-400`}
      style={{ backgroundColor: hex }}
    />
  );
}

/**
 * Dropdown of catalog filaments that shows each filament's color, grouped by
 * brand and product line (a native select cannot show color swatches).
 * Closes on a pick, a click outside, or Escape.
 */
export function FilamentSelect({
  value,
  groups,
  disabled,
  unavailableLabel,
  onChange,
}: {
  value: string;
  groups: FilamentGroup[];
  disabled: boolean;
  unavailableLabel: string;
  onChange: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const selected = groups
    .flatMap((group) => group.filaments)
    .find((filament) => filament.id === value);

  // Close when the user clicks outside; state changes only in the event handler
  useEffect(() => {
    if (!open) {
      return;
    }

    /**
     * Close the list on a press outside the dropdown.
     */
    function HandlePointerDown(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    document.addEventListener("pointerdown", HandlePointerDown);

    return () => {
      document.removeEventListener("pointerdown", HandlePointerDown);
    };
  }, [open]);

  /**
   * Close the list on Escape.
   */
  function HandleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      setOpen(false);
    }
  }

  /**
   * Pick a filament and close the list.
   */
  function HandlePick(id: string) {
    onChange(id);
    setOpen(false);
  }

  return (
    <div ref={containerRef} className="relative min-w-0 flex-1" onKeyDown={HandleKeyDown}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
        className="flex w-full items-center gap-2 rounded border border-zinc-300 px-2 py-1 text-left disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900"
      >
        {selected && <Swatch hex={selected.hex} size="md" />}
        <span className="min-w-0 flex-1 truncate">
          {selected ? FilamentOptionLabel(selected) : value}
        </span>
        <span aria-hidden className="text-xs text-zinc-500">
          ▾
        </span>
      </button>

      {open && (
        <div
          id={listId}
          role="listbox"
          className="absolute z-20 mt-1 max-h-72 w-full min-w-56 overflow-auto rounded border border-zinc-300 bg-white py-1 shadow-lg dark:border-zinc-700 dark:bg-zinc-900"
        >
          {groups.map((group) => (
            <div key={group.label} role="group" aria-label={group.label}>
              <div className="px-2 pb-1 pt-2 text-xs font-semibold text-zinc-500">
                {group.label}
              </div>
              {group.filaments.map((filament) => (
                <button
                  key={filament.id}
                  type="button"
                  role="option"
                  aria-selected={filament.id === value}
                  onClick={() => HandlePick(filament.id)}
                  className={`flex w-full items-center gap-2 px-3 py-1 text-left text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800 ${
                    filament.id === value ? "bg-zinc-100 font-medium dark:bg-zinc-800" : ""
                  }`}
                >
                  <Swatch hex={filament.hex} size="sm" />
                  <span className="min-w-0 flex-1 truncate">{FilamentOptionLabel(filament)}</span>
                  {filament.available === false && (
                    <span className="text-xs text-zinc-500">{unavailableLabel}</span>
                  )}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
