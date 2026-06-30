import { create } from "zustand";

export interface DragInfo {
  sourceProvider: string;
  path: string;
  isDir: boolean;
}

interface DragState {
  /** Active internal (cross-cloud) drag payload, or null. */
  drag: DragInfo | null;
  /** Provider currently hovered as a drop target. */
  targetProvider: string | null;
  /** Whether Alt is held over the current target. */
  alt: boolean;
  /** Cursor position (for the floating badge). */
  x: number;
  y: number;

  begin: (info: DragInfo) => void;
  hover: (
    targetProvider: string | null,
    alt: boolean,
    x: number,
    y: number,
  ) => void;
  end: () => void;
}

export const useDragStore = create<DragState>((set) => ({
  drag: null,
  targetProvider: null,
  alt: false,
  x: 0,
  y: 0,
  begin: (drag) => set({ drag }),
  hover: (targetProvider, alt, x, y) => set({ targetProvider, alt, x, y }),
  end: () => set({ drag: null, targetProvider: null }),
}));

/**
 * Resolve whether a drop is a MOVE or a COPY.
 *
 * - Same provider:  default MOVE, Alt = COPY
 * - Cross provider: default COPY, Alt = MOVE
 */
export function resolveIsMove(sameProvider: boolean, alt: boolean): boolean {
  return sameProvider ? !alt : alt;
}
