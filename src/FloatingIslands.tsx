import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  ChevronRight,
  ClipboardCheck,
  Command,
  Eye,
  FlipHorizontal2,
  FlipVertical2,
  Grid3x3,
  Layers,
  Maximize2,
  Minimize2,
  PaintBucket,
  Palette,
  PenTool,
  Plus,
  PlusCircle,
  Redo2,
  RotateCcw,
  Settings,
  SlidersHorizontal,
  Trash2,
  Type,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  BrushMode,
  KnitDocument,
  Lang,
  StitchInfo,
  ToolType,
  ViewMode,
} from './core';
import { DEFAULT_PALETTE, tFor } from './core';
import { YARN_LETTERS, analyzePattern, contrastInk } from './knitEngine';
import { Button, FN_PRIMARY_CLASS, FN_SOFT_CLASS, ListRowButton, SegmentedControl, ToggleButton, cn, type UiFn } from './ui';

/* ==========================================================================
   Knit Workshop — Responsive Touch Studio
   - Phone (< 768px): 4 Streamlined Floating Islands + 1-Tap Undo/Redo Capsule
   - Tablet (768px–1023px): Docked Left & Right Compact Studio Rails
   - Shared Swipe-Dismissible Bottom Sheet (< sm) / Side Sheet (sm+)
   ========================================================================== */

export type IslandId =
  | 'tools'
  | 'stitches'
  | 'yarn'
  | 'history'
  | 'viewZoom'
  | 'inspector';

export type SheetId = 'stitches' | 'yarn';

interface IslandPos {
  x: number;
  y: number;
}

const STORAGE_KEY = 'kw-mobile-islands-v3';
const BTN_W = 50;
const BTN_H = 50;
const HISTORY_W = 92;
const BTN_GAP = 10;
const EDGE_SAFE_X = 16; // Keep clear of iOS / Android system edge-swipe back zone

function getIslandWidth(id: IslandId): number {
  return id === 'history' ? HISTORY_W : BTN_W;
}

function getSafeViewportBounds(id: IslandId, vw: number, vh: number) {
  const w = getIslandWidth(id);
  const minX = EDGE_SAFE_X;
  const maxX = Math.max(minX, vw - w - EDGE_SAFE_X);
  const minY = 60;
  const bottomBarH = vw < 768 ? 74 : 12;
  const maxY = Math.max(minY, vh - bottomBarH - BTN_H - 8);
  return { minX, maxX, minY, maxY };
}

function clampPos(id: IslandId, pos: IslandPos, vw: number, vh: number): IslandPos {
  const { minX, maxX, minY, maxY } = getSafeViewportBounds(id, vw, vh);
  return {
    x: Math.round(Math.max(minX, Math.min(maxX, pos.x))),
    y: Math.round(Math.max(minY, Math.min(maxY, pos.y))),
  };
}

function islandsOverlap(aId: IslandId, a: IslandPos, bId: IslandId, b: IslandPos): boolean {
  const aw = getIslandWidth(aId);
  const bw = getIslandWidth(bId);
  return a.x < b.x + bw + 4 && a.x + aw + 4 > b.x && a.y < b.y + BTN_H + 4 && a.y + BTN_H + 4 > b.y;
}

function buildDefaultPositions(vw: number, vh: number): Record<IslandId, IslandPos> {
  const leftBounds = getSafeViewportBounds('tools', vw, vh);
  const rightBtnBounds = getSafeViewportBounds('inspector', vw, vh);
  const rightHistBounds = getSafeViewportBounds('history', vw, vh);
  const availH = leftBounds.maxY - leftBounds.minY;
  const step = Math.min(BTN_H + BTN_GAP, Math.max(BTN_H + 4, Math.floor(availH / 2)));

  // If viewport is too short for 3 stacked rows without overlapping, fan islands cleanly horizontally at bottom corners
  if (availH < BTN_H * 2 + 8) {
    const hGap = 6;
    const bottomY = leftBounds.maxY;
    const upperY = Math.max(leftBounds.minY, bottomY - BTN_H - 6);
    const useSingleRow = availH < BTN_H + 6;
    if (useSingleRow) {
      return {
        tools: clampPos('tools', { x: EDGE_SAFE_X, y: bottomY }, vw, vh),
        stitches: clampPos('stitches', { x: EDGE_SAFE_X + BTN_W + hGap, y: bottomY }, vw, vh),
        yarn: clampPos('yarn', { x: EDGE_SAFE_X + (BTN_W + hGap) * 2, y: bottomY }, vw, vh),
        inspector: clampPos('inspector', { x: rightBtnBounds.maxX, y: bottomY }, vw, vh),
        viewZoom: clampPos('viewZoom', { x: rightBtnBounds.maxX - BTN_W - hGap, y: bottomY }, vw, vh),
        history: clampPos('history', { x: rightHistBounds.maxX, y: Math.max(leftBounds.minY, bottomY - BTN_H - 4) }, vw, vh),
      };
    }
    return {
      tools: clampPos('tools', { x: EDGE_SAFE_X, y: upperY }, vw, vh),
      stitches: clampPos('stitches', { x: EDGE_SAFE_X, y: bottomY }, vw, vh),
      yarn: clampPos('yarn', { x: EDGE_SAFE_X + BTN_W + hGap, y: bottomY }, vw, vh),
      history: clampPos('history', { x: rightHistBounds.maxX, y: upperY }, vw, vh),
      viewZoom: clampPos('viewZoom', { x: rightBtnBounds.maxX - BTN_W - hGap, y: bottomY }, vw, vh),
      inspector: clampPos('inspector', { x: rightBtnBounds.maxX, y: bottomY }, vw, vh),
    };
  }

  const row2 = Math.max(leftBounds.minY, leftBounds.maxY);
  const row1 = Math.max(leftBounds.minY, row2 - step);
  const row0 = Math.max(leftBounds.minY, row1 - step);

  return {
    tools: clampPos('tools', { x: leftBounds.minX, y: row0 }, vw, vh),
    stitches: clampPos('stitches', { x: leftBounds.minX, y: row1 }, vw, vh),
    yarn: clampPos('yarn', { x: leftBounds.minX, y: row2 }, vw, vh),
    history: clampPos('history', { x: rightHistBounds.maxX, y: row0 }, vw, vh),
    viewZoom: clampPos('viewZoom', { x: rightBtnBounds.maxX, y: row1 }, vw, vh),
    inspector: clampPos('inspector', { x: rightBtnBounds.maxX, y: row2 }, vw, vh),
  };
}

