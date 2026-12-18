/**
 * Dashboard grid.
 *
 * Pointer drag and resize run through dnd-kit sensors; the keyboard path is
 * first-class rather than an afterthought, which is the whole justification for
 * not using react-grid-layout. Every move and resize is announced through a
 * live region, so the layout is operable without sight of it.
 *
 * All layout maths lives in gridEngine.ts and is unit-tested; this file is the
 * React and input binding only.
 */

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { DndContext, PointerSensor, useDraggable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { Panel } from "./Panel";
import { useDashboard } from "../data/dashboardsStore";
import { useUi } from "../../../app/uiStore";
import {
  autoFit,
  boxStyle,
  COLUMNS,
  deltaToGrid,
  GAP,
  gridHeight,
  moveBy,
  reflow,
  resizeBy,
  ROW_HEIGHT,
  type Box,
} from "../domain/gridEngine";
import { readableMin, type PanelSpec } from "../domain/panelSpec";

const NARROW = 640;
// Space below the grid that isn't a panel — the footer's own text plus the
// page's bottom padding — reserved so "fits the page" doesn't just hide the
// footer under the last row instead of hiding the scrollbar.
const BELOW_GRID_RESERVE = 96;

function DragHandle({ id }: { id: string }) {
  const { attributes, listeners, setNodeRef } = useDraggable({ id });
  return (
    <button
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      type="button"
      aria-label="Drag to move panel"
      title="Drag to move · or focus the panel and press Space"
      className="cursor-grab touch-none rounded p-1 text-muted hover:text-ink active:cursor-grabbing"
    >
      <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" fill="currentColor">
        <circle cx="3" cy="2" r="1" />
        <circle cx="9" cy="2" r="1" />
        <circle cx="3" cy="6" r="1" />
        <circle cx="9" cy="6" r="1" />
        <circle cx="3" cy="10" r="1" />
        <circle cx="9" cy="10" r="1" />
      </svg>
    </button>
  );
}

interface FrameProps {
  spec: PanelSpec;
  box: Box;
  width: number;
  columns: number;
  interactive: boolean;
  lifted: boolean;
  onKey: (event: React.KeyboardEvent) => void;
  onResizeStart: (event: React.PointerEvent) => void;
  onEdit: () => void;
  onRemove: () => void;
  onDuplicate: () => void;
}

function Frame({
  spec,
  box,
  width,
  columns,
  interactive,
  lifted,
  onKey,
  onResizeStart,
  onEdit,
  onRemove,
  onDuplicate,
}: FrameProps) {
  const geometry = boxStyle(box, width, columns);

  return (
    <div
      style={{ position: "absolute", ...geometry, transition: lifted ? "none" : "left var(--motion-base) var(--ease-out), top var(--motion-base) var(--ease-out)" }}
      tabIndex={0}
      role="group"
      aria-label={`${spec.title}, row ${box.y + 1}, column ${box.x + 1}, ${box.w} by ${box.h}${lifted ? ", lifted" : ""}`}
      onKeyDown={onKey}
      className={
        "group outline-none" +
        (lifted ? " ring-2 ring-accent ring-offset-2 ring-offset-canvas rounded-[var(--radius-panel)]" : "")
      }
    >
      <Panel
        spec={spec}
        fill
        actions={
          <div className="flex items-center gap-0.5 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
            <button type="button" onClick={onEdit} aria-label={`Edit ${spec.title}`} className="rounded p-1 text-muted hover:text-ink">
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
                <path d="M8.2 1.8l2 2L4 10H2V8z" />
              </svg>
            </button>
            <button type="button" onClick={onDuplicate} aria-label={`Duplicate ${spec.title}`} className="rounded p-1 text-muted hover:text-ink">
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
                <rect x="1.5" y="1.5" width="6" height="6" rx="1" />
                <rect x="4.5" y="4.5" width="6" height="6" rx="1" />
              </svg>
            </button>
            <button type="button" onClick={onRemove} aria-label={`Delete ${spec.title}`} className="rounded p-1 text-muted hover:text-crit-ink">
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
                <path d="M2.5 3.5h7M4.8 3.5V2.2h2.4v1.3M3.6 3.5l.5 6.3h3.8l.5-6.3" />
              </svg>
            </button>
            {interactive && <DragHandle id={spec.id} />}
          </div>
        }
      />

      {interactive && (
        <span
          onPointerDown={onResizeStart}
          role="presentation"
          title="Drag to resize · or press Shift with the arrow keys"
          className="absolute right-0.5 bottom-0.5 h-4 w-4 cursor-se-resize touch-none opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100"
        >
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="var(--color-muted)" strokeWidth="1.2">
            <path d="M15 9L9 15M15 13l-2 2" />
          </svg>
        </span>
      )}

      {lifted && (
        <span className="absolute -top-6 left-0 rounded bg-accent px-2 py-0.5 font-mono text-[12px] text-accent-ink">
          arrows move · shift+arrows resize · space to drop
        </span>
      )}
    </div>
  );
}

export function DashboardGrid() {
  const panels = useDashboard((s) => s.dashboard.panels);
  const setLayouts = useDashboard((s) => s.setLayouts);
  const setEditing = useDashboard((s) => s.setEditing);
  const removePanel = useDashboard((s) => s.removePanel);
  const duplicatePanel = useDashboard((s) => s.duplicatePanel);
  const autoFitRequest = useUi((s) => s.autoFitRequest);

  const hostRef = useRef<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(1200);
  const [liftedId, setLiftedId] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const resizing = useRef<{ id: string; startX: number; startY: number } | null>(null);

  useLayoutEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const observer = new ResizeObserver(([entry]) => entry && setWidth(entry.contentRect.width));
    observer.observe(host);
    setWidth(host.clientWidth);
    return () => observer.disconnect();
  }, []);

  const narrow = width > 0 && width < NARROW;
  const columns = narrow ? 4 : COLUMNS;
  const stored: Box[] = panels.map((p) => ({ id: p.id, ...p.layout }));
  // Below the tablet breakpoint the dashboard reflows to one column in reading
  // order rather than shrinking panels into illegibility. The stored layout is
  // untouched, so going back to a wide screen restores it exactly.
  const boxes = narrow ? reflow(stored, columns) : stored;

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));

  const commit = useCallback(
    (next: Box[], message: string) => {
      setLayouts(next);
      setAnnouncement(message);
    },
    [setLayouts],
  );

  const performAutoFit = useCallback(() => {
    const host = hostRef.current;
    if (!host || narrow) return; // narrow is already one column in reading order — nothing to pack

    const top = host.getBoundingClientRect().top;
    const availablePx = Math.max(window.innerHeight - top - BELOW_GRID_RESERVE, ROW_HEIGHT * 2);
    const availableRows = (availablePx + GAP) / (ROW_HEIGHT + GAP);

    const minSize = (id: string) => {
      const spec = panels.find((p) => p.id === id);
      return spec ? readableMin(spec.viz) : { w: 2, h: 3 };
    };

    const next = autoFit(stored, minSize, availableRows, columns);
    commit(next, `Auto-fit: arranged ${next.length} panel${next.length === 1 ? "" : "s"} to fit the page`);
  }, [narrow, stored, panels, columns, commit]);

  // A command-palette or toolbar request to auto-fit — the grid is the only
  // place that knows the viewport, so it owns running the fit; everywhere
  // else just asks for one.
  const performAutoFitRef = useRef(performAutoFit);
  performAutoFitRef.current = performAutoFit;
  useEffect(() => {
    if (autoFitRequest > 0) performAutoFitRef.current();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoFitRequest]);

  const onDragEnd = (event: DragEndEvent) => {
    const id = String(event.active.id);
    const { dx, dy } = deltaToGrid(event.delta.x, event.delta.y, width, columns);
    if (dx === 0 && dy === 0) return;
    const next = moveBy(stored, id, dx, dy, columns);
    const moved = next.find((b) => b.id === id);
    commit(next, `Moved to row ${(moved?.y ?? 0) + 1}, column ${(moved?.x ?? 0) + 1}`);
  };

  // Pointer resize is deliberately not a dnd-kit draggable: it needs live
  // feedback on every move, not a single delta at the end.
  const onResizeStart = (id: string) => (event: React.PointerEvent) => {
    event.preventDefault();
    (event.target as Element).setPointerCapture?.(event.pointerId);
    resizing.current = { id, startX: event.clientX, startY: event.clientY };
  };

  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      const state = resizing.current;
      if (!state) return;
      const { dx, dy } = deltaToGrid(event.clientX - state.startX, event.clientY - state.startY, width, columns);
      if (dx === 0 && dy === 0) return;
      resizing.current = { ...state, startX: event.clientX, startY: event.clientY };
      const next = resizeBy(stored, state.id, dx, dy, columns);
      setLayouts(next);
    };
    const onUp = () => {
      if (resizing.current) setAnnouncement("Resized");
      resizing.current = null;
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [stored, width, columns, setLayouts]);

  const onKey = (id: string) => (event: React.KeyboardEvent) => {
    if (narrow) return;

    if (event.key === " " || event.key === "Spacebar") {
      event.preventDefault();
      setLiftedId((current) => {
        const next = current === id ? null : id;
        setAnnouncement(next ? "Lifted. Arrows move, shift and arrows resize, space to drop." : "Dropped.");
        return next;
      });
      return;
    }

    if (event.key === "Escape" && liftedId === id) {
      event.preventDefault();
      setLiftedId(null);
      setAnnouncement("Cancelled.");
      return;
    }

    if (liftedId !== id) return;

    const step: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    };
    const delta = step[event.key];
    if (!delta) return;
    event.preventDefault();

    const [dx, dy] = delta;
    if (event.shiftKey) {
      const next = resizeBy(stored, id, dx, dy, columns);
      const box = next.find((b) => b.id === id);
      commit(next, `Resized to ${box?.w} by ${box?.h}`);
    } else {
      const next = moveBy(stored, id, dx, dy, columns);
      const box = next.find((b) => b.id === id);
      commit(next, `Moved to row ${(box?.y ?? 0) + 1}, column ${(box?.x ?? 0) + 1}`);
    }
  };

  return (
    <>
      <div aria-live="polite" className="sr-only">
        {announcement}
      </div>

      {!narrow && (
        <div className="mb-3 flex justify-end">
          <button
            type="button"
            onClick={performAutoFit}
            title="Rearrange every panel to remove scrolling, without shrinking any past a readable size"
            className="min-h-[36px] rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 text-[13px] text-ink hover:bg-sunken"
          >
            Auto-fit panels
          </button>
        </div>
      )}

      <DndContext sensors={sensors} onDragEnd={onDragEnd}>
        <div ref={hostRef} className="relative w-full" style={{ height: gridHeight(boxes) }}>
          {panels.map((spec) => {
            const box = boxes.find((b) => b.id === spec.id);
            if (!box) return null;
            return (
              <Frame
                key={spec.id}
                spec={spec}
                box={box}
                width={width}
                columns={columns}
                interactive={!narrow}
                lifted={liftedId === spec.id}
                onKey={onKey(spec.id)}
                onResizeStart={onResizeStart(spec.id)}
                onEdit={() => setEditing(spec.id)}
                onRemove={() => removePanel(spec.id)}
                onDuplicate={() => duplicatePanel(spec.id)}
              />
            );
          })}
        </div>
      </DndContext>

      {narrow && (
        <p className="mt-3 text-[12px] text-muted">
          Narrow screen: panels are stacked in reading order and the saved layout is left untouched.
        </p>
      )}
    </>
  );
}