function deOverlapPositions(
  candidate: Record<IslandId, IslandPos>,
  vw: number,
  vh: number
): Record<IslandId, IslandPos> {
  const defaults = buildDefaultPositions(vw, vh);
  const ids: IslandId[] = ['tools', 'stitches', 'yarn', 'history', 'viewZoom', 'inspector'];
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      if (islandsOverlap(ids[i], candidate[ids[i]], ids[j], candidate[ids[j]])) {
        return defaults;
      }
    }
  }
  return candidate;
}

function loadSavedPositions(vw: number, vh: number): Record<IslandId, IslandPos> {
  const defaults = buildDefaultPositions(vw, vh);
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<Record<IslandId, IslandPos>>;
    const merged = { ...defaults };
    (Object.keys(defaults) as IslandId[]).forEach((id) => {
      const p = parsed[id];
      if (p && typeof p.x === 'number' && typeof p.y === 'number' && Number.isFinite(p.x) && Number.isFinite(p.y)) {
        merged[id] = clampPos(id, p, vw, vh);
      }
    });
    return deOverlapPositions(merged, vw, vh);
  } catch {
    return defaults;
  }
}

export interface MobileFloatingStudioProps {
  doc: KnitDocument;
  onChangeDoc: (next: KnitDocument) => void;
  pushUndo: (d: KnitDocument) => void;
  lang: Lang;
  zenMode: boolean;
  onToggleZen: () => void;
  stylusOnly: boolean;
  onToggleStylusOnly: () => void;
  toolButtons: Array<{ id: ToolType; icon: React.ComponentType<{ className?: string }>; label: string; keyHint: string }>;
  effectiveTool: ToolType;
  setTool: (t: ToolType) => void;
  allStitches: StitchInfo[];
  curSym: number;
  setCurSym: (idx: number) => void;
  onSelectToolAfterStitchOrYarn: () => void;
  curYarn: number;
  setCurYarn: (idx: number) => void;
  yarnStats: Array<{ count: number; pct: number; meters: number; grams: number }>;
  showYarnLetters: boolean;
  onToggleYarnLetters: () => void;
  brushMode: BrushMode;
  setBrushMode: (m: BrushMode) => void;
  symX: boolean;
  onToggleSymX: () => void;
  symY: boolean;
  onToggleSymY: () => void;
  highlightYarn: number | null;
  setHighlightYarn: React.Dispatch<React.SetStateAction<number | null>>;
  highlightSym: number | null;
  setHighlightSym: React.Dispatch<React.SetStateAction<number | null>>;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  zoom: number;
  setZoom: React.Dispatch<React.SetStateAction<number>>;
  computeFitZoom: () => number;
  view: ViewMode;
  setView: (v: ViewMode) => void;
  analysis: ReturnType<typeof analyzePattern>;
  inspectorOpen: boolean;
  onOpenInspector: () => void;
  onOpenCustomStitch: () => void;
  onOpenCommandPalette: () => void;
  onOpenFills?: () => void;
  onOpenCanvasDrawer?: () => void;
  setStatusMsg: (msg: string) => void;
  activeSheet: SheetId | null;
  setActiveSheet: React.Dispatch<React.SetStateAction<SheetId | null>>;
}

export const TouchStudioSheet: React.FC<
  Pick<
    MobileFloatingStudioProps,
    | 'doc'
    | 'onChangeDoc'
    | 'pushUndo'
    | 'lang'
    | 'allStitches'
    | 'curSym'
    | 'setCurSym'
    | 'onSelectToolAfterStitchOrYarn'
    | 'curYarn'
    | 'setCurYarn'
    | 'yarnStats'
    | 'showYarnLetters'
    | 'onToggleYarnLetters'
    | 'onOpenCustomStitch'
  > & {
    sheet: SheetId | null;
    onClose: () => void;
  }
> = ({
  sheet,
  onClose,
  doc,
  onChangeDoc,
  pushUndo,
  lang,
  allStitches,
  curSym,
  setCurSym,
  onSelectToolAfterStitchOrYarn,
  curYarn,
  setCurYarn,
  yarnStats,
  showYarnLetters,
  onToggleYarnLetters,
  onOpenCustomStitch,
}) => {
  const t = tFor(lang);
  const [dragY, setDragY] = useState(0);
  const dragStartYRef = useRef<number | null>(null);
  const dragStartTimeRef = useRef<number>(0);

  useEffect(() => {
    setDragY(0);
    dragStartYRef.current = null;
  }, [sheet]);

  useEffect(() => {
    if (!sheet) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sheet, onClose]);

  if (!sheet) return null;

  const sheetTitle = sheet === 'stitches' ? t.panels.symbols : t.panels.yarns;

  const onSwipeDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (window.innerWidth >= 640) return;
    if ((e.target as HTMLElement).closest('button')) return;
    dragStartYRef.current = e.clientY;
    dragStartTimeRef.current = performance.now();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore synthetic pointer errors
    }
  };

  const onSwipeMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartYRef.current === null) return;
    const dy = Math.max(0, e.clientY - dragStartYRef.current);
    setDragY(dy);
  };

  const onSwipeEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartYRef.current === null) return;
    const dy = Math.max(0, e.clientY - dragStartYRef.current);
    const dt = Math.max(1, performance.now() - dragStartTimeRef.current);
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
    dragStartYRef.current = null;
    if (dy > 85 || (dy > 32 && dy / dt > 0.45)) {
      setDragY(0);
      onClose();
    } else {
      setDragY(0);
    }
  };

  return (
    <div className="lg:hidden">
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 z-40 bg-black/45 backdrop-blur-[2px]"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={sheetTitle}
        style={
          dragY > 0
            ? { transform: `translateY(${dragY}px)`, transition: 'none' }
            : { transition: 'transform 180ms cubic-bezier(0.16, 1, 0.3, 1)' }
        }
        className="fixed inset-x-0 bottom-0 sm:inset-y-0 sm:left-auto sm:right-0 sm:w-full sm:max-w-md z-[var(--kw-z-modal)] border-0 bg-surface rounded-t-kw-lg sm:rounded-none sm:rounded-l-kw-lg shadow-[var(--kw-island-light),var(--kw-shadow-lg)] flex flex-col max-h-[82dvh] sm:max-h-none pb-safe"
      >
        {/* Swipe-Dismissible Grab Handle & Header (< sm) */}
        <div
          onPointerDown={onSwipeDown}
          onPointerMove={onSwipeMove}
          onPointerUp={onSwipeEnd}
          onPointerCancel={onSwipeEnd}
          className="shrink-0 touch-none sm:touch-auto select-none"
        >
          <div className="sm:hidden pt-2.5 pb-1 flex justify-center cursor-grab active:cursor-grabbing">
            <span className="w-10 h-1.5 rounded-full bg-ink-muted/35" aria-hidden="true" />
          </div>

          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <h2 className="font-display text-sm font-semibold text-ink truncate">{sheetTitle}</h2>
            <Button variant="ghost" size="sm" onClick={onClose} className="min-h-[38px]">
              <X className="w-4 h-4" />
              <span>{lang === 'hu' ? 'Bezárás' : 'Close'}</span>
            </Button>
          </div>
        </div>

        {/* SHEET 1: STITCH SYMBOLS (1-Column Vertical List [Label] [Glyph], NO yo/kfb codes) */}
        {sheet === 'stitches' && (
          <>
            <div className="flex-1 min-h-0 overflow-y-auto px-3.5 pb-3 space-y-2">
              <p className="text-xs text-ink-muted leading-snug text-right">
                {lang === 'hu'
                  ? 'Ha csak színt festesz, sima szem lesz.'
                  : 'Color-only cells represent plain knit.'}
              </p>
              <div className="flex flex-col gap-1">
                {allStitches.map((st) => {
                  const active = curSym === st.idx;
                  const shortTitle = (lang === 'hu' ? st.titleHu : st.titleEn).split('(')[0].trim();
                  return (
                    <button
                      key={`sh-sym-${st.idx}`}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setCurSym(st.idx);
                        onSelectToolAfterStitchOrYarn();
                        onClose();
                      }}
                      className={cn(
                        'w-full flex items-center justify-end gap-3 min-h-[44px] rounded-kw-sm border-0 px-3 py-1.5 text-right cursor-pointer transition-colors',
                        active
                          ? 'bg-surface-hover text-ink font-semibold shadow-[var(--kw-btn-shadow)]'
                          : 'bg-surface-recessed/80 text-ink-secondary hover:bg-surface-hover hover:text-ink'
                      )}
                    >
                      <span className="min-w-0 flex-1 text-[13px] truncate text-right">{shortTitle}</span>
                      <span
                        className={cn(
                          'w-7 h-7 rounded-[4px] flex items-center justify-center font-semibold text-sm shrink-0',
                          active ? 'bg-fn-draw text-fn-draw-fg' : 'bg-surface text-ink'
                        )}
                      >
                        {st.glyph}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="shrink-0 bg-surface px-3.5 pt-2 pb-3">
              <ListRowButton
                density="touch"
                fn="draw"
                onClick={() => {
                  onClose();
                  onOpenCustomStitch();
                }}
                className="justify-between font-semibold"
              >
                <ArrowUpRight className="w-4 h-4 shrink-0 text-ink-muted" />
                <span className="flex items-center gap-2 min-w-0">
                  <span className="truncate">{t.panels.addCustomStitch}</span>
                  <PlusCircle className="w-4 h-4 shrink-0 text-fn-draw-ink" />
                </span>
              </ListRowButton>
            </div>
          </>
        )}

        {/* SHEET 2: YARN PALETTE AND A/B LETTERS */}
        {sheet === 'yarn' && (
          <div className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-3">
            <p className="text-xs text-ink-muted leading-snug">
              {lang === 'hu'
                ? 'Válaszd ki az aktív fonalat a rajzoláshoz, vagy koppints a jobb oldali színnégyzetre a módosításhoz.'
                : 'Tap a yarn to paint with it, or tap its color square on the right to change its shade.'}
            </p>
            <div className="flex items-center justify-between gap-2 pb-1">
              <Button
                variant={showYarnLetters ? 'primary' : 'secondary'}
                size="sm"
                fn="canvas"
                aria-pressed={showYarnLetters}
                onClick={onToggleYarnLetters}
                className="min-h-[44px]"
              >
                <span className="font-mono font-semibold text-xs">A/B</span>
                <span>{lang === 'hu' ? 'Fonalbetűk a rácson' : 'Yarn letters on grid'}</span>
              </Button>
              {doc.pal.length < 12 && (
                <Button
                  variant="secondary"
                  size="sm"
                  fn="draw"
                  onClick={() => {
                    pushUndo(doc);
                    const nextCol = DEFAULT_PALETTE.find((c) => !doc.pal.includes(c)) || DEFAULT_PALETTE[0];
                    onChangeDoc({ ...doc, pal: [...doc.pal, nextCol], updatedAt: Date.now() });
                  }}
                  className="min-h-[44px]"
                >
                  <Plus className="w-4 h-4" />
                  <span>{t.panels.addYarn}</span>
                </Button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2">
              {doc.pal.map((hex, idx) => {
                const st = yarnStats[idx];
                const active = curYarn === idx;
                return (
                  <div
                    key={`sh-y-${idx}`}
                    className={cn(
                      'flex items-center justify-between gap-2 rounded-kw-sm border-0 px-2.5 py-2 transition-colors',
                      active
                        ? 'bg-surface-hover shadow-[inset_0_0_0_1px_var(--kw-fn-draw)]'
                        : 'bg-surface-recessed'
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setCurYarn(idx);
                        onSelectToolAfterStitchOrYarn();
                        onClose();
                      }}
                      aria-pressed={active}
                      className="flex-1 flex items-center gap-3 min-h-[44px] text-left cursor-pointer"
                    >
                      <span
                        className="w-7 h-7 rounded-full shadow-[inset_0_0_0_1px_rgba(128,134,148,0.4)] flex items-center justify-center font-mono text-xs font-bold shrink-0"
                        style={{ backgroundColor: hex, color: contrastInk(hex) }}
                      >
                        {YARN_LETTERS[idx]}
                      </span>
                      <span className="text-xs font-semibold text-ink">
                        {lang === 'hu' ? `Fonal ${YARN_LETTERS[idx]}` : `Yarn ${YARN_LETTERS[idx]}`}
                      </span>
                      <span className="font-mono text-xs text-ink-muted tabular-nums ml-auto">
                        {st.count} {lang === 'hu' ? 'szem' : 'sts'} ({st.pct}%)
                      </span>
                    </button>

                    <label
                      title={lang === 'hu' ? `${YARN_LETTERS[idx]} színe` : `Color ${YARN_LETTERS[idx]}`}
                      className="relative w-10 h-10 rounded-kw-sm shadow-[inset_0_0_0_1px_rgba(128,134,148,0.4)] cursor-pointer shrink-0 overflow-hidden"
                      style={{ backgroundColor: hex }}
                    >
                      <input
                        type="color"
                        value={hex}
                        aria-label={`Color of yarn ${YARN_LETTERS[idx]}`}
                        onChange={(e) => {
                          const nextPal = doc.pal.slice();
                          nextPal[idx] = e.target.value;
                          onChangeDoc({ ...doc, pal: nextPal, updatedAt: Date.now() });
                        }}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                      />
                    </label>

                    {doc.pal.length > 1 && st.count === 0 && (
                      <Button
                        variant="danger"
                        size="touchIcon"
                        onClick={() => {
                          pushUndo(doc);
                          const nextPal = doc.pal.filter((_, j) => j !== idx);
                          const nextGrid = doc.grid.map((r) => r.map((v) => (v > idx ? v - 1 : v)));
                          onChangeDoc({ ...doc, pal: nextPal, grid: nextGrid, updatedAt: Date.now() });
                        }}
                        aria-label={`Remove yarn ${YARN_LETTERS[idx]}`}
                      >
                        <Trash2 className="w-4 h-4 text-white" />
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

      </div>
    </div>
  );
};

export const MobileFloatingStudio: React.FC<MobileFloatingStudioProps> = ({
  doc,
  lang,
  zenMode,
  onToggleZen,
  stylusOnly,
  onToggleStylusOnly,
  toolButtons,
  effectiveTool,
  setTool,
  allStitches,
  curSym,
  curYarn,
  brushMode,
  setBrushMode,
  symX,
  onToggleSymX,
  symY,
  onToggleSymY,
  highlightYarn,
  setHighlightYarn,
  highlightSym,
  setHighlightSym,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  zoom,
  setZoom,
  computeFitZoom,
  view,
  setView,
  analysis,
  inspectorOpen,
  onOpenInspector,
  onOpenCustomStitch,
  onOpenCommandPalette,
  onOpenFills,
  onOpenCanvasDrawer,
  setStatusMsg,
  activeSheet,
  setActiveSheet,
}) => {
  const t = tFor(lang);
  const [viewport, setViewport] = useState<{ vw: number; vh: number }>(() =>
    typeof window !== 'undefined' ? { vw: window.innerWidth, vh: window.innerHeight } : { vw: 390, vh: 844 }
  );
  const [positions, setPositions] = useState<Record<IslandId, IslandPos>>(() =>
    typeof window !== 'undefined'
      ? loadSavedPositions(window.innerWidth, window.innerHeight)
      : buildDefaultPositions(390, 844)
  );
  const [openPopover, setOpenPopover] = useState<'tools' | 'viewZoom' | null>(null);
  const [toolsSection, setToolsSection] = useState<'tools' | 'brush'>('tools');
  const [draggingId, setDraggingId] = useState<IslandId | null>(null);

  const dragMetaRef = useRef<{
    id: IslandId;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);
  const suppressClickRef = useRef<IslandId | null>(null);

  const popoverRef = useRef<HTMLDivElement | null>(null);
  const [popoverSize, setPopoverSize] = useState<{ w: number; h: number }>({ w: 268, h: 280 });

  useEffect(() => {
    const onResize = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      setViewport({ vw, vh });
      setPositions((prev) => {
        const clamped = { ...prev };
        (Object.keys(clamped) as IslandId[]).forEach((id) => {
          clamped[id] = clampPos(id, clamped[id], vw, vh);
        });
        return deOverlapPositions(clamped, vw, vh);
      });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (!openPopover) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenPopover(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [openPopover]);

  useEffect(() => {
    if (!openPopover || !popoverRef.current) return;
    const rect = popoverRef.current.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      setPopoverSize({ w: rect.width, h: rect.height });
    }
  }, [openPopover, viewport, positions, highlightSym, highlightYarn, symX, symY, brushMode, zoom, view, stylusOnly]);

  const handleResetLayout = useCallback(() => {
    const next = buildDefaultPositions(viewport.vw, viewport.vh);
    setPositions(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
    setOpenPopover(null);
    setStatusMsg(lang === 'hu' ? 'Lebegő gombok visszaállítva.' : 'Floating islands reset.');
  }, [viewport, lang, setStatusMsg]);

  const onIslandPointerDown = (id: IslandId, e: React.PointerEvent<HTMLElement>) => {
    const pos = positions[id];
    dragMetaRef.current = {
      id,
      startX: e.clientX,
      startY: e.clientY,
      origX: pos.x,
      origY: pos.y,
      moved: false,
    };
  };

  const onIslandPointerMove = (id: IslandId, e: React.PointerEvent<HTMLElement>) => {
    const meta = dragMetaRef.current;
    if (!meta || meta.id !== id) return;
    const dx = e.clientX - meta.startX;
    const dy = e.clientY - meta.startY;
    if (!meta.moved && Math.hypot(dx, dy) > 8) {
      meta.moved = true;
      suppressClickRef.current = id;
      try {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.setPointerCapture(e.pointerId);
        }
      } catch {
        // ignore pointer capture issues
      }
      setDraggingId(id);
      setOpenPopover(null);
    }
    if (meta.moved) {
      const nextPos = clampPos(id, { x: meta.origX + dx, y: meta.origY + dy }, viewport.vw, viewport.vh);
      setPositions((prev) => ({ ...prev, [id]: nextPos }));
    }
  };

  const onIslandPointerUpOrCancel = (id: IslandId, e: React.PointerEvent<HTMLElement>) => {
    const meta = dragMetaRef.current;
    if (!meta || meta.id !== id) return;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore pointer capture issues
    }
    if (meta.moved) {
      setPositions((prev) => {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(prev));
        } catch {
          // ignore storage errors
        }
        return prev;
      });
      window.setTimeout(() => {
        if (suppressClickRef.current === id) suppressClickRef.current = null;
      }, 150);
    }
    dragMetaRef.current = null;
    setDraggingId(null);
  };

  const onIslandClick = (id: Exclude<IslandId, 'history'>) => {
    if (suppressClickRef.current === id) {
      suppressClickRef.current = null;
      return;
    }
    if (id === 'inspector') {
      setOpenPopover(null);
      setActiveSheet(null);
      onOpenInspector();
    } else if (id === 'stitches' || id === 'yarn') {
      setOpenPopover(null);
      setActiveSheet((prev) => (prev === id ? null : id));
    } else {
      setActiveSheet(null);
      setOpenPopover((prev) => (prev === id ? null : id));
    }
  };

  if (zenMode) {
    return (
      <div className="lg:hidden fixed bottom-18 md:bottom-4 right-4 z-[var(--kw-z-modal)]">
        <button
          type="button"
          onClick={onToggleZen}
          aria-label={lang === 'hu' ? 'Kilépés a Zen módból' : 'Exit Zen mode'}
          title={lang === 'hu' ? 'Kilépés a Zen módból' : 'Exit Zen mode'}
          className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-kw-md border-0 bg-surface/95 backdrop-blur-md text-xs font-semibold text-ink shadow-[var(--kw-btn-shadow)] active:translate-y-[1px] cursor-pointer"
        >
          <Minimize2 className="w-4 h-4" />
          <span>{lang === 'hu' ? 'Zen ki' : 'Exit Zen'}</span>
        </button>
      </div>
    );
  }

  const ActiveToolIcon = toolButtons.find((x) => x.id === effectiveTool)?.icon ?? Layers;
  const activeStitch = allStitches[curSym] ?? allStitches[0];
  const hasMirror = symX || symY;
  const hasHealthError = analysis.mismatchRows.length > 0;
  const hasHealthWarn = analysis.floatRows.length > 0;

  const popoverStyle = (() => {
    if (!openPopover) return undefined;
    const anchor = positions[openPopover];
    const vw = viewport.vw;
    const vh = viewport.vh;
    const pad = 12;
    const bottomSafe = 74;
    const maxW = Math.min(312, vw - pad * 2);
    const estW = Math.min(maxW, Math.max(250, popoverSize.w));
    const estH = Math.min(vh - 64 - bottomSafe, popoverSize.h || 320);

    const openLeftSide = anchor.x > vw / 2;
    let left = openLeftSide ? anchor.x - estW - 8 : anchor.x + BTN_W + 8;
    if (left < pad || left + estW > vw - pad) {
      left = Math.max(pad, Math.min(vw - estW - pad, anchor.x + BTN_W / 2 - estW / 2));
    }

    let top = anchor.y + BTN_H - estH;
    if (top < 60) top = anchor.y;
    top = Math.max(60, Math.min(vh - bottomSafe - estH - 8, top));

    return { left, top, maxWidth: maxW };
  })();

  const singleIslands: Array<{
    id: Exclude<IslandId, 'history'>;
    fn: UiFn;
    label: string;
    shortLabel: string;
    renderIcon: () => React.ReactNode;
    isOpen: boolean;
    activeState?: boolean;
    badgeTone?: 'danger' | 'warning' | 'accent';
  }> = [
    {
      id: 'tools',
      fn: 'draw',
      label: lang === 'hu' ? 'Eszközök és ecset' : 'Tools and brush',
      shortLabel: lang === 'hu' ? 'Eszköz' : 'Tools',
      renderIcon: () => <ActiveToolIcon className="w-[18px] h-[18px]" />,
      isOpen: openPopover === 'tools',
      badgeTone: hasMirror || stylusOnly ? 'accent' : undefined,
    },
    {
      id: 'stitches',
      fn: 'draw',
      label: t.panels.symbols,
      shortLabel: lang === 'hu' ? 'Szem' : 'Stitch',
      renderIcon: () => <span className="font-semibold text-[15px] leading-none">{activeStitch?.glyph ?? '■'}</span>,
      isOpen: activeSheet === 'stitches',
    },
    {
      id: 'yarn',
      fn: 'draw',
      label: t.panels.yarns,
      shortLabel: lang === 'hu' ? 'Fonal' : 'Yarn',
      renderIcon: () => (
        <span
          className="w-5 h-5 rounded-kw-sm shadow-[inset_0_0_0_1px_rgba(128,134,148,0.4)] flex items-center justify-center font-mono text-[11px] font-bold leading-none"
          style={{
            backgroundColor: doc.pal[curYarn] ?? DEFAULT_PALETTE[0],
            color: contrastInk(doc.pal[curYarn] ?? DEFAULT_PALETTE[0]),
          }}
        >
          {YARN_LETTERS[curYarn]}
        </span>
      ),
      isOpen: activeSheet === 'yarn',
    },
    {
      id: 'viewZoom',
      fn: 'canvas',
      label: lang === 'hu' ? 'Nézet és beállítások' : 'View and settings',
      shortLabel: lang === 'hu' ? 'Nézet' : 'View',
      renderIcon: () => <Settings className="w-[18px] h-[18px]" />,
      isOpen: openPopover === 'viewZoom',
      activeState: view === 'k',
    },
    {
      id: 'inspector',
      fn: hasHealthError ? 'danger' : 'knit',
      label: t.toolbar.rightPanel,
      shortLabel: lang === 'hu' ? 'Leírás' : 'Checks',
      renderIcon: () =>
        hasHealthError || hasHealthWarn ? (
          <AlertTriangle className="w-[18px] h-[18px]" />
        ) : (
          <ClipboardCheck className="w-[18px] h-[18px]" />
        ),
      isOpen: inspectorOpen,
      badgeTone: hasHealthError ? 'danger' : hasHealthWarn ? 'warning' : undefined,
    },
  ];

  const histPos = positions.history;

  return (
    <div className="md:hidden">
      {/* Direct 1-Tap Undo / Redo Floating Capsule (Draggable as a pair, Draw family) */}
      <div
        onPointerDown={(e) => onIslandPointerDown('history', e)}
        onPointerMove={(e) => onIslandPointerMove('history', e)}
        onPointerUp={(e) => onIslandPointerUpOrCancel('history', e)}
        onPointerCancel={(e) => onIslandPointerUpOrCancel('history', e)}
        style={{ left: histPos.x, top: histPos.y, width: HISTORY_W, height: BTN_H }}
        className={cn(
          'fixed z-30 rounded-kw-md border-0 bg-surface/95 backdrop-blur-md shadow-[var(--kw-btn-shadow)] grid grid-cols-2 overflow-hidden touch-none select-none',
          draggingId === 'history' && 'scale-105 opacity-90'
        )}
      >
        <button
          type="button"
          disabled={!canUndo}
          onClick={() => {
            if (suppressClickRef.current === 'history') {
              suppressClickRef.current = null;
              return;
            }
            onUndo();
          }}
          aria-label={t.toolbar.undo}
          title={t.toolbar.undo}
          className="flex items-center justify-center text-fn-draw-ink hover:bg-fn-draw-soft disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
        >
          <Undo2 className="w-4 h-4" />
        </button>
        <button
          type="button"
          disabled={!canRedo}
          onClick={() => {
            if (suppressClickRef.current === 'history') {
              suppressClickRef.current = null;
              return;
            }
            onRedo();
          }}
          aria-label={t.toolbar.redo}
          title={t.toolbar.redo}
          className="flex items-center justify-center text-fn-draw-ink hover:bg-fn-draw-soft disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
        >
          <Redo2 className="w-4 h-4" />
        </button>
      </div>

      {/* 5 Focused Floating Island Buttons (Function Color-Coded) */}
      {singleIslands.map(({ id, fn, label, shortLabel, renderIcon, isOpen, activeState, badgeTone }) => {
        const pos = positions[id];
        const isDragging = draggingId === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onIslandClick(id)}
            onPointerDown={(e) => onIslandPointerDown(id, e)}
            onPointerMove={(e) => onIslandPointerMove(id, e)}
            onPointerUp={(e) => onIslandPointerUpOrCancel(id, e)}
            onPointerCancel={(e) => onIslandPointerUpOrCancel(id, e)}
            aria-expanded={isOpen}
            aria-label={label}
            title={label}
            style={{ left: pos.x, top: pos.y, width: BTN_W, height: BTN_H }}
            className={cn(
              'fixed rounded-kw-md flex flex-col items-center justify-center gap-0.5 px-1 touch-none select-none cursor-grab active:cursor-grabbing active:translate-y-[1px] transition-colors',
              openPopover === id ? 'z-[45]' : 'z-30',
              isDragging && 'scale-105 opacity-90',
              isOpen || activeState
                ? cn('border-0', FN_PRIMARY_CLASS[fn])
                : cn('bg-surface/95 backdrop-blur-md shadow-[var(--kw-btn-shadow)]', FN_SOFT_CLASS[fn])
            )}
          >
            {renderIcon()}
            <span className="text-[9px] font-semibold leading-none tracking-tight truncate max-w-full">
              {shortLabel}
            </span>
            {badgeTone && !isOpen && (
              <span
                aria-hidden="true"
                className={cn(
                  'absolute top-1.5 right-1.5 w-2 h-2 rounded-full',
                  badgeTone === 'danger'
                    ? 'bg-fn-danger'
                    : badgeTone === 'warning'
                    ? 'bg-fn-file'
                    : 'bg-fn-draw'
                )}
              />
            )}
          </button>
        );
      })}

      {/* Subtle Scrim Backdrop for Popovers */}
      {openPopover && (
        <div
          aria-hidden="true"
          onClick={() => setOpenPopover(null)}
          className="fixed inset-0 z-40 bg-black/25"
        />
      )}

      {/* Viewport-Clamped Grouped Popover (Borderless Level-2 Surface) */}
      {openPopover && popoverStyle && (
        <div
          ref={popoverRef}
          role="dialog"
          aria-label={singleIslands.find((i) => i.id === openPopover)?.label}
          style={popoverStyle}
          className="fixed z-[var(--kw-z-modal)] rounded-kw-lg border-0 bg-surface shadow-[var(--kw-island-light),var(--kw-shadow-lg)] p-2.5 max-h-[calc(100dvh-150px)] overflow-y-auto space-y-2"
        >
          <div className="flex items-center justify-between gap-2 pb-1">
            <span className="text-xs font-semibold text-ink">
              {openPopover === 'tools'
                ? toolsSection === 'tools'
                  ? lang === 'hu'
                    ? 'Rajzeszközök'
                    : 'Drawing tools'
                  : lang === 'hu'
                  ? 'Ecset és tükör'
                  : 'Brush & mirror'
                : singleIslands.find((i) => i.id === openPopover)?.label}
            </span>
            <Button
              variant="icon"
              size="icon"
              onClick={() => setOpenPopover(null)}
              aria-label={lang === 'hu' ? 'Bezárás' : 'Close'}
            >
              <X className="w-4 h-4" />
            </Button>
          </div>

          {openPopover === 'tools' && (
            <div className="flex flex-row gap-2 w-[min(286px,calc(100vw-44px))]">
              {/* Left Recessed Mini Discord Category Rail */}
              <div className="w-11 shrink-0 rounded-kw-md bg-surface-recessed p-1 flex flex-col items-center gap-1 self-start">
                <button
                  type="button"
                  onClick={() => setToolsSection('tools')}
                  aria-pressed={toolsSection === 'tools'}
                  aria-label={lang === 'hu' ? 'Rajzeszközök' : 'Drawing tools'}
                  title={lang === 'hu' ? 'Rajzeszközök' : 'Drawing tools'}
                  className={cn(
                    'w-9 h-9 rounded-kw-sm border-0 flex items-center justify-center cursor-pointer transition-colors',
                    toolsSection === 'tools'
                      ? 'bg-surface-hover text-fn-draw-ink shadow-[var(--kw-btn-shadow)]'
                      : 'text-ink-muted hover:text-ink hover:bg-surface'
                  )}
                >
                  <PenTool className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setToolsSection('brush')}
                  aria-pressed={toolsSection === 'brush'}
                  aria-label={lang === 'hu' ? 'Ecset és tükör' : 'Brush & mirror'}
                  title={lang === 'hu' ? 'Ecset és tükör' : 'Brush & mirror'}
                  className={cn(
                    'w-9 h-9 rounded-kw-sm border-0 flex items-center justify-center cursor-pointer transition-colors',
                    toolsSection === 'brush'
                      ? 'bg-surface-hover text-fn-draw-ink shadow-[var(--kw-btn-shadow)]'
                      : 'text-ink-muted hover:text-ink hover:bg-surface'
                  )}
                >
                  <FlipHorizontal2 className="w-4 h-4" />
                </button>
                {onOpenFills && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenPopover(null);
                      onOpenFills();
                    }}
                    aria-label={lang === 'hu' ? 'Kitöltések és motívumok' : 'Fills & motifs'}
                    title={lang === 'hu' ? 'Kitöltések és motívumok' : 'Fills & motifs'}
                    className="w-9 h-9 rounded-kw-sm border-0 flex items-center justify-center text-ink-muted hover:text-ink hover:bg-surface cursor-pointer transition-colors"
                  >
                    <PaintBucket className="w-4 h-4" />
                  </button>
                )}
                {onOpenCanvasDrawer && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenPopover(null);
                      onOpenCanvasDrawer();
                    }}
                    aria-label={lang === 'hu' ? 'Vászon és export' : 'Canvas & export'}
                    title={lang === 'hu' ? 'Vászon és export' : 'Canvas & export'}
                    className="w-9 h-9 rounded-kw-sm border-0 flex items-center justify-center text-ink-muted hover:text-ink hover:bg-surface cursor-pointer transition-colors"
                  >
                    <SlidersHorizontal className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Right 1-Column Vertical [Icon] [Label] Category List */}
              <div className="flex-1 min-w-0 flex flex-col gap-0.5 max-h-[60dvh] overflow-y-auto">
                {toolsSection === 'tools' ? (
                  toolButtons.map(({ id, icon: Icon, label }) => {
                    const active = effectiveTool === id;
                    return (
                      <button
                        key={`isl-tool-${id}`}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          setTool(id);
                          setOpenPopover(null);
                        }}
                        className={cn(
                          'w-full flex items-center justify-start gap-2.5 min-h-[38px] rounded-kw-sm border-0 px-2.5 py-1.5 text-left text-xs cursor-pointer transition-colors',
                          active
                            ? 'bg-surface-hover text-ink font-semibold shadow-[var(--kw-btn-shadow)]'
                            : 'bg-transparent text-ink-secondary font-medium hover:bg-surface-hover/70 hover:text-ink'
                        )}
                      >
                        <Icon className={cn('w-4 h-4 shrink-0', active ? 'text-fn-draw-ink' : 'text-ink-muted')} />
                        <span className="flex-1 truncate">{label}</span>
                      </button>
                    );
                  })
                ) : (
                  <div className="space-y-2">
                    <div className="flex flex-col gap-0.5">
                      {(
                        [
                          ['b', t.panels.both, Layers],
                          ['c', t.panels.yarnOnly, Palette],
                          ['s', t.panels.stitchOnly, Type],
                        ] as const
                      ).map(([m, label, Icon]) => {
                        const active = brushMode === m;
                        return (
                          <button
                            key={`isl-bm-${m}`}
                            type="button"
                            aria-pressed={active}
                            onClick={() => setBrushMode(m)}
                            className={cn(
                              'w-full flex items-center justify-start gap-2.5 min-h-[38px] rounded-kw-sm border-0 px-2.5 py-1.5 text-left text-xs cursor-pointer transition-colors',
                              active
                                ? 'bg-surface-hover text-ink font-semibold shadow-[var(--kw-btn-shadow)]'
                                : 'bg-transparent text-ink-secondary font-medium hover:bg-surface-hover/70 hover:text-ink'
                            )}
                          >
                            <Icon className={cn('w-4 h-4 shrink-0', active ? 'text-fn-draw-ink' : 'text-ink-muted')} />
                            <span className="flex-1 truncate">{label}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex flex-col gap-0.5 pt-1">
                      <button
                        type="button"
                        aria-pressed={symX}
                        onClick={onToggleSymX}
                        className={cn(
                          'w-full flex items-center justify-start gap-2.5 min-h-[38px] rounded-kw-sm border-0 px-2.5 py-1.5 text-left text-xs cursor-pointer transition-colors',
                          symX
                            ? 'bg-surface-hover text-ink font-semibold shadow-[var(--kw-btn-shadow)]'
                            : 'bg-transparent text-ink-secondary font-medium hover:bg-surface-hover/70 hover:text-ink'
                        )}
                      >
                        <FlipHorizontal2 className={cn('w-4 h-4 shrink-0', symX ? 'text-fn-draw-ink' : 'text-ink-muted')} />
                        <span className="flex-1 truncate">
                          {symX ? (lang === 'hu' ? 'Tükör ↔ be' : 'Mirror ↔ on') : lang === 'hu' ? 'Tükör ↔ ki' : 'Mirror ↔ off'}
                        </span>
                      </button>
                      <button
                        type="button"
                        aria-pressed={symY}
                        onClick={onToggleSymY}
                        className={cn(
                          'w-full flex items-center justify-start gap-2.5 min-h-[38px] rounded-kw-sm border-0 px-2.5 py-1.5 text-left text-xs cursor-pointer transition-colors',
                          symY
                            ? 'bg-surface-hover text-ink font-semibold shadow-[var(--kw-btn-shadow)]'
                            : 'bg-transparent text-ink-secondary font-medium hover:bg-surface-hover/70 hover:text-ink'
                        )}
                      >
                        <FlipVertical2 className={cn('w-4 h-4 shrink-0', symY ? 'text-fn-draw-ink' : 'text-ink-muted')} />
                        <span className="flex-1 truncate">
                          {symY ? (lang === 'hu' ? 'Tükör ↕ be' : 'Mirror ↕ on') : lang === 'hu' ? 'Tükör ↕ ki' : 'Mirror ↕ off'}
                        </span>
                      </button>
                      <button
                        type="button"
                        aria-pressed={stylusOnly}
                        onClick={onToggleStylusOnly}
                        className={cn(
                          'w-full flex items-center justify-start gap-2.5 min-h-[38px] rounded-kw-sm border-0 px-2.5 py-1.5 text-left text-xs cursor-pointer transition-colors',
                          stylusOnly
                            ? 'bg-surface-hover text-ink font-semibold shadow-[var(--kw-btn-shadow)]'
                            : 'bg-transparent text-ink-secondary font-medium hover:bg-surface-hover/70 hover:text-ink'
                        )}
                      >
                        <PenTool className={cn('w-4 h-4 shrink-0', stylusOnly ? 'text-fn-draw-ink' : 'text-ink-muted')} />
                        <span className="flex-1 truncate">
                          {lang === 'hu' ? 'Csak tollal rajzol' : 'Stylus draw only'}
                        </span>
                      </button>
                    </div>

                    {(highlightSym !== null || highlightYarn !== null) && (
                      <Button
                        variant="soft"
                        fn="knit"
                        onClick={() => {
                          setHighlightSym(null);
                          setHighlightYarn(null);
                          setOpenPopover(null);
                        }}
                        className="w-full min-h-[38px] text-xs"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>{lang === 'hu' ? 'Kiemelés ki' : 'Clear spotlight'}</span>
                      </Button>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {openPopover === 'viewZoom' && (
            <div className="space-y-3 w-[248px]">
              <div className="space-y-2">
                <div className="text-[10px] font-bold uppercase tracking-wider text-fn-canvas-ink">
                  {lang === 'hu' ? 'Nézet és nagyítás' : 'View & Zoom'}
                </div>
                <div className="flex items-center justify-between gap-1">
                  <Button
                    variant="secondary"
                    size="icon"
                    fn="canvas"
                    onClick={() => setZoom((z) => Math.max(0.15, z / 1.25))}
                    aria-label={t.toolbar.zoomOut}
                    className="min-h-[42px] min-w-[42px]"
                  >
                    <ZoomOut className="w-4 h-4" />
                  </Button>
                  <span className="font-mono text-xs font-semibold tabular-nums text-ink">
                    {Math.round(zoom * 100)}%
                  </span>
                  <Button
                    variant="secondary"
                    size="icon"
                    fn="canvas"
                    onClick={() => setZoom((z) => Math.min(3, z * 1.25))}
                    aria-label={t.toolbar.zoomIn}
                    className="min-h-[42px] min-w-[42px]"
                  >
                    <ZoomIn className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    fn="canvas"
                    onClick={() => {
                      setZoom(computeFitZoom());
                      setOpenPopover(null);
                    }}
                    className="min-h-[42px]"
                  >
                    {t.toolbar.fit}
                  </Button>
                </div>

                <SegmentedControl className="w-full grid grid-cols-2 gap-0.5">
                  <ToggleButton
                    layout="seg"
                    fn="canvas"
                    pressed={view === 'g'}
                    onClick={() => setView('g')}
                    className="min-h-[40px]"
                  >
                    <Grid3x3 className="w-3.5 h-3.5 mr-1" />
                    {t.toolbar.grid}
                  </ToggleButton>
                  <ToggleButton
                    layout="seg"
                    fn="canvas"
                    pressed={view === 'k'}
                    onClick={() => setView('k')}
                    className="min-h-[40px]"
                  >
                    {t.toolbar.knitted}
                  </ToggleButton>
                </SegmentedControl>

                <Button
                  variant="secondary"
                  fn="canvas"
                  onClick={() => {
                    setOpenPopover(null);
                    onToggleZen();
                  }}
                  className="w-full min-h-[40px] justify-between"
                >
                  <span className="flex items-center gap-2">
                    <Maximize2 className="w-4 h-4" />
                    <span>{lang === 'hu' ? 'Zen mód (teljes vászon)' : 'Zen mode (full canvas)'}</span>
                  </span>
                </Button>
              </div>

              <div className="pt-2.5 space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-ink-muted">
                  {lang === 'hu' ? 'Gyorselérés és gombok' : 'Shortcuts & Layout'}
                </div>

                <ListRowButton
                  density="md"
                  fn="file"
                  onClick={() => {
                    setOpenPopover(null);
                    onOpenCommandPalette();
                  }}
                  className="justify-between font-medium"
                >
                  <span className="flex items-center gap-2">
                    <Command className="w-4 h-4 shrink-0" />
                    <span>{lang === 'hu' ? 'Parancspaletta' : 'Command Palette'}</span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-ink-muted shrink-0" />
                </ListRowButton>

                <ListRowButton
                  tone="subtle"
                  density="md"
                  fn="canvas"
                  onClick={handleResetLayout}
                  className="justify-center font-medium min-h-[40px] hover:text-ink"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{lang === 'hu' ? 'Lebegő gombok visszaállítása' : 'Reset floating islands'}</span>
                </ListRowButton>

                <p className="text-[11px] text-ink-muted text-center leading-snug pt-0.5">
                  {lang === 'hu'
                    ? 'Tipp: a lebegő gombokat nyomva tartva bárhová elhúzhatod.'
                    : 'Tip: press and drag any floating button to reposition it.'}
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
