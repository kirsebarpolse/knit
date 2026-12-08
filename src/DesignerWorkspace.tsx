import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  Ban,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  ClipboardPaste,
  Columns,
  Command,
  Copy,
  Eraser,
  Eye,
  FileCode2,
  FilePlus2,
  FlipHorizontal2,
  FlipVertical2,
  FolderOpen,
  Globe,
  Grid,
  Hand,
  Highlighter,
  Image as ImageIcon,
  Layers,
  Lock,
  Maximize2,
  Menu,
  Minimize2,
  Moon,
  PaintBucket,
  Palette,
  PanelLeftClose,
  PanelRightClose,
  PanelRightOpen,
  PenTool,
  Pencil,
  Pipette,
  Plus,
  PlusCircle,
  Redo2,
  RotateCcw,
  Rows,
  Scissors,
  Search,
  Slash,
  SlidersHorizontal,
  Square,
  SquareDashed,
  Sun,
  Trash2,
  Type,
  Undo2,
  Unlock,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  BrushMode,
  ClipboardData,
  CustomStitch,
  Gauge,
  KnitDocument,
  Lang,
  MotifStamp,
  SelectionRect,
  ToolType,
  ViewMode,
} from './core';
import { DEFAULT_PALETTE, sanitizeCustomStitch, tFor, validDoc } from './core';
import {
  BUILTIN_STITCHES,
  CHART_MARGIN,
  YARN_LETTERS,
  analyzePattern,
  buildFillPattern,
  buildPdfBlob,
  buildSVGChart,
  calcCellDims,
  contrastInk,
  convertImageToGrid,
  drawCells,
  estimateYarnUsage,
  exportPNGDataUrl,
  formatDimensionsCm,
  getAllStitches,
  getGlossaryTip,
  isRightToLeft,
  isWrongSide,
  parseInstructionsToGrid,
  renderChartToCanvas,
  renderRepeatPreview,
  resolveChartTheme,
  rowToInstructions,
  rowToStepChunks,
  safeFilename,
  sniffImageMagic,
  swapHorizontalStitch,
  triggerBlobDownload,
} from './knitEngine';
import {
  Alert,
  Button,
  CollapsiblePanel,
  FieldLabel,
  Input,
  ListRowButton,
  Modal,
  PWAInstallButton,
  Panel,
  SectionTitle,
  SegmentedControl,
  Select,
  Stepper,
  Textarea,
  ToggleButton,
  cn,
} from './ui';
import { MobileFloatingStudio, TouchStudioSheet, type SheetId } from './FloatingIslands';
import type { DesignerSection } from './App';

/* ==========================================================================
   Knit Workshop — Designer Workspace, Pattern Library & Image Import
   ========================================================================== */

interface DesignerWorkspaceProps {
  doc: KnitDocument;
  onChangeDoc: (next: KnitDocument) => void;
  onNewBlank: () => void;
  onOpenLibrary: () => void;
  stamps: MotifStamp[];
  onChangeStamps: (next: MotifStamp[]) => void;
  lang: Lang;
  onToggleLang: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  designerSection: DesignerSection;
  onChangeDesignerSection: (s: DesignerSection) => void;
  leftCompact: boolean;
  setLeftCompact: React.Dispatch<React.SetStateAction<boolean>>;
  zenMode: boolean;
  setZenMode: React.Dispatch<React.SetStateAction<boolean>>;
  knitMode: boolean;
  setKnitMode: React.Dispatch<React.SetStateAction<boolean>>;
}

interface Snapshot {
  cols: number;
  rows: number;
  grid: number[][];
  sy: number[][];
  pal: string[];
  nm: string;
  mode: 'flat' | 'round';
  gauge: { s: number; r: number };
  cus: CustomStitch[];
}

function makeSnapshot(d: KnitDocument): Snapshot {
  return {
    cols: d.cols,
    rows: d.rows,
    grid: d.grid.map((r) => r.slice()),
    sy: d.sy.map((r) => r.slice()),
    pal: d.pal.slice(),
    nm: d.nm,
    mode: d.mode,
    gauge: { ...d.gauge },
    cus: d.cus.map((c) => ({ ...c })),
  };
}

function bresenhamLine(r0: number, k0: number, r1: number, k1: number): Array<[number, number]> {
  const pts: Array<[number, number]> = [];
  const dr = Math.abs(r1 - r0);
  const dk = Math.abs(k1 - k0);
  const sr = r0 < r1 ? 1 : -1;
  const sk = k0 < k1 ? 1 : -1;
  let err = dk - dr;
  let r = r0;
  let k = k0;
  for (;;) {
    pts.push([r, k]);
    if (r === r1 && k === k1) break;
    const e2 = 2 * err;
    if (e2 > -dr) {
      err -= dr;
      k += sk;
    }
    if (e2 < dk) {
      err += dk;
      r += sr;
    }
  }
  return pts;
}

export const DesignerWorkspace: React.FC<DesignerWorkspaceProps> = ({
  doc,
  onChangeDoc,
  onNewBlank,
  onOpenLibrary,
  stamps,
  onChangeStamps,
  lang,
  onToggleLang,
  theme,
  onToggleTheme,
  designerSection,
  onChangeDesignerSection,
  leftCompact,
  setLeftCompact,
  zenMode,
  setZenMode,
  knitMode,
  setKnitMode,
}) => {
  const t = tFor(lang);
  const allStitches = useMemo(() => getAllStitches(doc.cus), [doc.cus]);

  const [tool, setTool] = useState<ToolType>('p');
  const [brushMode, setBrushMode] = useState<BrushMode>('b');
  const [curYarn, setCurYarn] = useState(0);
  const [curSym, setCurSym] = useState(0);
  const [symX, setSymX] = useState(false);
  const [symY, setSymY] = useState(false);
  const [view, setView] = useState<ViewMode>('g');
  const [zoom, setZoom] = useState(1);
  const [activeDrawer, setActiveDrawer] = useState<'pattern' | 'fills' | null>(null);
  const [topMenuOpen, setTopMenuOpen] = useState(false);
  const [topMenuPos, setTopMenuPos] = useState<{ left: number; top: number; maxHeight: number }>({
    left: 8,
    top: 96,
    maxHeight: 420,
  });
  const [customStitchModalOpen, setCustomStitchModalOpen] = useState(false);
  const [gridEditorModalOpen, setGridEditorModalOpen] = useState(false);
  const [inspectorModalOpen, setInspectorModalOpen] = useState(false);
  const [patternSizeOpen, setPatternSizeOpen] = useState(false);
  const [quickStartDismissed, setQuickStartDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('kw-quickstart-dismissed-v1') === '1';
    } catch {
      return false;
    }
  });
  const dismissQuickStart = useCallback(() => {
    setQuickStartDismissed(true);
    try {
      localStorage.setItem('kw-quickstart-dismissed-v1', '1');
    } catch {
      // ignore storage errors
    }
  }, []);
  const reopenQuickStart = useCallback(() => {
    setQuickStartDismissed(false);
    try {
      localStorage.removeItem('kw-quickstart-dismissed-v1');
    } catch {
      // ignore storage errors
    }
  }, []);
  const [dimCompleted, setDimCompleted] = useState(true);
  const [floatLimit, setFloatLimit] = useState(5);
  const [doneStepIdxs, setDoneStepIdxs] = useState<number[]>([]);
  const topMenuRef = useRef<HTMLDivElement>(null);

  const [symbolsCompact, setSymbolsCompact] = useState<boolean>(() => {
    try {
      const raw = JSON.parse(localStorage.getItem('kw-workspace-prefs-v2') || '{}');
      return raw.symbolsCompact === undefined ? true : Boolean(raw.symbolsCompact);
    } catch {
      return true;
    }
  });
  const [showYarnLetters, setShowYarnLetters] = useState<boolean>(() => {
    try {
      const raw = JSON.parse(localStorage.getItem('kw-workspace-prefs-v2') || '{}');
      return Boolean(raw.showYarnLetters);
    } catch {
      return false;
    }
  });
  const [stylusOnly, setStylusOnly] = useState<boolean>(() => {
    try {
      const raw = JSON.parse(localStorage.getItem('kw-workspace-prefs-v2') || '{}');
      return Boolean(raw.stylusOnly);
    } catch {
      return false;
    }
  });
  const [touchSheet, setTouchSheet] = useState<SheetId | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(
        'kw-workspace-prefs-v2',
        JSON.stringify({ zenMode, leftCompact, symbolsCompact, showYarnLetters, stylusOnly })
      );
    } catch {
      // ignore storage errors
    }
  }, [zenMode, leftCompact, symbolsCompact, showYarnLetters, stylusOnly]);

  // Close workspace dropdown when clicking outside & keep dropdown clamped within viewport
  useEffect(() => {
    if (!topMenuOpen) return;
    const updateMenuPos = () => {
      const trigger = topMenuRef.current;
      if (!trigger) return;
      const rect = trigger.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const menuW = Math.min(272, vw - 16);
      const left = Math.max(8, Math.min(vw - menuW - 8, rect.right - menuW));
      const top = Math.min(vh - 140, rect.bottom + 6);
      const bottomMargin = vw < 768 ? 70 : 16;
      const maxHeight = Math.max(180, vh - top - bottomMargin);
      setTopMenuPos({ left, top, maxHeight });
    };
    updateMenuPos();

    const onPointerDown = (e: PointerEvent) => {
      if (topMenuRef.current && e.target instanceof Node && !topMenuRef.current.contains(e.target)) {
        setTopMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('resize', updateMenuPos);
    window.addEventListener('scroll', updateMenuPos, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('resize', updateMenuPos);
      window.removeEventListener('scroll', updateMenuPos, true);
    };
  }, [topMenuOpen]);

  // CAD Ergonomics: Spacebar temporary pan, Alt temporary eyedropper, Command Palette, Ghost HUD, Stamp placement, Magic Marker, Knit Cycle Counter
  const [spaceHeld, setSpaceHeld] = useState(false);
  const [altHeld, setAltHeld] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [commandQuery, setCommandQuery] = useState('');
  const [pendingStamp, setPendingStamp] = useState<MotifStamp | null>(null);
  const [hoverHud, setHoverHud] = useState<{
    r: number;
    k: number;
    clientX: number;
    clientY: number;
  } | null>(null);
  const [touchLoupe, setTouchLoupe] = useState<{
    r: number;
    k: number;
    clientX: number;
    clientY: number;
  } | null>(null);
  const [drawerDragY, setDrawerDragY] = useState(0);
  const drawerDragStartYRef = useRef<number | null>(null);
  const drawerDragStartTimeRef = useRef<number>(0);
  const [dragShapeEnd, setDragShapeEnd] = useState<[number, number] | null>(null);
  const [highlightSym, setHighlightSym] = useState<number | null>(null);
  const [highlightYarn, setHighlightYarn] = useState<number | null>(null);
  const [cycleEvery, setCycleEvery] = useState<number>(() => {
    try {
      const map = JSON.parse(localStorage.getItem('kw-knit-cycle-v1') || '{}');
      const v = Number(map?.[doc.id]?.every);
      return Number.isFinite(v) && v >= 2 && v <= 50 ? v : 6;
    } catch {
      return 6;
    }
  });
  const [cycleCurrent, setCycleCurrent] = useState<number>(() => {
    try {
      const map = JSON.parse(localStorage.getItem('kw-knit-cycle-v1') || '{}');
      const v = Number(map?.[doc.id]?.current);
      const every = Number(map?.[doc.id]?.every);
      const maxEvery = Number.isFinite(every) && every >= 2 && every <= 50 ? every : 6;
      return Number.isFinite(v) && v >= 1 ? Math.min(v, maxEvery) : 1;
    } catch {
      return 1;
    }
  });
  const [knitTipCode, setKnitTipCode] = useState<string | null>(null);

  useEffect(() => {
    try {
      const map = JSON.parse(localStorage.getItem('kw-knit-cycle-v1') || '{}');
      const entry = map?.[doc.id];
      const every = Number.isFinite(Number(entry?.every)) && Number(entry.every) >= 2 && Number(entry.every) <= 50 ? Number(entry.every) : 6;
      const current = Number.isFinite(Number(entry?.current)) && Number(entry.current) >= 1 ? Math.min(Number(entry.current), every) : 1;
      setCycleEvery(every);
      setCycleCurrent(current);
    } catch {
      setCycleEvery(6);
      setCycleCurrent(1);
    }
  }, [doc.id]);

  useEffect(() => {
    try {
      const map = JSON.parse(localStorage.getItem('kw-knit-cycle-v1') || '{}');
      map[doc.id] = { every: cycleEvery, current: cycleCurrent };
      localStorage.setItem('kw-knit-cycle-v1', JSON.stringify(map));
    } catch {
      // ignore storage errors
    }
  }, [doc.id, cycleEvery, cycleCurrent]);

  const effectiveTool: ToolType = spaceHeld ? 'h' : altHeld ? 'i' : tool;

  useEffect(() => {
    setDoneStepIdxs([]);
    setKnitTipCode(null);
  }, [doc.id, doc.trk]);

  useEffect(() => {
    if (!activeDrawer && !commandOpen && !pendingStamp && !topMenuOpen && !customStitchModalOpen && !gridEditorModalOpen && !inspectorModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (commandOpen) setCommandOpen(false);
        else if (topMenuOpen) setTopMenuOpen(false);
        else if (customStitchModalOpen) setCustomStitchModalOpen(false);
        else if (gridEditorModalOpen) setGridEditorModalOpen(false);
        else if (inspectorModalOpen) setInspectorModalOpen(false);
        else if (pendingStamp) setPendingStamp(null);
        else if (activeDrawer) setActiveDrawer(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeDrawer, commandOpen, pendingStamp, topMenuOpen, customStitchModalOpen, gridEditorModalOpen, inspectorModalOpen]);

  // Global Figma/Photoshop-grade hotkeys: Tab = Zen Mode, Ctrl/Cmd+K = Command Palette, Space hold = Pan, Alt hold = Pipette
  useEffect(() => {
    const isTypingTarget = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandQuery('');
        setCommandOpen((v) => !v);
        return;
      }

      if (isTypingTarget(e.target) || activeDrawer || commandOpen || customStitchModalOpen || gridEditorModalOpen || inspectorModalOpen) return;

      if (e.key === 'Tab' && !knitMode) {
        e.preventDefault();
        setZenMode((v) => !v);
        return;
      }

      if (e.key === ' ' && !knitMode) {
        e.preventDefault();
        if (!e.repeat) setSpaceHeld(true);
        return;
      }

      if (e.key === 'Alt' && !knitMode) {
        if (!e.repeat) setAltHeld(true);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === ' ') setSpaceHeld(false);
      if (e.key === 'Alt') setAltHeld(false);
    };

    const onBlur = () => {
      setSpaceHeld(false);
      setAltHeld(false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [activeDrawer, commandOpen, customStitchModalOpen, gridEditorModalOpen, inspectorModalOpen, knitMode]);

  const [cursor, setCursor] = useState<{ r: number; k: number }>({ r: 0, k: 0 });
  const [selection, setSelection] = useState<SelectionRect | null>(null);
  const [clipboard, setClipboard] = useState<ClipboardData | null>(null);
  const selAnchorRef = useRef<[number, number] | null>(null);
  const shapeStartRef = useRef<[number, number] | null>(null);
  const preShapeDocRef = useRef<KnitDocument | null>(null);
  const panStartRef = useRef<{ x: number; y: number; sl: number; st: number } | null>(null);

  const [undoStack, setUndoStack] = useState<Snapshot[]>([]);
  const [redoStack, setRedoStack] = useState<Snapshot[]>([]);

  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    if (!statusMsg) return;
    const timer = window.setTimeout(() => setStatusMsg(''), 4000);
    return () => window.clearTimeout(timer);
  }, [statusMsg]);
  const [instructionsText, setInstructionsText] = useState('');
  const [parseErrors, setParseErrors] = useState<string[]>([]);
  const [pngPreviewUrl, setPngPreviewUrl] = useState<string | null>(null);
  const [repCount, setRepCount] = useState(2);

  const [sizeCols, setSizeCols] = useState(doc.cols);
  const [sizeRows, setSizeRows] = useState(doc.rows);
  const [stretchEvery, setStretchEvery] = useState(5);
  const [shiftWrap, setShiftWrap] = useState(true);

  const [fillType, setFillType] = useState<'hound' | 'hstripe' | 'vstripe' | 'check' | 'zig' | 'diam'>('hound');
  const [fillYarn1, setFillYarn1] = useState(0);
  const [fillYarn2, setFillYarn2] = useState(Math.min(1, doc.pal.length - 1));
  const [fillSize, setFillSize] = useState(2);

  const [csName, setCsName] = useState('');
  const [csCode, setCsCode] = useState('');
  const [csGlyph, setCsGlyph] = useState('');
  const [csUses, setCsUses] = useState(1);
  const [csMakes, setCsMakes] = useState(1);
  const [csMsg, setCsMsg] = useState<string | null>(null);

  const [stampName, setStampName] = useState('');

  const [pendingImageEl, setPendingImageEl] = useState<HTMLImageElement | null>(null);
  const knitFileInputRef = useRef<HTMLInputElement>(null);
  const imgFileInputRef = useRef<HTMLInputElement>(null);

  const [wakeActive, setWakeActive] = useState(false);
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);
  const wantWakeRef = useRef(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const paperRef = useRef<HTMLDivElement>(null);
  const didAutoFitRef = useRef(false);
  const manualMobileZoomRef = useRef(false);
  const lastViewportWRef = useRef<number>(typeof window !== 'undefined' ? window.innerWidth : 1024);
  const isDrawingRef = useRef(false);
  const lastCellRef = useRef<[number, number] | null>(null);
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const knitTapRef = useRef<{ pointerId: number; x: number; y: number; startedAt: number; r: number } | null>(null);
  const pinchBaseRef = useRef<{ dist: number; zoom: number; midX: number; midY: number; sl: number; st: number } | null>(null);
  const touchStrokeRef = useRef<{
    baseDoc: KnitDocument;
    prevUndoLen: number;
    prevRedo: Snapshot[];
    pointerId: number;
    startedAt: number;
  } | null>(null);
  const multiTapRef = useRef<{
    maxCount: number;
    startedAt: number;
    moved: boolean;
    starts: Map<number, { x: number; y: number }>;
  } | null>(null);

  const computeFitZoom = useCallback(() => {
    const el = paperRef.current;
    if (!el || el.clientWidth < 120 || el.clientHeight < 120) return 0.5;
    const basePad = el.clientWidth < 640 ? 16 : el.clientWidth < 1024 ? 52 : 68;
    const edgePad = !knitMode ? 64 : 0;
    const margin = view === 'g' ? CHART_MARGIN : 12;
    const availW = Math.max(48, el.clientWidth - basePad - edgePad - margin * 2);
    const availH = Math.max(48, el.clientHeight - basePad - edgePad - margin * 2);
    const baseCellW = 24;
    const baseCellH = (24 * doc.gauge.s) / doc.gauge.r;
    const zw = availW / (doc.cols * baseCellW);
    const zh = availH / (doc.rows * baseCellH);
    return Math.max(4 / 24, Math.min(3.0, Math.min(zw, zh)));
  }, [doc.cols, doc.rows, doc.gauge.s, doc.gauge.r, view, knitMode]);

  useEffect(() => {
    if (didAutoFitRef.current) return;
    didAutoFitRef.current = true;
    const id = window.requestAnimationFrame(() => {
      const fit = computeFitZoom();
      const isPhone = typeof window !== 'undefined' && window.innerWidth < 768;
      setZoom(isPhone ? fit : Math.max(0.7, Math.min(1.8, fit)));
    });
    return () => window.cancelAnimationFrame(id);
  }, [computeFitZoom]);

  // Keep mobile chart canvas continuously fitted when switching patterns, resizing rows/cols, toggling view, or rotating
  useEffect(() => {
    manualMobileZoomRef.current = false;
    if (typeof window === 'undefined' || window.innerWidth >= 768) return;
    const id = window.requestAnimationFrame(() => {
      setZoom(computeFitZoom());
    });
    return () => window.cancelAnimationFrame(id);
  }, [doc.id, doc.cols, doc.rows, view, knitMode, computeFitZoom]);

  useEffect(() => {
    const el = paperRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      if (typeof window === 'undefined') return;
      const vw = window.innerWidth;
      if (vw < 768) {
        if (Math.abs(vw - lastViewportWRef.current) > 4) {
          manualMobileZoomRef.current = false;
          lastViewportWRef.current = vw;
        }
        if (!manualMobileZoomRef.current) {
          window.requestAnimationFrame(() => {
            setZoom(computeFitZoom());
          });
        }
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [computeFitZoom]);

  useEffect(() => {
    setSizeCols(doc.cols);
    setSizeRows(doc.rows);
    setCurYarn((prev) => Math.min(prev, doc.pal.length - 1));
    setFillYarn2((prev) => Math.min(prev, doc.pal.length - 1));
    setCursor((prev) => ({
      r: Math.min(prev.r, doc.rows - 1),
      k: Math.min(prev.k, doc.cols - 1),
    }));
    setSelection((prev) => (prev && (prev.r1 >= doc.rows || prev.k1 >= doc.cols) ? null : prev));
  }, [doc.id, doc.cols, doc.rows, doc.pal.length]);

  const analysis = useMemo(
    () => analyzePattern(doc.grid, doc.sy, doc.cols, doc.rows, doc.mode, allStitches, lang, floatLimit),
    [doc.grid, doc.sy, doc.cols, doc.rows, doc.mode, allStitches, lang, floatLimit]
  );

  const mismatchSet = useMemo(() => new Set(analysis.mismatchRows), [analysis.mismatchRows]);
  const floatSet = useMemo(() => new Set(analysis.floatRows), [analysis.floatRows]);

  const yarnStats = useMemo(() => {
    const counts = Array(doc.pal.length).fill(0);
    doc.grid.forEach((row) =>
      row.forEach((v) => {
        if (v >= 0 && v < counts.length) counts[v]++;
      })
    );
    const total = counts.reduce((a, b) => a + b, 0) || 1;
    const estimates = estimateYarnUsage(counts, doc.gauge);
    return counts.map((count, i) => ({
      count,
      pct: Math.round((count / total) * 100),
      meters: estimates[i].meters,
      grams: estimates[i].grams,
    }));
  }, [doc.grid, doc.pal.length, doc.gauge]);

  const soloYarn = useMemo(() => {
    const used = new Set<number>();
    doc.grid.forEach((r) =>
      r.forEach((v) => {
        if (v >= 0) used.add(v);
      })
    );
    return used.size <= 1 && (!used.size || used.has(0));
  }, [doc.grid]);

  const pushUndo = useCallback((d: KnitDocument) => {
    setUndoStack((prev) => [...prev.slice(-59), makeSnapshot(d)]);
    setRedoStack([]);
  }, []);

  const restoreSnapshot = useCallback(
    (snap: Snapshot) => {
      setSelection(null);
      onChangeDoc({
        ...doc,
        cols: snap.cols,
        rows: snap.rows,
        grid: snap.grid.map((r) => r.slice()),
        sy: snap.sy.map((r) => r.slice()),
        pal: snap.pal.slice(),
        nm: snap.nm,
        mode: snap.mode,
        gauge: { ...snap.gauge },
        cus: snap.cus.map((c) => ({ ...c })),
        trk: Math.min(doc.trk, snap.rows),
        updatedAt: Date.now(),
      });
    },
    [doc, onChangeDoc]
  );

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setRedoStack((r) => [...r, makeSnapshot(doc)]);
    setUndoStack((u) => u.slice(0, -1));
    restoreSnapshot(prev);
  }, [undoStack, doc, restoreSnapshot]);

  const handleRedo = useCallback(() => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setUndoStack((u) => [...u, makeSnapshot(doc)]);
    setRedoStack((r) => r.slice(0, -1));
    restoreSnapshot(next);
  }, [redoStack, doc, restoreSnapshot]);

  // Render main canvas & preview canvas using live CSS token bridge
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const margin = view === 'g' ? CHART_MARGIN : 12;
    const [w, h] = calcCellDims(doc.cols, doc.rows, doc.gauge, zoom, margin);
    canvas.width = Math.ceil(doc.cols * w + 2 * margin);
    canvas.height = Math.ceil(doc.rows * h + 2 * margin);

    const ghostPreview =
      pendingStamp && hoverHud && !knitMode
        ? { r0: hoverHud.r, k0: hoverHud.k, g: pendingStamp.g, s: pendingStamp.s }
        : null;

    renderChartToCanvas(ctx, {
      grid: doc.grid,
      sy: doc.sy,
      pal: doc.pal,
      cols: doc.cols,
      rows: doc.rows,
      w,
      h,
      mode: view,
      margin,
      knittedMode: doc.mode,
      stitches: allStitches,
      cursor: knitMode ? null : cursor,
      selection: knitMode ? null : selection,
      trackerRow: doc.trk,
      dimCompleted: doc.trk > 0 && dimCompleted,
      mismatchRows: mismatchSet,
      floatRows: floatSet,
      symX: !knitMode && symX,
      symY: !knitMode && symY,
      showGuides: true,
      showYarnLetters,
      highlightSym,
      highlightYarn,
      ghostPreview,
      chartTheme: resolveChartTheme('screen'),
    });
  }, [
    doc,
    view,
    zoom,
    allStitches,
    cursor,
    selection,
    knitMode,
    dimCompleted,
    mismatchSet,
    floatSet,
    symX,
    symY,
    theme,
    showYarnLetters,
    highlightSym,
    highlightYarn,
    pendingStamp,
    hoverHud,
  ]);

  useEffect(() => {
    if (!previewCanvasRef.current) return;
    renderRepeatPreview(
      previewCanvasRef.current,
      doc.grid,
      doc.sy,
      doc.pal,
      doc.cols,
      doc.rows,
      doc.gauge,
      repCount,
      allStitches,
      resolveChartTheme('screen')
    );
  }, [doc.grid, doc.sy, doc.pal, doc.cols, doc.rows, doc.gauge, repCount, allStitches, theme, activeDrawer, designerSection, leftCompact]);

  const okCell = (r: number, k: number) => r >= 0 && k >= 0 && r < doc.rows && k < doc.cols;

  const paintCellOnArrays = useCallback(
    (grid: number[][], sy: number[][], r: number, k: number, activeTool: ToolType) => {
      const applySingle = (rr: number, kk: number) => {
        if (rr < 0 || kk < 0 || rr >= doc.rows || kk >= doc.cols) return;
        if (activeTool === 'e') {
          grid[rr][kk] = 0;
          sy[rr][kk] = 0;
          return;
        }
        if (activeTool === 'n') {
          grid[rr][kk] = -1;
          sy[rr][kk] = 0;
          return;
        }

        const st = allStitches[curSym];
        const span = st?.span && brushMode !== 'c' ? st.span : 1;
        if (span > 1) {
          const startK = Math.min(doc.cols - span, Math.max(0, kk));
          for (let offset = 0; offset < span; offset++) {
            const tk = startK + offset;
            if (tk >= doc.cols) continue;
            if (brushMode !== 's') grid[rr][tk] = curYarn;
            else if (grid[rr][tk] < 0) grid[rr][tk] = curYarn;
            if (brushMode !== 'c') sy[rr][tk] = curSym;
          }
          return;
        }

        if (brushMode !== 's') grid[rr][kk] = curYarn;
        else if (grid[rr][kk] < 0) grid[rr][kk] = curYarn;
        if (brushMode !== 'c') sy[rr][kk] = curSym;
      };

      applySingle(r, k);
      if (symX) applySingle(r, doc.cols - 1 - k);
      if (symY) applySingle(doc.rows - 1 - r, k);
      if (symX && symY) applySingle(doc.rows - 1 - r, doc.cols - 1 - k);
    },
    [doc.rows, doc.cols, allStitches, curSym, brushMode, curYarn, symX, symY]
  );

  const floodFillAt = useCallback(
    (r: number, k: number, baseDoc: KnitDocument): KnitDocument => {
      const grid = baseDoc.grid.map((row) => row.slice());
      const sy = baseDoc.sy.map((row) => row.slice());
      const targetYarn = grid[r][k];
      const targetSym = sy[r][k];
      const writeYarn = brushMode !== 's' ? curYarn : targetYarn < 0 ? curYarn : targetYarn;
      const writeSym = brushMode !== 'c' ? curSym : targetSym;
      if (writeYarn === targetYarn && writeSym === targetSym) return baseDoc;

      const same = (rr: number, kk: number) =>
        brushMode === 'c'
          ? grid[rr][kk] === targetYarn
          : brushMode === 's'
          ? sy[rr][kk] === targetSym
          : grid[rr][kk] === targetYarn && sy[rr][kk] === targetSym;

      const seen = new Set<number>();
      const queue: Array<[number, number]> = [[r, k]];
      while (queue.length) {
        const [rr, kk] = queue.pop()!;
        if (rr < 0 || kk < 0 || rr >= baseDoc.rows || kk >= baseDoc.cols) continue;
        const id = rr * baseDoc.cols + kk;
        if (seen.has(id) || !same(rr, kk)) continue;
        seen.add(id);
        if (brushMode !== 's') grid[rr][kk] = curYarn;
        else if (grid[rr][kk] < 0) grid[rr][kk] = curYarn;
        if (brushMode !== 'c') sy[rr][kk] = curSym;
        queue.push([rr + 1, kk], [rr - 1, kk], [rr, kk + 1], [rr, kk - 1]);
      }

      return { ...baseDoc, grid, sy, updatedAt: Date.now() };
    },
    [brushMode, curYarn, curSym]
  );

  const getCellFromPointer = (clientX: number, clientY: number): [number, number] | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const margin = view === 'g' ? CHART_MARGIN : 12;
    const [w, h] = calcCellDims(doc.cols, doc.rows, doc.gauge, zoom, margin);
    const r = Math.floor((((clientY - rect.top) * canvas.height) / rect.height - margin) / h);
    const k = Math.floor((((clientX - rect.left) * canvas.width) / rect.width - margin) / w);
    return okCell(r, k) ? [r, k] : null;
  };

  const announceCell = (r: number, k: number, d: KnitDocument = doc) => {
    const v = d.grid[r][k];
    const q = d.sy[r][k];
    const rn = (d.mode === 'round' ? (lang === 'hu' ? 'Kör ' : 'Round ') : (lang === 'hu' ? 'Sor ' : 'Row ')) + (d.rows - r);
    const stNum = d.cols - k;
    const stInfo = allStitches[q];
    const stLabel = stInfo ? (lang === 'hu' ? stInfo.titleHu : stInfo.titleEn) : 'k';
    if (v < 0 && q === 0) {
      setStatusMsg(`${rn}, ${stNum}: ${lang === 'hu' ? 'nincs szem' : 'no stitch'}`);
    } else {
      const yarnStr = v < 0 ? (lang === 'hu' ? 'üres' : 'empty') : `${lang === 'hu' ? 'Fonal' : 'Yarn'} ${YARN_LETTERS[v]}`;
      setStatusMsg(`${rn}, ${stNum}: ${yarnStr} · ${stLabel}`);
    }
  };

  const placeStampAt = useCallback(
    (stamp: MotifStamp, r0: number, k0: number) => {
      pushUndo(doc);
      const grid = doc.grid.map((row) => row.slice());
      const sy = doc.sy.map((row) => row.slice());
      for (let r = 0; r < stamp.h; r++) {
        for (let k = 0; k < stamp.w; k++) {
          const tr = r0 + r;
          const tk = k0 + k;
          if (okCell(tr, tk)) {
            const yarn = stamp.g[r][k];
            grid[tr][tk] = yarn < doc.pal.length ? yarn : 0;
            sy[tr][tk] = stamp.s[r][k] < allStitches.length ? stamp.s[r][k] : 0;
          }
        }
      }
      setCursor({ r: r0, k: k0 });
      setSelection({
        r0,
        k0,
        r1: Math.min(doc.rows - 1, r0 + stamp.h - 1),
        k1: Math.min(doc.cols - 1, k0 + stamp.w - 1),
      });
      onChangeDoc({ ...doc, grid, sy, updatedAt: Date.now() });
      setStatusMsg(lang === 'hu' ? `Bélyegző letéve: ${stamp.name}` : `Placed stamp: ${stamp.name}`);
    },
    [doc, allStitches.length, onChangeDoc, pushUndo, lang]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (e.pointerType === 'touch') {
      if (!multiTapRef.current || activePointersRef.current.size === 1) {
        multiTapRef.current = {
          maxCount: activePointersRef.current.size,
          startedAt: performance.now(),
          moved: false,
          starts: new Map([[e.pointerId, { x: e.clientX, y: e.clientY }]]),
        };
      } else {
        multiTapRef.current.maxCount = Math.max(multiTapRef.current.maxCount, activePointersRef.current.size);
        multiTapRef.current.starts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }
    }

    if (activePointersRef.current.size >= 2 && paperRef.current) {
      // Roll back accidental single-cell dot painted when 1st finger landed milliseconds before 2nd finger
      if (touchStrokeRef.current && performance.now() - touchStrokeRef.current.startedAt < 450) {
        const rollback = touchStrokeRef.current;
        onChangeDoc(rollback.baseDoc);
        setUndoStack((prev) => prev.slice(0, rollback.prevUndoLen));
        setRedoStack(rollback.prevRedo);
      }
      touchStrokeRef.current = null;
      isDrawingRef.current = false;
      lastCellRef.current = null;
      shapeStartRef.current = null;
      preShapeDocRef.current = null;
      selAnchorRef.current = null;
      setDragShapeEnd(null);
      setTouchLoupe(null);
      panStartRef.current = null;
      setIsPanning(false);

      if (activePointersRef.current.size === 2) {
        const pts = [...activePointersRef.current.values()];
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        pinchBaseRef.current = {
          dist: Math.max(10, dist),
          zoom,
          midX: (pts[0].x + pts[1].x) / 2,
          midY: (pts[0].y + pts[1].y) / 2,
          sl: paperRef.current.scrollLeft,
          st: paperRef.current.scrollTop,
        };
      }
      return;
    }

    if (knitMode) {
      if (activePointersRef.current.size === 1) {
        const cell = getCellFromPointer(e.clientX, e.clientY);
        if (cell) {
          knitTapRef.current = {
            pointerId: e.pointerId,
            x: e.clientX,
            y: e.clientY,
            startedAt: performance.now(),
            r: cell[0],
          };
        }
      } else {
        knitTapRef.current = null;
      }
      return;
    }

    // Middle mouse, Hand tool / Space-hold drag-to-pan, OR touch finger when Stylus-only palm-rejection is enabled
    if ((effectiveTool === 'h' || e.button === 1 || (stylusOnly && e.pointerType === 'touch')) && paperRef.current) {
      e.preventDefault();
      panStartRef.current = {
        x: e.clientX,
        y: e.clientY,
        sl: paperRef.current.scrollLeft,
        st: paperRef.current.scrollTop,
      };
      setIsPanning(true);
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }

    const cell = getCellFromPointer(e.clientX, e.clientY);
    if (!cell) return;
    const [r, k] = cell;
    setCursor({ r, k });
    if (e.pointerType !== 'touch') {
      setHoverHud({ r, k, clientX: e.clientX, clientY: e.clientY });
      setTouchLoupe(null);
    } else {
      setHoverHud(null);
      setTouchLoupe({ r, k, clientX: e.clientX, clientY: e.clientY });
    }

    // Live Ghost Stamp placement on click/tap
    if (pendingStamp) {
      placeStampAt(pendingStamp, r, k);
      setPendingStamp(null);
      setTouchLoupe(null);
      return;
    }

    if (effectiveTool === 's') {
      selAnchorRef.current = [r, k];
      setSelection({ r0: r, r1: r, k0: k, k1: k });
      setDragShapeEnd([r, k]);
      isDrawingRef.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }

    if (effectiveTool === 'i' || e.altKey) {
      if (doc.grid[r][k] >= 0) {
        setCurYarn(doc.grid[r][k]);
        setCurSym(doc.sy[r][k]);
        setBrushMode('b');
      }
      if (!altHeld) setTool('p');
      announceCell(r, k);
      return;
    }

    if (effectiveTool === 'f') {
      if (e.pointerType === 'touch') {
        touchStrokeRef.current = {
          baseDoc: doc,
          prevUndoLen: undoStack.length,
          prevRedo: redoStack,
          pointerId: e.pointerId,
          startedAt: performance.now(),
        };
      }
      pushUndo(doc);
      const next = floodFillAt(r, k, doc);
      onChangeDoc(next);
      announceCell(r, k, next);
      return;
    }

    if (effectiveTool === 'l' || effectiveTool === 'r') {
      if (e.pointerType === 'touch') {
        touchStrokeRef.current = {
          baseDoc: doc,
          prevUndoLen: undoStack.length,
          prevRedo: redoStack,
          pointerId: e.pointerId,
          startedAt: performance.now(),
        };
      }
      pushUndo(doc);
      preShapeDocRef.current = doc;
      shapeStartRef.current = [r, k];
      setDragShapeEnd([r, k]);
      isDrawingRef.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      const nextGrid = doc.grid.map((row) => row.slice());
      const nextSy = doc.sy.map((row) => row.slice());
      paintCellOnArrays(nextGrid, nextSy, r, k, 'p');
      onChangeDoc({ ...doc, grid: nextGrid, sy: nextSy, updatedAt: Date.now() });
      return;
    }

    if (e.pointerType === 'touch') {
      touchStrokeRef.current = {
        baseDoc: doc,
        prevUndoLen: undoStack.length,
        prevRedo: redoStack,
        pointerId: e.pointerId,
        startedAt: performance.now(),
      };
    }
    pushUndo(doc);
    isDrawingRef.current = true;
    lastCellRef.current = [r, k];
    e.currentTarget.setPointerCapture(e.pointerId);
    const nextGrid = doc.grid.map((row) => row.slice());
    const nextSy = doc.sy.map((row) => row.slice());
    paintCellOnArrays(nextGrid, nextSy, r, k, effectiveTool);
    const nextDoc = { ...doc, grid: nextGrid, sy: nextSy, updatedAt: Date.now() };
    onChangeDoc(nextDoc);
    announceCell(r, k, nextDoc);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activePointersRef.current.has(e.pointerId)) {
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }
    if (e.pointerType === 'touch' && multiTapRef.current && !multiTapRef.current.moved) {
      const st = multiTapRef.current.starts.get(e.pointerId);
      if (st && Math.hypot(e.clientX - st.x, e.clientY - st.y) > 12) {
        multiTapRef.current.moved = true;
      }
    }

    if (activePointersRef.current.size === 2 && pinchBaseRef.current && paperRef.current) {
      manualMobileZoomRef.current = true;
      const pts = [...activePointersRef.current.values()];
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;
      const scale = dist / pinchBaseRef.current.dist;
      setZoom(Math.max(4 / 24, Math.min(3, pinchBaseRef.current.zoom * scale)));
      paperRef.current.scrollLeft = pinchBaseRef.current.sl - (midX - pinchBaseRef.current.midX);
      paperRef.current.scrollTop = pinchBaseRef.current.st - (midY - pinchBaseRef.current.midY);
      return;
    }

    if (panStartRef.current && paperRef.current) {
      paperRef.current.scrollLeft = panStartRef.current.sl - (e.clientX - panStartRef.current.x);
      paperRef.current.scrollTop = panStartRef.current.st - (e.clientY - panStartRef.current.y);
      return;
    }

    const hoverCell = getCellFromPointer(e.clientX, e.clientY);
    if (!knitMode && e.pointerType !== 'touch') {
      if (hoverCell) {
        setHoverHud({ r: hoverCell[0], k: hoverCell[1], clientX: e.clientX, clientY: e.clientY });
      } else if (!isDrawingRef.current) {
        setHoverHud(null);
      }
    } else if (e.pointerType === 'touch') {
      setHoverHud(null);
      if (isDrawingRef.current && hoverCell) {
        setTouchLoupe({ r: hoverCell[0], k: hoverCell[1], clientX: e.clientX, clientY: e.clientY });
      }
    }

    if (!isDrawingRef.current || knitMode || !hoverCell) return;
    const [r, k] = hoverCell;

    if (effectiveTool === 's' && selAnchorRef.current) {
      const [ar, ak] = selAnchorRef.current;
      setDragShapeEnd([r, k]);
      setSelection({
        r0: Math.min(ar, r),
        r1: Math.max(ar, r),
        k0: Math.min(ak, k),
        k1: Math.max(ak, k),
      });
      return;
    }

    if ((effectiveTool === 'l' || effectiveTool === 'r') && shapeStartRef.current && preShapeDocRef.current) {
      const [sr, sk] = shapeStartRef.current;
      setDragShapeEnd([r, k]);
      const base = preShapeDocRef.current;
      const nextGrid = base.grid.map((row) => row.slice());
      const nextSy = base.sy.map((row) => row.slice());
      if (effectiveTool === 'l') {
        for (const [pr, pk] of bresenhamLine(sr, sk, r, k)) {
          paintCellOnArrays(nextGrid, nextSy, pr, pk, 'p');
        }
      } else {
        const r0 = Math.min(sr, r);
        const r1 = Math.max(sr, r);
        const k0 = Math.min(sk, k);
        const k1 = Math.max(sk, k);
        for (let rr = r0; rr <= r1; rr++) {
          for (let kk = k0; kk <= k1; kk++) {
            paintCellOnArrays(nextGrid, nextSy, rr, kk, 'p');
          }
        }
      }
      setCursor({ r, k });
      onChangeDoc({ ...base, grid: nextGrid, sy: nextSy, updatedAt: Date.now() });
      return;
    }

    if ((effectiveTool === 'p' || effectiveTool === 'e' || effectiveTool === 'n') && lastCellRef.current) {
      const [lr, lk] = lastCellRef.current;
      if (lr === r && lk === k) return;
      const nextGrid = doc.grid.map((row) => row.slice());
      const nextSy = doc.sy.map((row) => row.slice());
      for (const [pr, pk] of bresenhamLine(lr, lk, r, k)) {
        paintCellOnArrays(nextGrid, nextSy, pr, pk, effectiveTool);
      }
      lastCellRef.current = [r, k];
      setCursor({ r, k });
      const nextDoc = { ...doc, grid: nextGrid, sy: nextSy, updatedAt: Date.now() };
      onChangeDoc(nextDoc);
      announceCell(r, k, nextDoc);
    }
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLCanvasElement>) => {
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size < 2) pinchBaseRef.current = null;
    if (knitMode && knitTapRef.current?.pointerId === e.pointerId && e.type === 'pointerup') {
      const tap = knitTapRef.current;
      knitTapRef.current = null;
      const dist = Math.hypot(e.clientX - tap.x, e.clientY - tap.y);
      if (dist < 8 && performance.now() - tap.startedAt < 320) {
        const clickedRowNum = doc.rows - tap.r;
        if (clickedRowNum >= 1 && clickedRowNum <= doc.rows) {
          if (clickedRowNum === doc.trk) {
            const nextRow = doc.trk >= doc.rows ? 1 : doc.trk + 1;
            onChangeDoc({ ...doc, trk: nextRow, updatedAt: Date.now() });
            setCycleCurrent((c) => (c >= cycleEvery ? 1 : c + 1));
          } else {
            onChangeDoc({ ...doc, trk: clickedRowNum, updatedAt: Date.now() });
            setStatusMsg(lang === 'hu' ? `${clickedRowNum}. sor kijelölve` : `Row ${clickedRowNum} selected`);
          }
          if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
            try {
              navigator.vibrate(10);
            } catch {
              // ignore haptic errors
            }
          }
        }
      }
      return;
    }
    if (knitMode) {
      knitTapRef.current = null;
      return;
    }
    if (e.pointerType === 'touch') {
      setHoverHud(null);
      setTouchLoupe(null);
      if (touchStrokeRef.current?.pointerId === e.pointerId) {
        touchStrokeRef.current = null;
      }
      if (activePointersRef.current.size === 0 && multiTapRef.current) {
        const tap = multiTapRef.current;
        multiTapRef.current = null;
        if (!knitMode && !tap.moved && performance.now() - tap.startedAt < 320) {
          if (tap.maxCount === 2) {
            handleUndo();
            setStatusMsg(lang === 'hu' ? 'Visszavonva (2 ujjas koppintás)' : 'Undone (2-finger tap)');
          } else if (tap.maxCount === 3) {
            handleRedo();
            setStatusMsg(lang === 'hu' ? 'Újra (3 ujjas koppintás)' : 'Redone (3-finger tap)');
          }
        }
      }
    }
    panStartRef.current = null;
    setIsPanning(false);
    isDrawingRef.current = false;
    lastCellRef.current = null;
    shapeStartRef.current = null;
    preShapeDocRef.current = null;
    setDragShapeEnd(null);
  };

  const runSelectionOp = useCallback(
    (op: 'c' | 'x' | 'p' | 'h' | 'v' | 'f' | 'd') => {
      if (knitMode) return;
      const activeSel =
        selection ??
        (op === 'p' && clipboard ? { r0: cursor.r, r1: cursor.r, k0: cursor.k, k1: cursor.k } : null);
      if (!activeSel) return;

      const { r0, r1, k0, k1 } = activeSel;
      const H = r1 - r0 + 1;
      const W = k1 - k0 + 1;

      if (op === 'c' || op === 'x') {
        const g: number[][] = [];
        const s: number[][] = [];
        for (let r = r0; r <= r1; r++) {
          g.push(doc.grid[r].slice(k0, k1 + 1));
          s.push(doc.sy[r].slice(k0, k1 + 1));
        }
        setClipboard({ h: H, w: W, g, s });
        setStatusMsg(lang === 'hu' ? `Másolva: ${W} × ${H}` : `Copied ${W} × ${H}`);
        if (op === 'c') return;
      }

      if (op === 'p' && !clipboard) return;

      pushUndo(doc);
      const grid = doc.grid.map((row) => row.slice());
      const sy = doc.sy.map((row) => row.slice());

      if (op === 'p' && clipboard) {
        for (let r = 0; r < clipboard.h; r++) {
          for (let k = 0; k < clipboard.w; k++) {
            if (okCell(r0 + r, k0 + k)) {
              grid[r0 + r][k0 + k] = clipboard.g[r][k];
              sy[r0 + r][k0 + k] = clipboard.s[r][k];
            }
          }
        }
        setSelection({
          r0,
          k0,
          r1: Math.min(doc.rows - 1, r0 + clipboard.h - 1),
          k1: Math.min(doc.cols - 1, k0 + clipboard.w - 1),
        });
      } else if (op === 'x' || op === 'd') {
        for (let r = r0; r <= r1; r++) {
          for (let k = k0; k <= k1; k++) {
            grid[r][k] = -1;
            sy[r][k] = 0;
          }
        }
      } else if (op === 'f') {
        for (let r = r0; r <= r1; r++) {
          for (let k = k0; k <= k1; k++) {
            if (brushMode !== 's') grid[r][k] = curYarn;
            else if (grid[r][k] < 0) grid[r][k] = curYarn;
            if (brushMode !== 'c') sy[r][k] = curSym;
          }
        }
      } else if (op === 'h') {
        for (let r = r0; r <= r1; r++) {
          const rg = grid[r].slice(k0, k1 + 1).reverse();
          const rs = sy[r].slice(k0, k1 + 1).reverse().map(swapHorizontalStitch);
          for (let k = 0; k < W; k++) {
            grid[r][k0 + k] = rg[k];
            sy[r][k0 + k] = rs[k];
          }
        }
      } else if (op === 'v') {
        const rg = grid.slice(r0, r1 + 1).map((r) => r.slice(k0, k1 + 1)).reverse();
        const rs = sy.slice(r0, r1 + 1).map((r) => r.slice(k0, k1 + 1)).reverse();
        for (let r = 0; r < H; r++) {
          for (let k = 0; k < W; k++) {
            grid[r0 + r][k0 + k] = rg[r][k];
            sy[r0 + r][k0 + k] = rs[r][k];
          }
        }
      }

      onChangeDoc({ ...doc, grid, sy, updatedAt: Date.now() });
    },
    [knitMode, selection, clipboard, cursor, doc, pushUndo, onChangeDoc, brushMode, curYarn, curSym, lang]
  );

  const handleCanvasKeyDown = (e: React.KeyboardEvent<HTMLCanvasElement>) => {
    if (knitMode) {
      if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'ArrowRight') {
        e.preventDefault();
        const nextRow = doc.trk >= doc.rows ? 1 : doc.trk + 1;
        onChangeDoc({ ...doc, trk: nextRow, updatedAt: Date.now() });
        setCycleCurrent((c) => (c >= cycleEvery ? 1 : c + 1));
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
        e.preventDefault();
        const prevRow = doc.trk <= 1 ? doc.rows : doc.trk - 1;
        onChangeDoc({ ...doc, trk: prevRow, updatedAt: Date.now() });
        setCycleCurrent((c) => (c <= 1 ? cycleEvery : c - 1));
      }
      return;
    }

    if (e.key === 'Escape') {
      setSelection(null);
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      e.shiftKey ? handleRedo() : handleUndo();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
      e.preventDefault();
      handleRedo();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && ['c', 'x', 'v'].includes(e.key.toLowerCase())) {
      e.preventDefault();
      runSelectionOp({ c: 'c', x: 'x', v: 'p' }[e.key.toLowerCase()] as 'c' | 'x' | 'p');
      return;
    }

    const deltas: Record<string, [number, number]> = {
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0],
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1],
    };
    const delta = deltas[e.key];
    if (delta) {
      e.preventDefault();
      const nr = Math.max(0, Math.min(doc.rows - 1, cursor.r + delta[0]));
      const nk = Math.max(0, Math.min(doc.cols - 1, cursor.k + delta[1]));
      if (e.shiftKey) {
        if (!selection) selAnchorRef.current = [cursor.r, cursor.k];
        const [ar, ak] = selAnchorRef.current ?? [cursor.r, cursor.k];
        setSelection({ r0: Math.min(ar, nr), r1: Math.max(ar, nr), k0: Math.min(ak, nk), k1: Math.max(ak, nk) });
      }
      setCursor({ r: nr, k: nk });
      announceCell(nr, nk);
      return;
    }

    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      pushUndo(doc);
      const grid = doc.grid.map((row) => row.slice());
      const sy = doc.sy.map((row) => row.slice());
      paintCellOnArrays(grid, sy, cursor.r, cursor.k, tool === 'n' || tool === 'e' ? tool : 'p');
      const next = { ...doc, grid, sy, updatedAt: Date.now() };
      onChangeDoc(next);
      announceCell(cursor.r, cursor.k, next);
      return;
    }

    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      if (selection) {
        runSelectionOp('d');
      } else {
        pushUndo(doc);
        const grid = doc.grid.map((row) => row.slice());
        const sy = doc.sy.map((row) => row.slice());
        grid[cursor.r][cursor.k] = -1;
        sy[cursor.r][cursor.k] = 0;
        onChangeDoc({ ...doc, grid, sy, updatedAt: Date.now() });
      }
      return;
    }

    const shortcutTool: Record<string, ToolType> = {
      p: 'p',
      e: 'e',
      n: 'n',
      f: 'f',
      i: 'i',
      s: 's',
      h: 'h',
      l: 'l',
      r: 'r',
    };
    const nextTool = shortcutTool[e.key.toLowerCase()];
    if (nextTool && !e.ctrlKey && !e.metaKey) {
      setTool(nextTool);
    }
  };

  const handleResize = () => {
    const nc = Math.min(300, Math.max(2, Math.floor(sizeCols) || 24));
    const nr = Math.min(400, Math.max(2, Math.floor(sizeRows) || 24));
    pushUndo(doc);
    const grid = Array.from({ length: nr }, () => Array(nc).fill(0));
    const sy = Array.from({ length: nr }, () => Array(nc).fill(0));
    const dr = nr - doc.rows;
    const dc = nc - doc.cols;
    for (let r = 0; r < doc.rows; r++) {
      for (let k = 0; k < doc.cols; k++) {
        const rr = r + dr;
        const kk = k + dc;
        if (rr >= 0 && rr < nr && kk >= 0 && kk < nc) {
          grid[rr][kk] = doc.grid[r][k];
          sy[rr][kk] = doc.sy[r][k];
        }
      }
    }
    onChangeDoc({ ...doc, cols: nc, rows: nr, grid, sy, trk: Math.min(doc.trk, nr), updatedAt: Date.now() });
  };

  const handleInsertRow = () => {
    if (doc.rows >= 400) return;
    pushUndo(doc);
    const at = cursor.r;
    const grid = [...doc.grid.slice(0, at), Array(doc.cols).fill(0), ...doc.grid.slice(at)];
    const sy = [...doc.sy.slice(0, at), Array(doc.cols).fill(0), ...doc.sy.slice(at)];
    onChangeDoc({ ...doc, rows: doc.rows + 1, grid, sy, updatedAt: Date.now() });
  };

  const handleDeleteRow = () => {
    if (doc.rows <= 2) return;
    pushUndo(doc);
    const at = cursor.r;
    const grid = doc.grid.filter((_, idx) => idx !== at);
    const sy = doc.sy.filter((_, idx) => idx !== at);
    onChangeDoc({ ...doc, rows: doc.rows - 1, grid, sy, trk: Math.min(doc.trk, doc.rows - 1), updatedAt: Date.now() });
  };

  const handleInsertCol = () => {
    if (doc.cols >= 300) return;
    pushUndo(doc);
    const at = cursor.k;
    const grid = doc.grid.map((row) => [...row.slice(0, at), 0, ...row.slice(at)]);
    const sy = doc.sy.map((row) => [...row.slice(0, at), 0, ...row.slice(at)]);
    onChangeDoc({ ...doc, cols: doc.cols + 1, grid, sy, updatedAt: Date.now() });
  };

  const handleDeleteCol = () => {
    if (doc.cols <= 2) return;
    pushUndo(doc);
    const at = cursor.k;
    const grid = doc.grid.map((row) => row.filter((_, idx) => idx !== at));
    const sy = doc.sy.map((row) => row.filter((_, idx) => idx !== at));
    onChangeDoc({ ...doc, cols: doc.cols - 1, grid, sy, updatedAt: Date.now() });
  };

  const handleClearPattern = useCallback(() => {
    pushUndo(doc);
    setSelection(null);
    onChangeDoc({
      ...doc,
      grid: Array.from({ length: doc.rows }, () => Array(doc.cols).fill(0)),
      sy: Array.from({ length: doc.rows }, () => Array(doc.cols).fill(0)),
      updatedAt: Date.now(),
    });
    setStatusMsg(
      lang === 'hu'
        ? 'Minta törölve — tiszta vászon (visszavonható).'
        : 'Pattern cleared — blank canvas (undoable).'
    );
  }, [doc, pushUndo, onChangeDoc, lang]);

  const handleEdgeRow = useCallback(
    (edge: 'top' | 'bottom', op: 'add' | 'remove') => {
      if (op === 'add') {
        if (doc.rows >= 400) return;
        pushUndo(doc);
        const nextRows = doc.rows + 1;
        const blankRow = Array(doc.cols).fill(0);
        const blankSy = Array(doc.cols).fill(0);
        const grid = edge === 'top' ? [blankRow, ...doc.grid] : [...doc.grid, blankRow];
        const sy = edge === 'top' ? [blankSy, ...doc.sy] : [...doc.sy, blankSy];
        const nextTrk = edge === 'bottom' && doc.trk > 0 ? Math.min(nextRows, doc.trk + 1) : doc.trk;
        onChangeDoc({ ...doc, rows: nextRows, grid, sy, trk: nextTrk, updatedAt: Date.now() });
        if (edge === 'top') setCursor((prev) => ({ ...prev, r: Math.min(nextRows - 1, prev.r + 1) }));
        setStatusMsg(
          lang === 'hu'
            ? `${edge === 'top' ? 'Felül' : 'Alul'}: +1 sor (${nextRows} sor)`
            : `${edge === 'top' ? 'Top' : 'Bottom'}: +1 row (${nextRows} rows)`
        );
      } else {
        if (doc.rows <= 2) return;
        pushUndo(doc);
        const nextRows = doc.rows - 1;
        const grid = edge === 'top' ? doc.grid.slice(1) : doc.grid.slice(0, -1);
        const sy = edge === 'top' ? doc.sy.slice(1) : doc.sy.slice(0, -1);
        const nextTrk = edge === 'bottom' && doc.trk > 1 ? doc.trk - 1 : Math.min(doc.trk, nextRows);
        onChangeDoc({ ...doc, rows: nextRows, grid, sy, trk: nextTrk, updatedAt: Date.now() });
        setCursor((prev) => ({
          ...prev,
          r: Math.max(0, Math.min(nextRows - 1, edge === 'top' ? prev.r - 1 : prev.r)),
        }));
        setStatusMsg(
          lang === 'hu'
            ? `${edge === 'top' ? 'Felül' : 'Alul'}: −1 sor (${nextRows} sor)`
            : `${edge === 'top' ? 'Top' : 'Bottom'}: −1 row (${nextRows} rows)`
        );
      }
    },
    [doc, pushUndo, onChangeDoc, lang]
  );

  const handleEdgeCol = useCallback(
    (edge: 'left' | 'right', op: 'add' | 'remove') => {
      if (op === 'add') {
        if (doc.cols >= 300) return;
        pushUndo(doc);
        const nextCols = doc.cols + 1;
        const grid = doc.grid.map((row) => (edge === 'left' ? [0, ...row] : [...row, 0]));
        const sy = doc.sy.map((row) => (edge === 'left' ? [0, ...row] : [...row, 0]));
        onChangeDoc({ ...doc, cols: nextCols, grid, sy, updatedAt: Date.now() });
        if (edge === 'left') setCursor((prev) => ({ ...prev, k: Math.min(nextCols - 1, prev.k + 1) }));
        setStatusMsg(
          lang === 'hu'
            ? `${edge === 'left' ? 'Balra' : 'Jobbra'}: +1 oszlop (${nextCols} szem)`
            : `${edge === 'left' ? 'Left' : 'Right'}: +1 col (${nextCols} sts)`
        );
      } else {
        if (doc.cols <= 2) return;
        pushUndo(doc);
        const nextCols = doc.cols - 1;
        const grid = doc.grid.map((row) => (edge === 'left' ? row.slice(1) : row.slice(0, -1)));
        const sy = doc.sy.map((row) => (edge === 'left' ? row.slice(1) : row.slice(0, -1)));
        onChangeDoc({ ...doc, cols: nextCols, grid, sy, updatedAt: Date.now() });
        setCursor((prev) => ({
          ...prev,
          k: Math.max(0, Math.min(nextCols - 1, edge === 'left' ? prev.k - 1 : prev.k)),
        }));
        setStatusMsg(
          lang === 'hu'
            ? `${edge === 'left' ? 'Balra' : 'Jobbra'}: −1 oszlop (${nextCols} szem)`
            : `${edge === 'left' ? 'Left' : 'Right'}: −1 col (${nextCols} sts)`
        );
      }
    },
    [doc, pushUndo, onChangeDoc, lang]
  );

  const handleShift = (dr: number, dk: number) => {
    pushUndo(doc);
    const r0 = selection ? selection.r0 : 0;
    const r1 = selection ? selection.r1 : doc.rows - 1;
    const k0 = selection ? selection.k0 : 0;
    const k1 = selection ? selection.k1 : doc.cols - 1;
    const H = r1 - r0 + 1;
    const W = k1 - k0 + 1;

    const grid = doc.grid.map((row) => row.slice());
    const sy = doc.sy.map((row) => row.slice());

    for (let lr = 0; lr < H; lr++) {
      for (let lk = 0; lk < W; lk++) {
        const sr = lr - dr;
        const sk = lk - dk;
        if (shiftWrap) {
          const wr = ((sr % H) + H) % H;
          const wk = ((sk % W) + W) % W;
          grid[r0 + lr][k0 + lk] = doc.grid[r0 + wr][k0 + wk];
          sy[r0 + lr][k0 + lk] = doc.sy[r0 + wr][k0 + wk];
        } else if (sr >= 0 && sr < H && sk >= 0 && sk < W) {
          grid[r0 + lr][k0 + lk] = doc.grid[r0 + sr][k0 + sk];
          sy[r0 + lr][k0 + lk] = doc.sy[r0 + sr][k0 + sk];
        } else {
          grid[r0 + lr][k0 + lk] = 0;
          sy[r0 + lr][k0 + lk] = 0;
        }
      }
    }
    onChangeDoc({ ...doc, grid, sy, updatedAt: Date.now() });
  };

  const handleStretchRows = () => {
    const n = Math.max(2, Math.min(20, Math.floor(stretchEvery) || 5));
    const add = Math.floor(doc.rows / n);
    if (doc.rows + add > 400) {
      setStatusMsg(lang === 'hu' ? 'Legfeljebb 400 sor támogatott.' : '400 rows maximum.');
      return;
    }
    pushUndo(doc);
    const grid: number[][] = [];
    const sy: number[][] = [];
    for (let r = 0; r < doc.rows; r++) {
      grid.push(doc.grid[r].slice());
      sy.push(doc.sy[r].slice());
      if ((r + 1) % n === 0) {
        grid.push(doc.grid[r].slice());
        sy.push(doc.sy[r].slice());
      }
    }
    onChangeDoc({ ...doc, rows: grid.length, grid, sy, updatedAt: Date.now() });
  };

  const handleApplyFillPattern = () => {
    if (fillYarn1 === fillYarn2) {
      setStatusMsg(lang === 'hu' ? 'Válassz két különböző fonalat!' : 'Choose two different yarns!');
      return;
    }
    pushUndo(doc);
    const r0 = selection ? selection.r0 : 0;
    const r1 = selection ? selection.r1 : doc.rows - 1;
    const k0 = selection ? selection.k0 : 0;
    const k1 = selection ? selection.k1 : doc.cols - 1;
    const z = Math.max(1, Math.min(12, Math.floor(fillSize) || 2));
    const grid = doc.grid.map((row) => row.slice());
    for (let r = r0; r <= r1; r++) {
      for (let k = k0; k <= k1; k++) {
        if (grid[r][k] < 0 && doc.sy[r][k] === 0) continue;
        grid[r][k] = buildFillPattern(fillType, doc.rows - 1 - r, doc.cols - 1 - k, z) ? fillYarn2 : fillYarn1;
      }
    }
    onChangeDoc({ ...doc, grid, updatedAt: Date.now() });
  };

  const handleSaveStamp = () => {
    if (!selection) return;
    const { r0, r1, k0, k1 } = selection;
    const g: number[][] = [];
    const s: number[][] = [];
    for (let r = r0; r <= r1; r++) {
      g.push(doc.grid[r].slice(k0, k1 + 1));
      s.push(doc.sy[r].slice(k0, k1 + 1));
    }
    const stamp: MotifStamp = {
      id: `st-${Date.now()}`,
      name: stampName.trim() || `${k1 - k0 + 1}×${r1 - r0 + 1} Motif`,
      w: k1 - k0 + 1,
      h: r1 - r0 + 1,
      g,
      s,
    };
    onChangeStamps([stamp, ...stamps].slice(0, 30));
    setStampName('');
  };

  const handleApplyStamp = (stamp: MotifStamp) => {
    pushUndo(doc);
    const grid = doc.grid.map((row) => row.slice());
    const sy = doc.sy.map((row) => row.slice());
    for (let r = 0; r < stamp.h; r++) {
      for (let k = 0; k < stamp.w; k++) {
        const tr = cursor.r + r;
        const tk = cursor.k + k;
        if (okCell(tr, tk)) {
          const yarn = stamp.g[r][k];
          grid[tr][tk] = yarn < doc.pal.length ? yarn : 0;
          sy[tr][tk] = stamp.s[r][k] < allStitches.length ? stamp.s[r][k] : 0;
        }
      }
    }
    setSelection({
      r0: cursor.r,
      k0: cursor.k,
      r1: Math.min(doc.rows - 1, cursor.r + stamp.h - 1),
      k1: Math.min(doc.cols - 1, cursor.k + stamp.w - 1),
    });
    onChangeDoc({ ...doc, grid, sy, updatedAt: Date.now() });
  };

  const enableWakeLock = useCallback(async () => {
    if (!('wakeLock' in navigator)) {
      setStatusMsg(lang === 'hu' ? 'A böngésző nem támogatja a képernyő ébren tartását.' : 'Browser does not support Screen Wake Lock.');
      return;
    }
    try {
      const sentinel = await navigator.wakeLock.request('screen');
      wakeLockRef.current = sentinel;
      setWakeActive(true);
      sentinel.addEventListener('release', () => {
        wakeLockRef.current = null;
        setWakeActive(false);
      });
    } catch {
      setWakeActive(false);
    }
  }, [lang]);

  const toggleWakeLock = async () => {
    if (wakeLockRef.current) {
      wantWakeRef.current = false;
      await wakeLockRef.current.release();
    } else {
      wantWakeRef.current = true;
      await enableWakeLock();
    }
  };

  useEffect(() => {
    const onVis = () => {
      if (wantWakeRef.current && !wakeLockRef.current && document.visibilityState === 'visible') {
        enableWakeLock();
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      wakeLockRef.current?.release().catch(() => {});
    };
  }, [enableWakeLock]);

  const generateRowInstructions = () => {
    const used = new Set<string>();
    const lines: string[] = [];
    for (let n = 1; n <= doc.rows; n++) {
      const res = rowToInstructions(n, doc.grid, doc.sy, doc.cols, doc.rows, doc.mode, allStitches, soloYarn);
      res.usedCodes.forEach((c) => used.add(c));
      const tag = doc.mode === 'round' ? '' : isWrongSide(n, doc.mode) ? ' (WS)' : ' (RS)';
      lines.push(`${doc.mode === 'round' ? 'Round' : 'Row'} ${n}${tag}: ${res.text}`);
    }
    const header = `${doc.nm} – ${doc.cols} × ${doc.rows} (${formatDimensionsCm(doc.cols, doc.rows, doc.gauge)})\nGauge: ${doc.gauge.s} sts × ${doc.gauge.r} rows / 10 cm\nYarns: ${doc.pal.map((c, i) => `${YARN_LETTERS[i]}=${c}`).join(', ')}\n\n`;
    setInstructionsText(header + lines.join('\n') + '\n');
    setParseErrors([]);
  };

  const applyInstructionsToGrid = () => {
    const { parsed, errors } = parseInstructionsToGrid(
      instructionsText,
      doc.cols,
      doc.rows,
      doc.pal.length,
      doc.mode,
      allStitches
    );
    if (errors.length > 0 || parsed.length === 0) {
      setParseErrors(errors.length ? errors.slice(0, 6) : ['No valid row lines found (start lines with "Row 1:" or "Round 1:").']);
      return;
    }
    setParseErrors([]);
    pushUndo(doc);
    const grid = doc.grid.map((row) => row.slice());
    const sy = doc.sy.map((row) => row.slice());
    parsed.forEach(({ rowNum, cells }) => {
      for (let k = 0; k < doc.cols; k++) {
        grid[doc.rows - rowNum][k] = cells[k][0];
        sy[doc.rows - rowNum][k] = cells[k][1];
      }
    });
    onChangeDoc({ ...doc, grid, sy, updatedAt: Date.now() });
    setStatusMsg(lang === 'hu' ? `${parsed.length} sor frissítve.` : `Updated ${parsed.length} rows from instructions.`);
  };

  const handleSaveKnitFile = () => {
    const payload = {
      app: 'knitworkshop',
      v: 2,
      id: doc.id,
      nm: doc.nm,
      cols: doc.cols,
      rows: doc.rows,
      pal: doc.pal,
      grid: doc.grid,
      sy: doc.sy,
      mode: doc.mode,
      gauge: doc.gauge,
      trk: doc.trk,
      cus: doc.cus,
    };
    triggerBlobDownload(new Blob([JSON.stringify(payload)], { type: 'application/json' }), `${safeFilename(doc.nm)}.knit`);
  };

  const handleOpenImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type) || file.size > 8_000_000) {
      setStatusMsg(lang === 'hu' ? 'Csak PNG, JPEG, WebP vagy GIF kép (max 8 MB) tölthető be.' : 'Only PNG, JPEG, WebP or GIF up to 8 MB supported.');
      return;
    }
    if (!(await sniffImageMagic(file))) {
      setStatusMsg(lang === 'hu' ? 'Érvénytelen képfájl.' : 'Invalid image signature.');
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      if (img.naturalWidth * img.naturalHeight > 5e7) {
        setStatusMsg(lang === 'hu' ? 'Túl nagy felbontású kép.' : 'Image exceeds 50 MP limit.');
        return;
      }
      setPendingImageEl(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setStatusMsg(lang === 'hu' ? 'A kép nem olvasható.' : 'Image could not be read.');
    };
    img.src = url;
  };

  const handleAddCustomStitch = () => {
    const code = csCode.trim().toLowerCase();
    if (
      !/^[a-z][a-z0-9]{0,7}$/.test(code) ||
      !csGlyph.trim() ||
      code === 'empty' ||
      allStitches.some((s) => s.code.toLowerCase() === code) ||
      ['p2tog', 'ssp'].includes(code)
    ) {
      setCsMsg(lang === 'hu' ? 'Adj meg egy egyedi rövid kódot (1–8 betű) és jelet.' : 'Provide a unique 1–8 char code and symbol.');
      return;
    }
    if (doc.cus.length >= 25) {
      setCsMsg(lang === 'hu' ? 'Elérted a 25 egyedi szemjel limitet.' : 'Maximum 25 custom stitches reached.');
      return;
    }
    const sanitized = sanitizeCustomStitch({ n: code, g: csGlyph.trim(), t: csName.trim() || code, u: csUses, m: csMakes });
    if (!sanitized) return;
    pushUndo(doc);
    onChangeDoc({ ...doc, cus: [...doc.cus, sanitized], updatedAt: Date.now() });
    setCsName('');
    setCsCode('');
    setCsGlyph('');
    setCsMsg(lang === 'hu' ? `Hozzáadva: ${sanitized.n}` : `Added custom stitch "${sanitized.n}".`);
  };

  const trackerText = useMemo(() => {
    if (!doc.trk || doc.trk < 1 || doc.trk > doc.rows) return t.tracker.turnedOff;
    const rowLabel =
      doc.mode === 'round'
        ? `${lang === 'hu' ? 'Kör' : 'Round'} ${doc.trk} (${lang === 'hu' ? 'jobbról balra' : 'R→L'})`
        : `${lang === 'hu' ? 'Sor' : 'Row'} ${doc.trk} (${
            isWrongSide(doc.trk, doc.mode) ? (lang === 'hu' ? 'visszája' : 'WS') : lang === 'hu' ? 'színe' : 'RS'
          }, ${isRightToLeft(doc.trk, doc.mode) ? '←' : '→'})`;
    const inst = rowToInstructions(doc.trk, doc.grid, doc.sy, doc.cols, doc.rows, doc.mode, allStitches, soloYarn).text;
    return `${rowLabel}: ${inst}`;
  }, [doc.trk, doc.rows, doc.mode, doc.grid, doc.sy, doc.cols, allStitches, soloYarn, lang, t.tracker.turnedOff]);

  const trackerChunks = useMemo(() => {
    if (!doc.trk || doc.trk < 1 || doc.trk > doc.rows) return [];
    return rowToStepChunks(doc.trk, doc.grid, doc.sy, doc.cols, doc.rows, doc.mode, allStitches);
  }, [doc.trk, doc.rows, doc.grid, doc.sy, doc.cols, doc.mode, allStitches]);

  const activeCursorRow = doc.rows - cursor.r;
  const activeCursorCol = doc.cols - cursor.k;

  const livePatternRows = useMemo(() => {
    const items: Array<{ rowNum: number; tag: string; text: string; isWrong: boolean }> = [];
    for (let n = 1; n <= doc.rows; n++) {
      const res = rowToInstructions(n, doc.grid, doc.sy, doc.cols, doc.rows, doc.mode, allStitches, soloYarn);
      const ws = isWrongSide(n, doc.mode);
      const tag =
        doc.mode === 'round'
          ? lang === 'hu'
            ? 'kör ←'
            : 'rnd ←'
          : ws
          ? lang === 'hu'
            ? 'vissza →'
            : 'WS →'
          : lang === 'hu'
          ? 'színe ←'
          : 'RS ←';
      items.push({ rowNum: n, tag, text: res.text, isWrong: ws });
    }
    return items;
  }, [doc.rows, doc.grid, doc.sy, doc.cols, doc.mode, allStitches, soloYarn, lang]);

  const fullLiveText = useMemo(() => {
    const header = `${doc.nm} – ${doc.cols} × ${doc.rows} (${formatDimensionsCm(doc.cols, doc.rows, doc.gauge)})\nGauge: ${doc.gauge.s} sts × ${doc.gauge.r} rows / 10 cm\nYarns: ${doc.pal.map((c, i) => `${YARN_LETTERS[i]}=${c}`).join(', ')}\n\n`;
    const body = livePatternRows
      .map((item) => {
        const prefix = doc.mode === 'round' ? 'Round' : 'Row';
        const tagEn = doc.mode === 'round' ? '' : item.isWrong ? ' (WS)' : ' (RS)';
        return `${prefix} ${item.rowNum}${tagEn}: ${item.text}`;
      })
      .join('\n');
    return `${header}${body}\n`;
  }, [doc.nm, doc.cols, doc.rows, doc.gauge, doc.pal, doc.mode, livePatternRows]);

  const usedLegendStitches = useMemo(() => {
    const used = new Set<number>([0, curSym]);
    for (let r = 0; r < doc.rows; r++) {
      for (let k = 0; k < doc.cols; k++) {
        used.add(doc.sy[r][k] ?? 0);
      }
    }
    return allStitches.filter((st) => used.has(st.idx));
  }, [doc.sy, doc.rows, doc.cols, allStitches, curSym]);

  const toolButtons: Array<{ id: ToolType; icon: React.ComponentType<{ className?: string }>; label: string; keyHint: string }> = [
    { id: 'p', icon: Pencil, label: t.tools.p, keyHint: 'P' },
    { id: 'e', icon: Eraser, label: t.tools.e, keyHint: 'E' },
    { id: 'n', icon: Ban, label: t.tools.n, keyHint: 'N' },
    { id: 'f', icon: PaintBucket, label: t.tools.f, keyHint: 'F' },
    { id: 'l', icon: Slash, label: t.tools.l, keyHint: 'L' },
    { id: 'r', icon: Square, label: t.tools.r, keyHint: 'R' },
    { id: 'i', icon: Pipette, label: t.tools.i, keyHint: 'I' },
    { id: 's', icon: SquareDashed, label: t.tools.s, keyHint: 'S' },
    { id: 'h', icon: Hand, label: t.tools.h, keyHint: 'H' },
  ];

  const curToolMeta = toolButtons.find((item) => item.id === effectiveTool);
  const activeRowAnalysis = analysis.rows.find((r) => r.rowNum === activeCursorRow);
  const activeLiveRow = livePatternRows.find((r) => r.rowNum === activeCursorRow);

  const scrollToChartRow = useCallback(
    (rowNum: number) => {
      const container = paperRef.current;
      const canvas = canvasRef.current;
      if (!container || !canvas || rowNum < 1 || rowNum > doc.rows) return;
      const margin = view === 'g' ? CHART_MARGIN : 12;
      const [, h] = calcCellDims(doc.cols, doc.rows, doc.gauge, zoom, margin);
      const rIdx = doc.rows - rowNum;
      const rowTopInCanvas = margin + rIdx * h;
      const scaleY = canvas.getBoundingClientRect().height / Math.max(1, canvas.height);
      const canvasOffsetTop = canvas.offsetTop;
      const targetCenter = canvasOffsetTop + (rowTopInCanvas + h / 2) * scaleY;
      const desiredTop = Math.max(0, targetCenter - container.clientHeight / 2);
      container.scrollTo({ top: desiredTop, behavior: 'smooth' });
    },
    [doc.cols, doc.rows, doc.gauge, zoom, view]
  );

  useEffect(() => {
    if (!knitMode || doc.trk < 1 || doc.trk > doc.rows) return;
    const id = window.requestAnimationFrame(() => scrollToChartRow(doc.trk));
    return () => window.cancelAnimationFrame(id);
  }, [knitMode, doc.trk, doc.rows, scrollToChartRow]);

  const jumpToFirstIssue = useCallback(() => {
    const targetRow = analysis.mismatchRows[0] ?? analysis.floatRows[0];
    if (!targetRow) return;
    const rIdx = Math.max(0, Math.min(doc.rows - 1, doc.rows - targetRow));
    setCursor((prev) => ({ ...prev, r: rIdx }));
    setTouchSheet(null);
    setInspectorModalOpen(true);
    window.requestAnimationFrame(() => scrollToChartRow(targetRow));
  }, [analysis.mismatchRows, analysis.floatRows, doc.rows, scrollToChartRow]);

  const cycleReached = cycleCurrent >= cycleEvery;
  const advanceKnitRow = useCallback(() => {
    const nextRow = doc.trk >= doc.rows ? 1 : doc.trk + 1;
    onChangeDoc({ ...doc, trk: nextRow, updatedAt: Date.now() });
    setCycleCurrent((c) => (c >= cycleEvery ? 1 : c + 1));
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(10);
      } catch {
        // ignore haptic errors
      }
    }
  }, [doc, onChangeDoc, cycleEvery]);

  const retreatKnitRow = useCallback(() => {
    const prevRow = doc.trk <= 1 ? doc.rows : doc.trk - 1;
    onChangeDoc({ ...doc, trk: prevRow, updatedAt: Date.now() });
    setCycleCurrent((c) => (c <= 1 ? cycleEvery : c - 1));
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(8);
      } catch {
        // ignore haptic errors
      }
    }
  }, [doc, onChangeDoc, cycleEvery]);

  const dragDims = useMemo(() => {
    if (effectiveTool === 's' && selection) {
      return { w: selection.k1 - selection.k0 + 1, h: selection.r1 - selection.r0 + 1 };
    }
    if ((effectiveTool === 'l' || effectiveTool === 'r') && shapeStartRef.current && dragShapeEnd) {
      return {
        w: Math.abs(dragShapeEnd[1] - shapeStartRef.current[1]) + 1,
        h: Math.abs(dragShapeEnd[0] - shapeStartRef.current[0]) + 1,
      };
    }
    return null;
  }, [effectiveTool, selection, dragShapeEnd]);

  const commandItems = useMemo(
    () => [
      {
        id: 'zen',
        group: lang === 'hu' ? 'Nézet' : 'View',
        label: zenMode ? (lang === 'hu' ? 'Teljes panelek visszaállítása (Tab)' : 'Exit Zen mode (Tab)') : lang === 'hu' ? 'Zen mód — csak vászon (Tab)' : 'Zen mode — canvas only (Tab)',
        run: () => setZenMode((v) => !v),
      },
      {
        id: 'knit',
        group: lang === 'hu' ? 'Mód' : 'Mode',
        label: knitMode ? t.toolbar.exitKnitMode : t.toolbar.knitMode,
        run: () => {
          const next = !knitMode;
          setActiveDrawer(null);
          setKnitMode(next);
          if (next && doc.trk === 0) onChangeDoc({ ...doc, trk: 1, updatedAt: Date.now() });
        },
      },
      {
        id: 'letters',
        group: lang === 'hu' ? 'Akadálymentesség' : 'Accessibility',
        label: showYarnLetters
          ? lang === 'hu'
            ? 'Fonalbetűk (A/B) elrejtése a rácson'
            : 'Hide yarn letters (A/B) on grid'
          : lang === 'hu'
          ? 'Fonalbetűk (A/B) megjelenítése a rácson'
          : 'Show yarn letters (A/B) on grid',
        run: () => setShowYarnLetters((v) => !v),
      },
      {
        id: 'fit',
        group: lang === 'hu' ? 'Nézet' : 'View',
        label: lang === 'hu' ? 'Rács igazítása a képernyőhöz' : 'Fit chart to viewport',
        run: () => {
          manualMobileZoomRef.current = false;
          setZoom(computeFitZoom());
        },
      },
      {
        id: 'clear-pattern',
        group: lang === 'hu' ? 'Vászon' : 'Canvas',
        label: lang === 'hu' ? 'Minta törlése (tiszta vászon)' : 'Clear pattern (blank canvas)',
        run: () => handleClearPattern(),
      },
      {
        id: 'add-row-top',
        group: lang === 'hu' ? 'Vászon' : 'Canvas',
        label: lang === 'hu' ? '+1 sor felül' : '+1 row on top',
        run: () => handleEdgeRow('top', 'add'),
      },
      {
        id: 'add-row-bottom',
        group: lang === 'hu' ? 'Vászon' : 'Canvas',
        label: lang === 'hu' ? '+1 sor alul' : '+1 row on bottom',
        run: () => handleEdgeRow('bottom', 'add'),
      },
      {
        id: 'add-col-left',
        group: lang === 'hu' ? 'Vászon' : 'Canvas',
        label: lang === 'hu' ? '+1 oszlop balra' : '+1 column on left',
        run: () => handleEdgeCol('left', 'add'),
      },
      {
        id: 'add-col-right',
        group: lang === 'hu' ? 'Vászon' : 'Canvas',
        label: lang === 'hu' ? '+1 oszlop jobbra' : '+1 column on right',
        run: () => handleEdgeCol('right', 'add'),
      },
      {
        id: 'view-toggle',
        group: lang === 'hu' ? 'Nézet' : 'View',
        label: view === 'g' ? (lang === 'hu' ? 'Váltás kötött képre' : 'Switch to Knitted view') : lang === 'hu' ? 'Váltás rácsnézetre' : 'Switch to Grid view',
        run: () => setView((v) => (v === 'g' ? 'k' : 'g')),
      },
      {
        id: 'custom-stitch',
        group: lang === 'hu' ? 'Eszközök' : 'Tools',
        label: t.panels.addCustomStitch,
        run: () => setCustomStitchModalOpen(true),
      },
      {
        id: 'grid-editor',
        group: lang === 'hu' ? 'Minta' : 'Pattern',
        label: lang === 'hu' ? 'Szöveg ↔ Rács szerkesztő' : 'Text ↔ Grid editor',
        run: () => {
          if (!instructionsText.trim()) generateRowInstructions();
          setGridEditorModalOpen(true);
        },
      },
      {
        id: 'toggle-left',
        group: lang === 'hu' ? 'Nézet' : 'View',
        label: leftCompact ? (lang === 'hu' ? 'Bal eszköztár kinyitása' : 'Expand left panel') : (lang === 'hu' ? 'Bal eszköztár bezárása' : 'Collapse left panel'),
        run: () => {
          setZenMode(false);
          setLeftCompact((v) => !v);
        },
      },
      {
        id: 'toggle-symbols',
        group: lang === 'hu' ? 'Nézet' : 'View',
        label: symbolsCompact ? (lang === 'hu' ? 'Szemjelek oszlop kinyitása' : 'Open stitch symbols panel') : (lang === 'hu' ? 'Szemjelek oszlop bezárása' : 'Close stitch symbols panel'),
        run: () => {
          setZenMode(false);
          setSymbolsCompact((v) => !v);
        },
      },
      {
        id: 'open-inspector',
        group: lang === 'hu' ? 'Minta' : 'Pattern',
        label: lang === 'hu' ? 'Minta és ellenőrzés megnyitása' : 'Open Pattern & Checks',
        run: () => setInspectorModalOpen(true),
      },
      {
        id: 'fills',
        group: lang === 'hu' ? 'Eszközök' : 'Tools',
        label: lang === 'hu' ? 'Kitöltések és motívumok megnyitása' : 'Open Fills & Motifs',
        run: () => {
          setPatternSizeOpen(false);
          setActiveDrawer('fills');
        },
      },
      {
        id: 'pattern',
        group: lang === 'hu' ? 'Projekt' : 'Pattern',
        label: lang === 'hu' ? 'Beállítások és export megnyitása' : 'Open Pattern & Export',
        run: () => {
          setPatternSizeOpen(false);
          setActiveDrawer('pattern');
        },
      },
      {
        id: 'export-png',
        group: 'Export',
        label: t.export.png,
        run: () => {
          setPngPreviewUrl(exportPNGDataUrl(doc, allStitches, lang));
          setActiveDrawer('pattern');
        },
      },
      {
        id: 'export-pdf-c',
        group: 'Export',
        label: t.export.pdfColor,
        run: async () => {
          const blob = await buildPdfBlob(doc, false, false, allStitches, lang);
          triggerBlobDownload(blob, `${safeFilename(doc.nm)}.pdf`);
        },
      },
      {
        id: 'export-pdf-bw',
        group: 'Export',
        label: t.export.pdfBw,
        run: async () => {
          const blob = await buildPdfBlob(doc, true, false, allStitches, lang);
          triggerBlobDownload(blob, `${safeFilename(doc.nm)}-bw.pdf`);
        },
      },
      {
        id: 'copy-txt',
        group: 'Export',
        label: lang === 'hu' ? 'Írott minta másolása vágólapra' : 'Copy written pattern to clipboard',
        run: () => {
          navigator.clipboard?.writeText(fullLiveText).catch(() => {});
          setStatusMsg(lang === 'hu' ? 'Szöveges leírás másolva.' : 'Pattern instructions copied.');
        },
      },
      {
        id: 'img-import',
        group: lang === 'hu' ? 'Import' : 'Import',
        label: t.export.imgImport,
        run: () => imgFileInputRef.current?.click(),
      },
      {
        id: 'new-pat',
        group: lang === 'hu' ? 'Projekt' : 'Pattern',
        label: t.panels.newPattern,
        run: () => onNewBlank(),
      },
      {
        id: 'undo',
        group: lang === 'hu' ? 'Szerkesztés' : 'Edit',
        label: `${t.toolbar.undo} (Ctrl+Z)`,
        run: () => handleUndo(),
      },
      {
        id: 'redo',
        group: lang === 'hu' ? 'Szerkesztés' : 'Edit',
        label: `${t.toolbar.redo} (Ctrl+Y)`,
        run: () => handleRedo(),
      },
      {
        id: 'theme',
        group: lang === 'hu' ? 'Megjelenés' : 'Appearance',
        label: theme === 'dark' ? t.toolbar.lightMode : t.toolbar.darkMode,
        run: () => onToggleTheme(),
      },
      {
        id: 'lang',
        group: lang === 'hu' ? 'Megjelenés' : 'Appearance',
        label: t.toolbar.langTitle,
        run: () => onToggleLang(),
      },
    ],
    [
      lang,
      zenMode,
      knitMode,
      leftCompact,
      symbolsCompact,
      t,
      doc,
      onChangeDoc,
      showYarnLetters,
      computeFitZoom,
      view,
      allStitches,
      fullLiveText,
      onNewBlank,
      handleClearPattern,
      handleEdgeRow,
      handleEdgeCol,
      handleUndo,
      handleRedo,
      theme,
      onToggleTheme,
      onToggleLang,
    ]
  );

  const filteredCommands = useMemo(() => {
    const q = commandQuery.trim().toLowerCase();
    if (!q) return commandItems;
    return commandItems.filter(
      (item) => item.label.toLowerCase().includes(q) || item.group.toLowerCase().includes(q)
    );
  }, [commandItems, commandQuery]);

  return (
    <div className="w-full h-full min-h-0 flex flex-col gap-1.5 sm:gap-2 overflow-hidden">
      {/* Hidden file inputs kept mounted so triggers work cleanly */}
      <input
        ref={imgFileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        hidden
        onChange={(e) => {
          handleOpenImageFile(e);
          setActiveDrawer(null);
        }}
      />
      <input
        ref={knitFileInputRef}
        type="file"
        accept=".knit,application/json"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          const reader = new FileReader();
          reader.onload = () => {
            try {
              const raw = JSON.parse(String(reader.result));
              const imported = raw && raw.cols ? raw : null;
              if (imported) {
                const valid = validDoc(imported, doc.gauge);
                if (!valid) {
                  setStatusMsg(lang === 'hu' ? 'Érvénytelen .knit fájl.' : 'Invalid .knit file.');
                  return;
                }
                pushUndo(doc);
                onChangeDoc({ ...valid, id: doc.id, updatedAt: Date.now() });
                setActiveDrawer(null);
              }
            } catch {
              setStatusMsg(lang === 'hu' ? 'Érvénytelen .knit fájl.' : 'Invalid .knit file.');
            }
          };
          reader.readAsText(file);
        }}
      />

      {/* SINGLE LINEAR BREADCRUMB TOP HEADER ISLAND */}
      <header className="shrink-0 h-11 rounded-kw-lg bg-surface shadow-[var(--kw-island-light),var(--kw-shadow-sm)] px-2.5 sm:px-3.5 flex items-center justify-between gap-2">
        {/* Left: Breadcrumb (Knit Workshop / Pattern name · dimensions · cm) + issue badge */}
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <span className="hidden sm:inline text-xs font-medium text-ink-muted shrink-0">
            Knit Workshop
          </span>
          <span className="hidden sm:inline text-xs text-ink-muted/50 shrink-0">/</span>
          <button
            type="button"
            onClick={onOpenLibrary}
            title={lang === 'hu' ? 'Minták megnyitása / váltás' : 'Open or switch pattern'}
            className="text-xs sm:text-sm font-semibold text-ink hover:text-fn-file-ink truncate max-w-[130px] sm:max-w-[200px] cursor-pointer transition-colors"
          >
            {doc.nm}
          </button>
          <span className="text-xs text-ink-muted/50 shrink-0">·</span>
          <button
            type="button"
            onClick={() => {
              if (typeof window !== 'undefined' && window.innerWidth >= 768) {
                onChangeDesignerSection('canvas');
                setLeftCompact(false);
                setZenMode(false);
              } else {
                setPatternSizeOpen(true);
                setActiveDrawer('pattern');
              }
            }}
            title={`${lang === 'hu' ? 'Vászon mérete és kötéspróba' : 'Canvas size & gauge'} · ${formatDimensionsCm(doc.cols, doc.rows, doc.gauge)}`}
            className="font-mono text-[11px] font-medium text-ink-muted hover:text-ink tabular-nums shrink-0 cursor-pointer transition-colors"
          >
            {doc.cols}×{doc.rows}
            <span className="hidden xl:inline"> · {formatDimensionsCm(doc.cols, doc.rows, doc.gauge)}</span>
          </button>

          {(analysis.mismatchRows.length > 0 || analysis.floatRows.length > 0) && (
            <Button
              variant={analysis.mismatchRows.length > 0 ? 'danger' : 'secondary'}
              size="sm"
              fn={analysis.mismatchRows.length > 0 ? 'danger' : 'file'}
              onClick={jumpToFirstIssue}
              title={
                analysis.mismatchRows.length > 0
                  ? lang === 'hu'
                    ? `Szemszám-hiba (${analysis.mismatchRows[0]}. sor) — kattints az ellenőrzéshez`
                    : `Stitch count error (row ${analysis.mismatchRows[0]}) — click to inspect`
                  : lang === 'hu'
                  ? `Hosszú lebegő szál (${analysis.floatRows[0]}. sor) — kattints a részletekért`
                  : `Long float warning (row ${analysis.floatRows[0]}) — click to inspect`
              }
              className="min-h-[28px] px-2 font-mono text-[11px] font-semibold tabular-nums shrink-0"
            >
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>
                {analysis.mismatchRows.length > 0
                  ? `${analysis.mismatchRows.length}`
                  : `${analysis.floatRows.length}`}
              </span>
            </Button>
          )}
        </div>

        {/* Center (Desktop lg+): Calm Linear view & zoom controls */}
        <div className="hidden lg:flex items-center gap-1 min-w-0">
          {!knitMode && (
            <>
              <Button
                variant="icon"
                size="iconSm"
                fn="draw"
                disabled={undoStack.length === 0}
                onClick={handleUndo}
                title={`${t.toolbar.undo} (Ctrl+Z)`}
                aria-label={t.toolbar.undo}
              >
                <Undo2 className="w-4 h-4" />
              </Button>
              <Button
                variant="icon"
                size="iconSm"
                fn="draw"
                disabled={redoStack.length === 0}
                onClick={handleRedo}
                title={`${t.toolbar.redo} (Ctrl+Y)`}
                aria-label={t.toolbar.redo}
              >
                <Redo2 className="w-4 h-4" />
              </Button>
            </>
          )}

          <Button
            variant="icon"
            size="iconSm"
            fn="canvas"
            onClick={() => setZoom((z) => Math.max(0.15, z / 1.25))}
            aria-label={t.toolbar.zoomOut}
          >
            <ZoomOut className="w-4 h-4" />
          </Button>
          <span className="min-w-[38px] text-center font-mono text-[11px] font-semibold tabular-nums text-ink-secondary shrink-0">
            {Math.round(zoom * 100)}%
          </span>
          <Button
            variant="icon"
            size="iconSm"
            fn="canvas"
            onClick={() => setZoom((z) => Math.min(3, z * 1.25))}
            aria-label={t.toolbar.zoomIn}
          >
            <ZoomIn className="w-4 h-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            fn="canvas"
            onClick={() => {
              manualMobileZoomRef.current = false;
              setZoom(computeFitZoom());
            }}
            className="min-h-[28px] px-2 text-xs"
          >
            {t.toolbar.fit}
          </Button>

          <SegmentedControl className="shrink-0">
            <ToggleButton layout="seg" tone="neutral" fn="canvas" pressed={view === 'g'} onClick={() => setView('g')}>
              {t.toolbar.grid}
            </ToggleButton>
            <ToggleButton layout="seg" tone="neutral" fn="canvas" pressed={view === 'k'} onClick={() => setView('k')}>
              {t.toolbar.knitted}
            </ToggleButton>
          </SegmentedControl>

          <Button
            variant={showYarnLetters ? 'soft' : 'ghost'}
            size="sm"
            fn="canvas"
            aria-pressed={showYarnLetters}
            onClick={() => setShowYarnLetters((v) => !v)}
            title={lang === 'hu' ? 'Fonalbetűk (A/B/C) mutatása a rácson' : 'Show yarn letters (A/B/C) inside cells'}
            className="min-h-[28px] px-2"
          >
            <span className="font-mono font-semibold text-xs">A/B</span>
          </Button>

          {!knitMode && (
            <Button
              variant={zenMode ? 'soft' : 'ghost'}
              size="sm"
              fn="canvas"
              aria-pressed={zenMode}
              onClick={() => setZenMode((v) => !v)}
              title={lang === 'hu' ? 'Zen mód — oldalsávok elrejtése (Tab)' : 'Zen mode — hide sidebars (Tab)'}
              aria-label={lang === 'hu' ? 'Zen mód' : 'Zen mode'}
              className="min-h-[28px] px-2"
            >
              {zenMode ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </Button>
          )}
        </div>

        {/* Right: Quick Checks, Ctrl+K, Műveletek menu, Knit Mode */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {!knitMode && (
            <Button
              variant={inspectorModalOpen ? 'soft' : 'ghost'}
              size="sm"
              fn="knit"
              aria-expanded={inspectorModalOpen}
              onClick={() => setInspectorModalOpen(true)}
              title={t.toolbar.rightPanel}
              className="hidden md:inline-flex min-h-[30px] px-2.5"
            >
              <ClipboardCheck className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden xl:inline">{lang === 'hu' ? 'Ellenőrzés' : 'Checks'}</span>
            </Button>
          )}

          <Button
            variant="ghost"
            size="sm"
            fn="file"
            onClick={() => {
              setCommandQuery('');
              setCommandOpen(true);
            }}
            title={lang === 'hu' ? 'Parancspaletta (Ctrl+K)' : 'Command Palette (Ctrl+K)'}
            aria-label={lang === 'hu' ? 'Parancspaletta (Ctrl+K)' : 'Command Palette (Ctrl+K)'}
            className="hidden xl:inline-flex min-h-[30px] px-2"
          >
            <Command className="w-3.5 h-3.5 shrink-0" />
            <span className="font-mono text-[11px] font-medium">Ctrl+K</span>
          </Button>

          {!knitMode && (
            <div ref={topMenuRef} className="relative">
              <Button
                variant={topMenuOpen ? 'soft' : 'secondary'}
                size="sm"
                fn="file"
                aria-haspopup="menu"
                aria-expanded={topMenuOpen}
                aria-label={lang === 'hu' ? 'Műveletek' : 'Actions'}
                onClick={() => setTopMenuOpen((v) => !v)}
                className="min-h-[30px] px-2 sm:px-2.5"
              >
                <Menu className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">{lang === 'hu' ? 'Műveletek' : 'Actions'}</span>
                <ChevronDown className={cn('w-3.5 h-3.5 shrink-0 transition-transform duration-150', topMenuOpen && 'rotate-180')} />
              </Button>

              {topMenuOpen && (
                <div
                  role="menu"
                  aria-label={lang === 'hu' ? 'Munkaterület műveletek' : 'Workspace actions'}
                  style={{
                    left: topMenuPos.left,
                    top: topMenuPos.top,
                    maxHeight: topMenuPos.maxHeight,
                  }}
                  className="fixed w-[min(272px,calc(100vw-16px))] overflow-y-auto rounded-kw-lg border-0 bg-surface shadow-[var(--kw-island-light),var(--kw-shadow-lg)] py-1.5 z-[var(--kw-z-modal)]"
                >
                  <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                    {lang === 'hu' ? 'Minta és szerkesztés' : 'Pattern & Editors'}
                  </div>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setTopMenuOpen(false);
                      onOpenLibrary();
                    }}
                    className="md:hidden w-full flex items-center justify-between gap-2.5 px-3 py-2 text-left text-xs font-medium text-ink hover:bg-surface-hover cursor-pointer"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <FolderOpen className="w-4 h-4 text-fn-file-ink shrink-0" />
                      <span className="truncate">{lang === 'hu' ? 'Mintáim' : 'My Patterns'}</span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setTopMenuOpen(false);
                      setPatternSizeOpen(false);
                      setActiveDrawer('fills');
                    }}
                    className="md:hidden w-full flex items-center justify-between gap-2.5 px-3 py-2 text-left text-xs font-medium text-ink hover:bg-surface-hover cursor-pointer"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <PaintBucket className="w-4 h-4 text-fn-draw-ink shrink-0" />
                      <span className="truncate">{lang === 'hu' ? 'Kitöltések és motívumok' : 'Fills & Motifs'}</span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setTopMenuOpen(false);
                      setPatternSizeOpen(false);
                      setActiveDrawer('pattern');
                    }}
                    className="w-full flex items-center justify-between gap-2.5 px-3 py-2 text-left text-xs font-medium text-ink hover:bg-surface-hover cursor-pointer"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <SlidersHorizontal className="w-4 h-4 text-fn-file-ink shrink-0" />
                      <span className="truncate">{lang === 'hu' ? 'Beállítások és export' : 'Pattern & Export'}</span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setTopMenuOpen(false);
                      if (!instructionsText.trim()) generateRowInstructions();
                      setGridEditorModalOpen(true);
                    }}
                    className="w-full flex items-center justify-between gap-2.5 px-3 py-2 text-left text-xs font-medium text-ink hover:bg-surface-hover cursor-pointer"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <FileCode2 className="w-4 h-4 text-fn-file-ink shrink-0" />
                      <span className="truncate">{lang === 'hu' ? 'Szöveg ↔ Rács' : 'Text ↔ Grid'}</span>
                    </span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setTopMenuOpen(false);
                      setCustomStitchModalOpen(true);
                    }}
                    className="w-full flex items-center justify-between gap-2.5 px-3 py-2 text-left text-xs font-medium text-ink hover:bg-surface-hover cursor-pointer"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <PlusCircle className="w-4 h-4 text-fn-draw-ink shrink-0" />
                      <span className="truncate">{t.panels.addCustomStitch}</span>
                    </span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setTopMenuOpen(false);
                      setInspectorModalOpen(true);
                    }}
                    className="w-full flex items-center justify-between gap-2.5 px-3 py-2 text-left text-xs font-medium text-ink hover:bg-surface-hover cursor-pointer"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <ClipboardCheck className="w-4 h-4 text-fn-knit-ink shrink-0" />
                      <span className="truncate">{t.toolbar.rightPanel}</span>
                    </span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                  </button>

                  <div className="my-1 mx-2 h-px bg-surface-recessed" role="separator" />

                  <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                    {lang === 'hu' ? 'Panelek és megjelenés' : 'Panels & Appearance'}
                  </div>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setZenMode(false);
                      setLeftCompact((v) => !v);
                      setTopMenuOpen(false);
                    }}
                    className="hidden md:flex w-full items-center justify-between gap-2.5 px-3 py-1.5 text-left text-xs font-medium text-ink hover:bg-surface-hover cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <PanelLeftClose className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                      <span>
                        {leftCompact
                          ? lang === 'hu'
                            ? 'Bal eszköztár kinyitása'
                            : 'Open Left Panel'
                          : lang === 'hu'
                          ? 'Bal eszköztár bezárása'
                          : 'Close Left Panel'}
                      </span>
                    </span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setZenMode(false);
                      setSymbolsCompact((v) => !v);
                      setTopMenuOpen(false);
                    }}
                    className="hidden lg:flex w-full items-center justify-between gap-2.5 px-3 py-1.5 text-left text-xs font-medium text-ink hover:bg-surface-hover cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      {symbolsCompact ? <PanelRightOpen className="w-3.5 h-3.5 text-ink-muted shrink-0" /> : <PanelRightClose className="w-3.5 h-3.5 text-ink-muted shrink-0" />}
                      <span>
                        {symbolsCompact
                          ? lang === 'hu'
                            ? 'Szemjelek oszlop kinyitása'
                            : 'Open Stitch Symbols'
                          : lang === 'hu'
                          ? 'Szemjelek oszlop bezárása'
                          : 'Close Stitch Symbols'}
                      </span>
                    </span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onToggleTheme();
                      setTopMenuOpen(false);
                    }}
                    className="md:hidden w-full flex items-center justify-between gap-2.5 px-3 py-2 text-left text-xs font-medium text-ink hover:bg-surface-hover cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      {theme === 'dark' ? <Sun className="w-3.5 h-3.5 text-ink-muted shrink-0" /> : <Moon className="w-3.5 h-3.5 text-ink-muted shrink-0" />}
                      <span>{theme === 'dark' ? t.toolbar.lightMode : t.toolbar.darkMode}</span>
                    </span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onToggleLang();
                      setTopMenuOpen(false);
                    }}
                    className="md:hidden w-full flex items-center justify-between gap-2.5 px-3 py-2 text-left text-xs font-medium text-ink hover:bg-surface-hover cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Globe className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                      <span>{t.toolbar.langTitle}</span>
                    </span>
                    <span className="font-mono text-[10px] text-ink-muted uppercase">{lang}</span>
                  </button>

                  {quickStartDismissed && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        reopenQuickStart();
                        setTopMenuOpen(false);
                      }}
                      className="w-full flex items-center justify-between gap-2.5 px-3 py-1.5 text-left text-xs font-medium text-ink hover:bg-surface-hover cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <Eye className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                        <span>{lang === 'hu' ? 'Kezdő lépések sáv mutatása' : 'Show Quick Start bar'}</span>
                      </span>
                    </button>
                  )}

                  <div className="my-1 mx-2 h-px bg-surface-recessed" role="separator" />

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setTopMenuOpen(false);
                      handleClearPattern();
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 text-left text-xs font-medium text-fn-danger-ink hover:bg-fn-danger-soft cursor-pointer"
                  >
                    <Eraser className="w-3.5 h-3.5 shrink-0" />
                    <span>{lang === 'hu' ? 'Üres vászon (minta törlése)' : 'Clear all (blank canvas)'}</span>
                  </button>
                </div>
              )}
            </div>
          )}

          <Button
            variant={knitMode ? 'primary' : 'secondary'}
            size="sm"
            fn="knit"
            aria-pressed={knitMode}
            onClick={() => {
              const next = !knitMode;
              setActiveDrawer(null);
              setPendingStamp(null);
              setKnitMode(next);
              if (next && doc.trk === 0) {
                onChangeDoc({ ...doc, trk: 1, updatedAt: Date.now() });
              }
            }}
            title={knitMode ? t.toolbar.exitKnitModeHint : t.toolbar.knitModeHint}
            aria-label={knitMode ? t.toolbar.exitKnitModeHint : t.toolbar.knitModeHint}
            className="min-h-[30px] px-2.5 font-semibold"
          >
            {knitMode ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
            <span className={knitMode ? 'inline' : 'hidden sm:inline'}>
              {knitMode ? t.toolbar.exitKnitMode : t.toolbar.knitMode}
            </span>
          </Button>

          <PWAInstallButton lang={lang} />
        </div>
      </header>

      {/* Hands-Free Knit Mode Top Context Strip (Borderless Level-2 Island) */}
      {knitMode && (
        <div className="shrink-0 rounded-kw-lg bg-surface shadow-[var(--kw-island-light),var(--kw-shadow-sm)] px-3 sm:px-5 py-2 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xs sm:text-sm font-bold text-ink truncate">
                {doc.mode === 'round'
                  ? lang === 'hu'
                    ? '← Jobbról balra köss · Körben (színe)'
                    : '← Knit right to left · Round'
                  : isRightToLeft(doc.trk || 1, doc.mode)
                  ? lang === 'hu'
                    ? '← Jobbról balra köss · Színe'
                    : '← Knit right to left · RS'
                  : lang === 'hu'
                  ? '→ Balról jobbra köss · Visszája'
                  : '→ Knit left to right · WS'}
              </span>
              <span className="hidden md:inline font-mono text-xs text-ink-muted tabular-nums shrink-0">
                {formatDimensionsCm(doc.cols, doc.rows, doc.gauge)}
              </span>
            </div>
            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <label className="flex items-center gap-1.5 text-xs sm:text-sm font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={dimCompleted}
                  onChange={(e) => setDimCompleted(e.target.checked)}
                  className="w-4 h-4 sm:w-5 sm:h-5 accent-neutral-800 dark:accent-neutral-300"
                />
                <span className="hidden sm:inline">{t.tracker.dimDone}</span>
                <span className="sm:hidden">{lang === 'hu' ? 'Halványít' : 'Dim'}</span>
              </label>
              <ToggleButton
                layout="inline"
                tone="success"
                fn="knit"
                pressed={wakeActive}
                onClick={toggleWakeLock}
                className="min-h-[36px] sm:min-h-[40px] px-2.5 sm:px-3 text-xs sm:text-sm"
              >
                {wakeActive ? t.tracker.wakeLockOff : t.tracker.wakeLock}
              </ToggleButton>
            </div>
          </div>

          <div className="grid gap-2 md:grid-cols-[1fr_auto] items-center">
            <div className="space-y-1">
              <div className="h-2 w-full rounded-kw-sm bg-fn-knit-soft overflow-hidden">
                <div
                  className="h-full bg-fn-knit transition-all duration-200"
                  style={{ width: `${Math.min(100, Math.round(((doc.trk || 0) / Math.max(1, doc.rows)) * 100))}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-xs font-semibold text-ink-secondary tabular-nums">
                <span>
                  {lang === 'hu' ? 'Haladás:' : 'Progress:'} {doc.trk || 0} / {doc.rows} {lang === 'hu' ? 'sor' : 'rows'}
                </span>
                <span className="text-fn-knit-ink font-bold">
                  {Math.min(100, Math.round(((doc.trk || 0) / Math.max(1, doc.rows)) * 100))}%
                </span>
              </div>
            </div>

            {/* Persisted Secondary Shaping / Repeat Cycle Counter */}
            <div
              className={cn(
                'flex flex-wrap items-center gap-1.5 rounded-kw-md px-2.5 py-1.5 tabular-nums',
                cycleReached ? 'bg-warning-surface text-warning-fg' : 'bg-fn-knit-soft/65 text-ink'
              )}
            >
              <span
                title={
                  lang === 'hu'
                    ? 'Ciklusszámláló: szól, amikor pl. szaporítanod vagy csavarnod kell'
                    : 'Cycle counter: alerts you every N rows for shaping or cable twists'
                }
                className="text-xs font-bold"
              >
                {lang === 'hu' ? 'Ismétlés:' : 'Cycle:'}
              </span>
              <span className="font-mono text-sm font-extrabold">
                {cycleCurrent} / {cycleEvery}
              </span>
              <label className={cn('inline-flex items-center gap-1 text-[11px]', cycleReached ? 'text-warning-fg/85' : 'text-ink-secondary')}>
                <span>{lang === 'hu' ? 'Minden' : 'Every'}</span>
                <input
                  type="number"
                  min={2}
                  max={50}
                  value={cycleEvery}
                  onChange={(e) => {
                    const next = Math.max(2, Math.min(50, Number(e.target.value) || 6));
                    setCycleEvery(next);
                    setCycleCurrent((c) => Math.min(c, next));
                  }}
                  aria-label={lang === 'hu' ? 'Ismétlési ciklus hossza' : 'Repeat cycle length'}
                  className="w-11 rounded-kw-sm border-0 bg-surface-recessed px-1 py-0.5 text-center font-mono text-xs font-bold text-ink focus:outline-none focus:ring-1 focus:ring-fn-knit"
                />
              </label>
              <Button
                variant="secondary"
                size="sm"
                fn="knit"
                onClick={() => setCycleCurrent((c) => (c >= cycleEvery ? 1 : c + 1))}
                className="min-h-[30px] px-2"
              >
                <Plus className="w-3 h-3" />
                <span>1</span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                fn="knit"
                onClick={() => setCycleCurrent(1)}
                aria-label={lang === 'hu' ? 'Ciklus nullázása' : 'Reset cycle'}
                className="min-h-[30px] px-1.5"
              >
                <RotateCcw className="w-3 h-3" />
              </Button>
              {cycleReached && (
                <span className="text-xs font-extrabold text-warning-fg">
                  {lang === 'hu' ? 'Művelet sor!' : 'Action row!'}
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MAIN DOCKED ISLAND WORKSPACE (3-Tier Surface Depth, 6–8px Backdrop Gaps) */}
      <div className="flex flex-row flex-1 items-stretch min-h-0 gap-1.5 sm:gap-2 overflow-hidden">
        {/* LEFT CATEGORY LIST ISLAND (Desktop & Tablet md+, controlled by the single Discord outer rail) */}
        {!knitMode && !zenMode && !leftCompact && (
          <aside
            aria-label={
              designerSection === 'tools'
                ? lang === 'hu'
                  ? 'Rajzeszközök'
                  : 'Drawing tools'
                : designerSection === 'brush'
                ? lang === 'hu'
                  ? 'Ecset és tükör'
                  : 'Brush & mirror'
                : designerSection === 'fills'
                ? lang === 'hu'
                  ? 'Kitöltések és motívumok'
                  : 'Fills & motifs'
                : lang === 'hu'
                ? 'Vászon és export'
                : 'Canvas & export'
            }
            className="hidden md:flex order-1 shrink-0 w-[232px] xl:w-[244px] rounded-kw-lg bg-surface shadow-[var(--kw-island-light),var(--kw-shadow-sm)] flex-col overflow-hidden"
          >
            <div className="shrink-0 flex items-center justify-between gap-2 px-3 pt-2.5 pb-2">
              <h2 className="text-xs font-semibold text-ink truncate">
                {designerSection === 'tools'
                  ? lang === 'hu'
                    ? 'Rajzeszközök'
                    : 'Drawing tools'
                  : designerSection === 'brush'
                  ? lang === 'hu'
                    ? 'Ecset és tükör'
                    : 'Brush & mirror'
                  : designerSection === 'fills'
                  ? lang === 'hu'
                    ? 'Kitöltések és motívumok'
                    : 'Fills & motifs'
                  : lang === 'hu'
                  ? 'Vászon és export'
                  : 'Canvas & export'}
              </h2>
              <Button
                variant="rail"
                size="rail"
                fn="draw"
                onClick={() => setLeftCompact(true)}
                aria-expanded={true}
                aria-label={lang === 'hu' ? 'Bal oszlop összecsukása' : 'Collapse left panel'}
                title={lang === 'hu' ? 'Bal oszlop összecsukása' : 'Collapse left panel'}
              >
                <PanelLeftClose className="w-4 h-4" />
              </Button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto px-2 pb-2.5 space-y-2">
              {/* CATEGORY 1: DRAWING TOOLS (Strictly 1-col vertical [Icon] [Text]) */}
              {designerSection === 'tools' && (
                <>
                  <div className="flex flex-col gap-0.5">
                    {toolButtons.map(({ id, icon: Icon, label, keyHint }) => {
                      const active = effectiveTool === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setTool(id)}
                          title={`${label} (${keyHint})`}
                          className={cn(
                            'w-full flex items-center justify-start gap-2.5 min-h-[34px] rounded-kw-sm border-0 px-2.5 py-1.5 text-left text-xs cursor-pointer transition-colors',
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

                  <div className="rounded-kw-md bg-surface-recessed px-2.5 py-2 text-[11px] text-ink-secondary leading-snug">
                    <span className="font-semibold text-ink">{curToolMeta?.label}:</span>{' '}
                    {effectiveTool === 'p'
                      ? lang === 'hu'
                        ? 'Kattints vagy húzd a négyzetek festéséhez.'
                        : 'Click or drag to paint cells.'
                      : effectiveTool === 'e'
                      ? lang === 'hu'
                        ? 'Visszaállítja a négyzetet üres sima szemre.'
                        : 'Resets cells back to plain default.'
                      : effectiveTool === 'n'
                      ? lang === 'hu'
                        ? 'Kihagyott hely (pl. nyak- vagy karöltőnél).'
                        : 'Empty shaping space (necklines/armholes).'
                      : effectiveTool === 'f'
                      ? lang === 'hu'
                        ? 'Kitölti az összefüggő azonos színű területet.'
                        : 'Fills a connected area of matching cells.'
                      : effectiveTool === 'l'
                      ? lang === 'hu'
                        ? 'Húzz egyenes vonalat két pont között.'
                        : 'Drag to draw a straight line.'
                      : effectiveTool === 'r'
                      ? lang === 'hu'
                        ? 'Húzz kitöltött téglalapot a rácson.'
                        : 'Drag to draw a filled rectangle.'
                      : effectiveTool === 'i'
                      ? lang === 'hu'
                        ? 'Felveszi egy cella színét és szemjelét.'
                        : 'Picks color and stitch from any cell.'
                      : effectiveTool === 's'
                      ? lang === 'hu'
                        ? 'Jelölj ki területet másoláshoz vagy tükrözéshez.'
                        : 'Select an area to copy, fill, or flip.'
                      : lang === 'hu'
                      ? 'Vászon mozgatása (Space + húzás is működik).'
                      : 'Drag to pan around the grid.'}
                  </div>
                </>
              )}

              {/* CATEGORY 2: BRUSH MODE & SYMMETRY (Strictly 1-col vertical [Icon] [Text]) */}
              {designerSection === 'brush' && (
                <div className="space-y-3">
                  <div className="space-y-1">
                    <div className="px-2 text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                      {lang === 'hu' ? 'Mit rajzoljon a ceruza?' : 'Pencil paints'}
                    </div>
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
                            key={m}
                            type="button"
                            aria-pressed={active}
                            onClick={() => setBrushMode(m)}
                            className={cn(
                              'w-full flex items-center justify-start gap-2.5 min-h-[34px] rounded-kw-sm border-0 px-2.5 py-1.5 text-left text-xs cursor-pointer transition-colors',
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
                  </div>

                  <div className="space-y-1">
                    <div className="px-2 text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                      {lang === 'hu' ? 'Szimmetrikus tükör' : 'Symmetry mirror'}
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <button
                        type="button"
                        aria-pressed={symX}
                        onClick={() => setSymX((v) => !v)}
                        className={cn(
                          'w-full flex items-center justify-start gap-2.5 min-h-[34px] rounded-kw-sm border-0 px-2.5 py-1.5 text-left text-xs cursor-pointer transition-colors',
                          symX
                            ? 'bg-surface-hover text-ink font-semibold shadow-[var(--kw-btn-shadow)]'
                            : 'bg-transparent text-ink-secondary font-medium hover:bg-surface-hover/70 hover:text-ink'
                        )}
                      >
                        <FlipHorizontal2 className={cn('w-4 h-4 shrink-0', symX ? 'text-fn-draw-ink' : 'text-ink-muted')} />
                        <span className="flex-1 truncate">
                          {symX ? (lang === 'hu' ? 'Vízszintes tükör be' : 'Horizontal mirror on') : lang === 'hu' ? 'Vízszintes tükör' : 'Horizontal mirror'}
                        </span>
                      </button>

                      <button
                        type="button"
                        aria-pressed={symY}
                        onClick={() => setSymY((v) => !v)}
                        className={cn(
                          'w-full flex items-center justify-start gap-2.5 min-h-[34px] rounded-kw-sm border-0 px-2.5 py-1.5 text-left text-xs cursor-pointer transition-colors',
                          symY
                            ? 'bg-surface-hover text-ink font-semibold shadow-[var(--kw-btn-shadow)]'
                            : 'bg-transparent text-ink-secondary font-medium hover:bg-surface-hover/70 hover:text-ink'
                        )}
                      >
                        <FlipVertical2 className={cn('w-4 h-4 shrink-0', symY ? 'text-fn-draw-ink' : 'text-ink-muted')} />
                        <span className="flex-1 truncate">
                          {symY ? (lang === 'hu' ? 'Függőleges tükör be' : 'Vertical mirror on') : lang === 'hu' ? 'Függőleges tükör' : 'Vertical mirror'}
                        </span>
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="px-2 text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                      {lang === 'hu' ? 'Érintőtoll' : 'Stylus input'}
                    </div>
                    <button
                      type="button"
                      aria-pressed={stylusOnly}
                      onClick={() => setStylusOnly((v) => !v)}
                      className={cn(
                        'w-full flex items-center justify-start gap-2.5 min-h-[34px] rounded-kw-sm border-0 px-2.5 py-1.5 text-left text-xs cursor-pointer transition-colors',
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
                </div>
              )}

              {/* CATEGORY 3: FILLS & MOTIF STAMPS */}
              {designerSection === 'fills' && (
                <div className="space-y-2.5">
                  <div className="rounded-kw-md bg-surface-recessed p-2.5 space-y-2">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                      {t.panels.fills}
                    </div>
                    <Select compact value={fillType} onChange={(e) => setFillType(e.target.value as typeof fillType)}>
                      <option value="hound">{lang === 'hu' ? 'Tyúklábminta' : 'Houndstooth'}</option>
                      <option value="hstripe">{lang === 'hu' ? 'Vízszintes csíkok' : 'Horizontal stripes'}</option>
                      <option value="vstripe">{lang === 'hu' ? 'Függőleges csíkok' : 'Vertical stripes'}</option>
                      <option value="check">{lang === 'hu' ? 'Sakktábla' : 'Checkerboard'}</option>
                      <option value="zig">{lang === 'hu' ? 'Cikkcakk' : 'Zigzag'}</option>
                      <option value="diam">{lang === 'hu' ? 'Rombusz' : 'Diamond'}</option>
                    </Select>
                    <div className="grid grid-cols-2 gap-1.5">
                      <Select compact value={fillYarn1} onChange={(e) => setFillYarn1(Number(e.target.value))}>
                        {doc.pal.map((_, i) => (
                          <option key={i} value={i}>
                            {lang === 'hu' ? 'Fonal' : 'Yarn'} {YARN_LETTERS[i]}
                          </option>
                        ))}
                      </Select>
                      <Select compact value={fillYarn2} onChange={(e) => setFillYarn2(Number(e.target.value))}>
                        {doc.pal.map((_, i) => (
                          <option key={i} value={i}>
                            {lang === 'hu' ? 'Fonal' : 'Yarn'} {YARN_LETTERS[i]}
                          </option>
                        ))}
                      </Select>
                    </div>
                    {fillType !== 'hound' && (
                      <label className="block">
                        <span className="text-[11px] font-medium text-ink-secondary">
                          {lang === 'hu' ? 'Méret (cella)' : 'Size (cells)'}
                        </span>
                        <Input
                          compact
                          type="number"
                          min={1}
                          max={12}
                          value={fillSize}
                          onChange={(e) => setFillSize(Number(e.target.value))}
                          className="mt-1 tabular-nums"
                        />
                      </label>
                    )}
                    <Button variant="primary" size="sm" fn="draw" onClick={handleApplyFillPattern} className="w-full">
                      {t.panels.applyFill}
                    </Button>
                  </div>

                  <div className="rounded-kw-md bg-surface-recessed p-2.5 space-y-2">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                      {t.panels.stamps} ({stamps.length})
                    </div>
                    {selection ? (
                      <div className="space-y-1.5">
                        <Input
                          compact
                          type="text"
                          placeholder={lang === 'hu' ? 'Motívum neve...' : 'Motif name...'}
                          value={stampName}
                          onChange={(e) => setStampName(e.target.value)}
                        />
                        <Button variant="primary" size="sm" fn="draw" onClick={handleSaveStamp} className="w-full">
                          {t.panels.saveStamp}
                        </Button>
                      </div>
                    ) : (
                      <p className="text-[11px] text-ink-muted leading-snug">
                        {lang === 'hu'
                          ? 'Jelölj ki egy területet a rácson a bélyegzőként való mentéshez.'
                          : 'Select a region on the grid to save it as a motif stamp.'}
                      </p>
                    )}

                    {stamps.length > 0 && (
                      <div className="flex flex-col gap-1 pt-0.5">
                        {stamps.map((st) => (
                          <div key={st.id} className="flex items-center gap-1">
                            <Button
                              variant="secondary"
                              size="sm"
                              fn="draw"
                              onClick={() => setPendingStamp(st)}
                              className="flex-1 justify-start text-left truncate px-2"
                            >
                              <span className="font-medium text-ink truncate">{st.name}</span>
                              <span className="text-ink-muted tabular-nums text-[11px]">
                                ({st.w}×{st.h})
                              </span>
                            </Button>
                            <Button
                              variant="danger"
                              size="iconSm"
                              onClick={() => onChangeStamps(stamps.filter((x) => x.id !== st.id))}
                              aria-label="Delete stamp"
                            >
                              <Trash2 className="w-3.5 h-3.5 text-white" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* CATEGORY 4: CANVAS, SIZE, GAUGE, PREVIEW & EXPORT */}
              {designerSection === 'canvas' && (
                <div className="space-y-2.5">
                  <div className="rounded-kw-md bg-surface-recessed p-2.5 space-y-2">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                      {t.panels.pattern}
                    </div>
                    <label className="block">
                      <FieldLabel className="mb-1 text-[11px]">{t.panels.patternName}</FieldLabel>
                      <Input
                        compact
                        type="text"
                        maxLength={80}
                        value={doc.nm}
                        onChange={(e) => onChangeDoc({ ...doc, nm: e.target.value, updatedAt: Date.now() })}
                      />
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      <label className="block">
                        <FieldLabel className="mb-1 text-[11px]">{t.panels.stitches10}</FieldLabel>
                        <Input
                          compact
                          type="number"
                          min={5}
                          max={60}
                          value={doc.gauge.s}
                          onChange={(e) =>
                            onChangeDoc({
                              ...doc,
                              gauge: { ...doc.gauge, s: Math.min(60, Math.max(5, Number(e.target.value) || 22)) },
                              updatedAt: Date.now(),
                            })
                          }
                          className="tabular-nums"
                        />
                      </label>
                      <label className="block">
                        <FieldLabel className="mb-1 text-[11px]">{t.panels.rows10}</FieldLabel>
                        <Input
                          compact
                          type="number"
                          min={5}
                          max={80}
                          value={doc.gauge.r}
                          onChange={(e) =>
                            onChangeDoc({
                              ...doc,
                              gauge: { ...doc.gauge, r: Math.min(80, Math.max(5, Number(e.target.value) || 30)) },
                              updatedAt: Date.now(),
                            })
                          }
                          className="tabular-nums"
                        />
                      </label>
                    </div>
                    <label className="block">
                      <FieldLabel className="mb-1 text-[11px]">{t.panels.method}</FieldLabel>
                      <Select
                        compact
                        value={doc.mode}
                        onChange={(e) => {
                          pushUndo(doc);
                          onChangeDoc({ ...doc, mode: e.target.value === 'round' ? 'round' : 'flat', updatedAt: Date.now() });
                        }}
                      >
                        <option value="flat">{t.panels.flat}</option>
                        <option value="round">{t.panels.round}</option>
                      </Select>
                    </label>
                  </div>

                  <div className="rounded-kw-md bg-surface-recessed p-2.5 space-y-2">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                      {t.panels.size}
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <label>
                        <span className="text-[11px] text-ink-muted">{t.size.cols}</span>
                        <Input
                          compact
                          type="number"
                          min={2}
                          max={300}
                          value={sizeCols}
                          onChange={(e) => setSizeCols(Number(e.target.value))}
                          className="mt-0.5 tabular-nums"
                        />
                      </label>
                      <label>
                        <span className="text-[11px] text-ink-muted">{t.size.rows}</span>
                        <Input
                          compact
                          type="number"
                          min={2}
                          max={400}
                          value={sizeRows}
                          onChange={(e) => setSizeRows(Number(e.target.value))}
                          className="mt-0.5 tabular-nums"
                        />
                      </label>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <Button variant="primary" size="sm" fn="canvas" onClick={handleResize}>
                        {t.size.resize}
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        fn="canvas"
                        onClick={() => {
                          pushUndo(doc);
                          onChangeDoc({
                            ...doc,
                            grid: doc.grid.map((r) => r.slice().reverse()),
                            sy: doc.sy.map((r) => r.slice().reverse().map(swapHorizontalStitch)),
                            updatedAt: Date.now(),
                          });
                        }}
                      >
                        {t.size.flipH}
                      </Button>
                    </div>
                    <div className="grid grid-cols-4 gap-1">
                      <Button variant="secondary" size="iconSm" fn="canvas" onClick={() => handleShift(0, -1)} aria-label="Shift left" className="w-full">
                        <ArrowLeft className="w-3.5 h-3.5" />
                      </Button>
                      <Button variant="secondary" size="iconSm" fn="canvas" onClick={() => handleShift(-1, 0)} aria-label="Shift up" className="w-full">
                        <ArrowUp className="w-3.5 h-3.5" />
                      </Button>
                      <Button variant="secondary" size="iconSm" fn="canvas" onClick={() => handleShift(1, 0)} aria-label="Shift down" className="w-full">
                        <ArrowDown className="w-3.5 h-3.5" />
                      </Button>
                      <Button variant="secondary" size="iconSm" fn="canvas" onClick={() => handleShift(0, 1)} aria-label="Shift right" className="w-full">
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>

                  <div className="rounded-kw-md bg-surface-recessed p-2.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                        {t.panels.preview}
                      </span>
                      <Select compact value={repCount} onChange={(e) => setRepCount(Number(e.target.value))} className="w-16">
                        <option value={1}>1×</option>
                        <option value={2}>2×</option>
                        <option value={3}>3×</option>
                      </Select>
                    </div>
                    <div className="overflow-auto rounded-kw-sm bg-knit-bed p-1 flex justify-center">
                      <canvas ref={previewCanvasRef} className="max-w-full rounded-[2.5px]" />
                    </div>
                  </div>

                  <div className="rounded-kw-md bg-surface-recessed p-2.5 space-y-1.5">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                      {t.panels.export}
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <Button variant="primary" size="sm" fn="file" onClick={() => setPngPreviewUrl(exportPNGDataUrl(doc, allStitches, lang))}>
                        {t.export.png}
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        fn="file"
                        onClick={() => {
                          const svg = buildSVGChart(doc, false, allStitches, lang);
                          triggerBlobDownload(new Blob([svg], { type: 'image/svg+xml' }), `${safeFilename(doc.nm)}.svg`);
                        }}
                      >
                        {t.export.svg}
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        fn="file"
                        onClick={async () => {
                          const blob = await buildPdfBlob(doc, false, false, allStitches, lang);
                          triggerBlobDownload(blob, `${safeFilename(doc.nm)}.pdf`);
                        }}
                      >
                        {t.export.pdfColor}
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        fn="file"
                        onClick={async () => {
                          const blob = await buildPdfBlob(doc, true, false, allStitches, lang);
                          triggerBlobDownload(blob, `${safeFilename(doc.nm)}-bw.pdf`);
                        }}
                      >
                        {t.export.pdfBw}
                      </Button>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                      <Button variant="secondary" size="sm" fn="file" onClick={() => imgFileInputRef.current?.click()}>
                        <ImageIcon className="w-3.5 h-3.5" />
                        <span className="truncate">{t.export.imgImport}</span>
                      </Button>
                      <Button variant="secondary" size="sm" fn="file" onClick={handleSaveKnitFile}>
                        <span className="truncate">{t.panels.saveBackup}</span>
                      </Button>
                    </div>
                    {pngPreviewUrl && (
                      <div className="space-y-1.5 pt-1">
                        <img src={pngPreviewUrl} alt="Chart PNG export" className="w-full rounded-kw-sm" />
                        <a
                          href={pngPreviewUrl}
                          download={`${safeFilename(doc.nm)}.png`}
                          className="inline-flex items-center justify-center gap-1.5 min-h-8 px-3 py-1.5 rounded-kw-sm border-0 bg-fn-file hover:bg-fn-file-hover text-fn-file-fg font-display font-semibold text-xs w-full"
                        >
                          {lang === 'hu' ? 'PNG letöltése' : 'Download PNG'}
                        </a>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </aside>
        )}

        {/* CENTER STAGE ISLAND: Yarn Swatches Strip + Drafting Dot-Grid Canvas */}
        <div className="order-2 flex-1 flex flex-col min-w-0 min-h-0 rounded-kw-lg bg-surface shadow-[var(--kw-island-light),var(--kw-shadow-sm)] overflow-hidden">
          {/* Yarn Color Palette Strip (Desktop lg+) */}
          {!knitMode && (
            <div className="hidden lg:flex shrink-0 flex-wrap items-center gap-2 bg-surface px-3 py-1.5">
              <div className="flex items-center gap-2 pr-2">
                <div
                  className="w-7 h-7 rounded-kw-sm border-0 flex items-center justify-center font-mono font-bold text-sm shrink-0 shadow-[inset_0_0_0_1px_rgba(128,134,148,0.35)]"
                  style={{
                    backgroundColor: brushMode === 's' ? 'transparent' : doc.pal[curYarn],
                    color: brushMode === 's' ? 'inherit' : contrastInk(doc.pal[curYarn] ?? DEFAULT_PALETTE[0]),
                  }}
                >
                  {brushMode !== 'c' && curSym > 0 ? allStitches[curSym]?.glyph : ''}
                </div>
                <span className="text-xs font-medium text-ink-secondary whitespace-nowrap">
                  {brushMode !== 's' ? `${lang === 'hu' ? 'Fonal' : 'Yarn'} ${YARN_LETTERS[curYarn]}` : ''}
                  {brushMode === 'b' ? ' · ' : ''}
                  {brushMode !== 'c'
                    ? (lang === 'hu' ? allStitches[curSym]?.titleHu : allStitches[curSym]?.titleEn)?.split('(')[0].trim() ?? ''
                    : ''}
                </span>
              </div>

              <span className="text-[11px] font-medium text-ink-muted shrink-0">
                {lang === 'hu' ? 'Fonalak:' : 'Yarns:'}
              </span>

              <div className="flex flex-wrap items-center gap-1.5 flex-1">
                {doc.pal.map((hex, idx) => {
                  const st = yarnStats[idx];
                  const active = curYarn === idx;
                  return (
                    <div
                      key={idx}
                      className={cn(
                        'inline-flex items-center gap-1 rounded-kw-sm border-0 px-1.5 py-0.5 transition-colors',
                        active
                          ? 'bg-surface-hover shadow-[inset_0_0_0_1px_var(--kw-fn-draw)]'
                          : 'bg-surface-recessed hover:bg-surface-hover'
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setCurYarn(idx);
                          if (['e', 'n', 'h', 'i'].includes(tool)) setTool('p');
                        }}
                        aria-pressed={active}
                        title={`${lang === 'hu' ? 'Fonal' : 'Yarn'} ${YARN_LETTERS[idx]} (${st.count} ${lang === 'hu' ? 'szem' : 'sts'})`}
                        className="inline-flex items-center gap-1.5 min-h-[26px] px-1 rounded-kw-sm cursor-pointer"
                      >
                        <span className={cn('font-mono text-xs font-semibold', active ? 'text-fn-draw-ink' : 'text-ink')}>
                          {YARN_LETTERS[idx]}
                        </span>
                        <span className="font-mono text-[11px] text-ink-muted tabular-nums">{st.count}</span>
                      </button>
                      <label
                        title={lang === 'hu' ? `${YARN_LETTERS[idx]} fonal színének módosítása` : `Change Yarn ${YARN_LETTERS[idx]} color`}
                        className="relative w-4.5 h-4.5 rounded-full border-0 shadow-[inset_0_0_0_1px_rgba(128,134,148,0.4)] cursor-pointer shrink-0 overflow-hidden"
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
                        <button
                          type="button"
                          onClick={() => {
                            pushUndo(doc);
                            const nextPal = doc.pal.filter((_, j) => j !== idx);
                            const nextGrid = doc.grid.map((r) => r.map((v) => (v > idx ? v - 1 : v)));
                            onChangeDoc({ ...doc, pal: nextPal, grid: nextGrid, updatedAt: Date.now() });
                          }}
                          aria-label={`Remove yarn ${YARN_LETTERS[idx]}`}
                          className="w-5 h-5 rounded-kw-sm border-0 bg-danger-surface hover:bg-danger-surface-hover text-danger-fg flex items-center justify-center cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  );
                })}

                {doc.pal.length < 12 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    fn="draw"
                    onClick={() => {
                      pushUndo(doc);
                      const nextCol = DEFAULT_PALETTE.find((c) => !doc.pal.includes(c)) || DEFAULT_PALETTE[0];
                      onChangeDoc({ ...doc, pal: [...doc.pal, nextCol], updatedAt: Date.now() });
                    }}
                    className="min-h-[28px] px-2"
                  >
                    {t.panels.addYarn}
                  </Button>
                )}
              </div>

              {(highlightSym !== null || highlightYarn !== null) && (
                <Button
                  variant="soft"
                  size="sm"
                  fn="knit"
                  onClick={() => {
                    setHighlightSym(null);
                    setHighlightYarn(null);
                  }}
                  className="min-h-[28px]"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>{lang === 'hu' ? 'Kiemelés ki' : 'Clear spotlight'}</span>
                </Button>
              )}
            </div>
          )}

          {/* Dismissible 1-Line Beginner Quick-Start Strip (Calm Linear surface) */}
          {!knitMode && !quickStartDismissed && !pendingStamp && !selection && (
            <div className="shrink-0 flex items-center justify-between gap-2 bg-surface-recessed/70 px-3 py-1">
              <div className="flex items-center gap-1.5 text-xs min-w-0 overflow-x-auto">
                <span className="font-medium text-ink-muted whitespace-nowrap shrink-0">
                  {lang === 'hu' ? 'Első lépések:' : 'Quick start:'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
                      setTouchSheet('yarn');
                    } else {
                      setSymbolsCompact(false);
                    }
                  }}
                  className="inline-flex items-center gap-1 min-h-[24px] rounded-kw-sm border-0 bg-surface-hover px-2 py-0.5 text-[11px] font-medium text-ink-secondary hover:text-ink whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {lang === 'hu' ? '1. Szín és szemjel' : '1. Pick color & stitch'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTool('p');
                    setStatusMsg(
                      lang === 'hu'
                        ? 'Kattints vagy húzd az ujjad a rácson a festéshez.'
                        : 'Click or drag across the grid cells to draw.'
                    );
                  }}
                  className="inline-flex items-center gap-1 min-h-[24px] rounded-kw-sm border-0 bg-surface-hover px-2 py-0.5 text-[11px] font-medium text-ink-secondary hover:text-ink whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {lang === 'hu' ? '2. Rajzolj a rácson' : '2. Paint on grid'}
                </button>
                <button
                  type="button"
                  onClick={() => setView((v) => (v === 'k' ? 'g' : 'k'))}
                  className="inline-flex items-center gap-1 min-h-[24px] rounded-kw-sm border-0 bg-surface-hover px-2 py-0.5 text-[11px] font-medium text-ink-secondary hover:text-ink whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {view === 'k'
                    ? lang === 'hu'
                      ? '3. Vissza rácsra'
                      : '3. Back to grid'
                    : lang === 'hu'
                    ? '3. Kötött kép próba'
                    : '3. Preview knitted'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveDrawer(null);
                    setPendingStamp(null);
                    setKnitMode(true);
                    if (doc.trk === 0) {
                      onChangeDoc({ ...doc, trk: 1, updatedAt: Date.now() });
                    }
                  }}
                  className="inline-flex items-center gap-1 min-h-[24px] rounded-kw-sm border-0 bg-surface-hover px-2 py-0.5 text-[11px] font-medium text-fn-knit-ink hover:text-ink whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {lang === 'hu' ? '4. Kötés indítása' : '4. Start knitting'}
                </button>
              </div>
              <button
                type="button"
                onClick={dismissQuickStart}
                aria-label={lang === 'hu' ? 'Útmutató sáv elrejtése' : 'Dismiss quick start'}
                title={lang === 'hu' ? 'Elrejtés (bármikor visszahozható a Műveletek menüből)' : 'Dismiss (re-open anytime from Actions)'}
                className="w-6 h-6 rounded-kw-sm border-0 flex items-center justify-center text-ink-muted hover:text-ink hover:bg-surface-hover cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Tier-2 Contextual Bar: Pending Stamp Placement OR Active Grid Selection */}
          {pendingStamp && !knitMode && (
            <div className="flex flex-wrap items-center justify-between gap-2 bg-surface-recessed px-3 py-1.5">
              <span className="text-xs font-medium text-ink">
                {lang === 'hu'
                  ? `Bélyegző letétele: „${pendingStamp.name}” (${pendingStamp.w}×${pendingStamp.h}) — koppints vagy kattints a rácsra a helyéhez`
                  : `Place stamp "${pendingStamp.name}" (${pendingStamp.w}×${pendingStamp.h}) — tap or click the grid to place`}
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  variant="primary"
                  size="sm"
                  fn="draw"
                  onClick={() => {
                    placeStampAt(pendingStamp, cursor.r, cursor.k);
                    setPendingStamp(null);
                  }}
                  className="min-h-[38px] md:min-h-[30px]"
                >
                  {lang === 'hu' ? 'Letétel a kurzorhoz' : 'Place at cursor'}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  fn="draw"
                  onClick={() => setPendingStamp(null)}
                  className="min-h-[38px] md:min-h-[30px]"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Esc</span>
                </Button>
              </div>
            </div>
          )}

          {selection && !knitMode && !pendingStamp && (
            <div className="flex flex-nowrap md:flex-wrap items-center gap-1.5 bg-surface-recessed px-3 py-1.5 overflow-x-auto">
              <span className="text-xs sm:text-sm font-bold text-fn-draw-ink mr-1 tabular-nums shrink-0">
                {selection.k1 - selection.k0 + 1} × {selection.r1 - selection.r0 + 1}
              </span>
              <Button variant="secondary" size="sm" fn="draw" onClick={() => runSelectionOp('c')} title="Copy (Ctrl+C)" className="min-h-[38px] md:min-h-[30px]">
                <Copy className="w-4 h-4" />
                {lang === 'hu' ? 'Másolás' : 'Copy'}
              </Button>
              <Button variant="secondary" size="sm" fn="draw" onClick={() => runSelectionOp('x')} title="Cut (Ctrl+X)" className="min-h-[38px] md:min-h-[30px]">
                <Scissors className="w-4 h-4" />
                {lang === 'hu' ? 'Kivágás' : 'Cut'}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                fn="draw"
                disabled={!clipboard}
                onClick={() => runSelectionOp('p')}
                title="Paste (Ctrl+V)"
                className="min-h-[38px] md:min-h-[30px]"
              >
                <ClipboardPaste className="w-4 h-4" />
                {lang === 'hu' ? 'Beillesztés' : 'Paste'}
              </Button>
              <Button variant="secondary" size="sm" fn="draw" onClick={() => runSelectionOp('h')} aria-label={t.size.flipH} className="min-h-[38px] min-w-[38px] md:min-h-[30px] md:min-w-0">
                <FlipHorizontal2 className="w-4 h-4" />
              </Button>
              <Button variant="secondary" size="sm" fn="draw" onClick={() => runSelectionOp('v')} aria-label="Flip vertical" className="min-h-[38px] min-w-[38px] md:min-h-[30px] md:min-w-0">
                <FlipVertical2 className="w-4 h-4" />
              </Button>
              <Button variant="secondary" size="sm" fn="draw" onClick={() => runSelectionOp('f')} className="min-h-[38px] md:min-h-[30px]">
                <PaintBucket className="w-4 h-4" />
                {lang === 'hu' ? 'Kitöltés' : 'Fill'}
              </Button>
              <Button variant="danger" size="sm" onClick={() => runSelectionOp('d')} aria-label="Clear selection" className="min-h-[38px] min-w-[38px] md:min-h-[30px] md:min-w-0">
                <Trash2 className="w-4 h-4 text-white" />
              </Button>
              <Button variant="secondary" size="sm" onClick={() => setSelection(null)} className="ml-auto min-h-[38px] md:min-h-[30px]">
                <X className="w-4 h-4" />
                <span>Esc</span>
              </Button>
            </div>
          )}

          {/* MAIN DRAFTING STAGE */}
          <div
            ref={paperRef}
            onWheel={(e) => {
              if (e.ctrlKey || e.metaKey) {
                e.preventDefault();
                setZoom((z) => {
                  const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
                  return Math.max(0.15, Math.min(3, z * factor));
                });
              }
            }}
            className="w-full flex-1 min-h-0 overflow-auto kw-stage-bg p-2 sm:p-6 lg:p-8 flex flex-col"
          >
            <div className="m-auto grid w-fit grid-cols-[auto_auto_auto] items-center justify-items-center gap-1">
              {!knitMode && (
                <Stepper
                  size="xs"
                  fn="canvas"
                  label={lang === 'hu' ? 'Sor hozzáadása vagy törlése felül' : 'Add or remove top row'}
                  value={lang === 'hu' ? 'Felül' : 'Top'}
                  valueClassName="text-[10px]"
                  className="col-start-2 row-start-1 gap-1 backdrop-blur-sm shadow-kw-sm"
                  decrementDisabled={doc.rows <= 2}
                  incrementDisabled={doc.rows >= 400}
                  onDecrement={() => handleEdgeRow('top', 'remove')}
                  onIncrement={() => handleEdgeRow('top', 'add')}
                  decrementLabel={lang === 'hu' ? '−1 sor felül' : '−1 top row'}
                  incrementLabel={lang === 'hu' ? '+1 sor felül' : '+1 top row'}
                />
              )}

              {!knitMode && (
                <Stepper
                  orientation="vertical"
                  order="inc-dec"
                  size="xs"
                  fn="canvas"
                  label={lang === 'hu' ? 'Oszlop hozzáadása vagy törlése balra' : 'Add or remove left column'}
                  value={lang === 'hu' ? 'B' : 'L'}
                  valueClassName="py-0.5 text-[9px] leading-none"
                  className="col-start-1 row-start-2 backdrop-blur-sm shadow-kw-sm"
                  decrementDisabled={doc.cols <= 2}
                  incrementDisabled={doc.cols >= 300}
                  onDecrement={() => handleEdgeCol('left', 'remove')}
                  onIncrement={() => handleEdgeCol('left', 'add')}
                  decrementLabel={lang === 'hu' ? '−1 oszlop balra' : '−1 left column'}
                  incrementLabel={lang === 'hu' ? '+1 oszlop balra' : '+1 left column'}
                />
              )}

              <canvas
                ref={canvasRef}
                tabIndex={0}
                role="application"
                aria-label="Knitting chart canvas"
                title={
                  knitMode
                    ? lang === 'hu'
                      ? 'Koppints bármelyik sorra a sorkövető áthelyezéséhez (az aktív soron: +1 sor)'
                      : 'Tap any row to jump tracker (tap active row for next row)'
                    : undefined
                }
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUpOrCancel}
                onPointerCancel={handlePointerUpOrCancel}
                onPointerLeave={() => {
                  if (!isDrawingRef.current) setHoverHud(null);
                }}
                onKeyDown={handleCanvasKeyDown}
                onContextMenu={(e) => {
                  e.preventDefault();
                  if (knitMode) return;
                  const cell = getCellFromPointer(e.clientX, e.clientY);
                  if (cell) {
                    setSelection({ r0: cell[0], r1: cell[0], k0: cell[1], k1: cell[1] });
                  }
                }}
                className={cn(
                  'col-start-2 row-start-2 block rounded-[2px] bg-paper shadow-kw-md focus-visible:outline-2 focus-visible:outline-accent focus-visible:-outline-offset-2',
                  knitMode
                    ? 'cursor-pointer touch-pan-x touch-pan-y'
                    : effectiveTool === 'h'
                    ? isPanning
                      ? 'cursor-grabbing touch-none'
                      : 'cursor-grab touch-none'
                    : 'cursor-crosshair touch-none'
                )}
              />

              {!knitMode && (
                <Stepper
                  orientation="vertical"
                  order="inc-dec"
                  size="xs"
                  fn="canvas"
                  label={lang === 'hu' ? 'Oszlop hozzáadása vagy törlése jobbra' : 'Add or remove right column'}
                  value={lang === 'hu' ? 'J' : 'R'}
                  valueClassName="py-0.5 text-[9px] leading-none"
                  className="col-start-3 row-start-2 backdrop-blur-sm shadow-kw-sm"
                  decrementDisabled={doc.cols <= 2}
                  incrementDisabled={doc.cols >= 300}
                  onDecrement={() => handleEdgeCol('right', 'remove')}
                  onIncrement={() => handleEdgeCol('right', 'add')}
                  decrementLabel={lang === 'hu' ? '−1 oszlop jobbra' : '−1 right column'}
                  incrementLabel={lang === 'hu' ? '+1 oszlop jobbra' : '+1 right column'}
                />
              )}

              {!knitMode && (
                <Stepper
                  size="xs"
                  fn="canvas"
                  label={lang === 'hu' ? 'Sor hozzáadása vagy törlése alul' : 'Add or remove bottom row'}
                  value={lang === 'hu' ? 'Alul' : 'Bottom'}
                  valueClassName="text-[10px]"
                  className="col-start-2 row-start-3 gap-1 backdrop-blur-sm shadow-kw-sm"
                  decrementDisabled={doc.rows <= 2}
                  incrementDisabled={doc.rows >= 400}
                  onDecrement={() => handleEdgeRow('bottom', 'remove')}
                  onIncrement={() => handleEdgeRow('bottom', 'add')}
                  decrementLabel={lang === 'hu' ? '−1 sor alul' : '−1 bottom row'}
                  incrementLabel={lang === 'hu' ? '+1 sor alul' : '+1 bottom row'}
                />
              )}
            </div>
          </div>
        </div>

        {/* RIGHT STITCH SYMBOLS ISLAND (Desktop lg+: Mirror-Symmetric 1-col [Text] [Glyph] without yo/kfb codes) */}
        {!knitMode && !zenMode && (
          <aside
            className={cn(
              'hidden lg:flex order-3 shrink-0 rounded-kw-lg bg-surface shadow-[var(--kw-island-light),var(--kw-shadow-sm)] flex-col overflow-hidden',
              symbolsCompact ? 'lg:w-[52px]' : 'lg:w-[228px] xl:w-[240px]'
            )}
          >
            {symbolsCompact ? (
              <div className="flex flex-col items-center gap-1.5 p-1.5 flex-1 min-h-0 overflow-hidden">
                <Button
                  variant="rail"
                  size="rail"
                  fn="draw"
                  onClick={() => setSymbolsCompact(false)}
                  aria-expanded={false}
                  aria-label={lang === 'hu' ? 'Szemjelek oszlop kinyitása' : 'Open stitch symbols'}
                  title={lang === 'hu' ? 'Szemjelek oszlop kinyitása' : 'Open stitch symbols'}
                  className="w-full min-h-[34px] shrink-0"
                >
                  <PanelRightOpen className="w-4 h-4" />
                </Button>

                <div className="flex flex-col gap-1 flex-1 min-h-0 overflow-y-auto overflow-x-hidden w-full pt-1">
                  {allStitches.map((st) => {
                    const active = curSym === st.idx;
                    const shortTitle = (lang === 'hu' ? st.titleHu : st.titleEn).split('(')[0].trim();
                    return (
                      <Button
                        key={`sym-rail-${st.idx}`}
                        variant={active ? 'soft' : 'rail'}
                        size="icon"
                        fn="draw"
                        aria-pressed={active}
                        title={shortTitle}
                        onClick={() => {
                          setCurSym(st.idx);
                          if (['e', 'n', 'h', 'i'].includes(tool)) setTool('p');
                        }}
                        className={cn('w-full font-semibold text-sm', !active && 'text-ink')}
                      >
                        {st.glyph}
                      </Button>
                    );
                  })}
                </div>

                <div className="shrink-0 w-full pt-1">
                  <Button
                    variant="rail"
                    size="icon"
                    fn="draw"
                    onClick={() => setCustomStitchModalOpen(true)}
                    title={t.panels.addCustomStitch}
                    aria-label={t.panels.addCustomStitch}
                    className="w-full min-h-[34px] text-ink-muted hover:text-fn-draw-ink"
                  >
                    <PlusCircle className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <div className="shrink-0 px-3 pt-2.5 pb-1.5 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <Button
                      variant="rail"
                      size="rail"
                      fn="draw"
                      onClick={() => setSymbolsCompact(true)}
                      aria-expanded={true}
                      aria-label={lang === 'hu' ? 'Szemjelek oszlop bezárása' : 'Close stitch symbols'}
                      title={lang === 'hu' ? 'Szemjelek oszlop bezárása' : 'Close stitch symbols'}
                      className="shrink-0"
                    >
                      <PanelRightClose className="w-4 h-4" />
                    </Button>
                    <h2 className="text-xs font-semibold text-ink truncate text-right">
                      {t.panels.symbols}
                    </h2>
                  </div>
                  <p className="text-[11px] text-ink-muted leading-snug text-right">
                    {lang === 'hu'
                      ? 'Ha csak színt festesz, sima szem lesz.'
                      : 'Color-only cells are plain knit.'}
                  </p>
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto px-2 pb-2">
                  <div className="flex flex-col gap-0.5">
                    {allStitches.map((st) => {
                      const active = curSym === st.idx;
                      const shortTitle = (lang === 'hu' ? st.titleHu : st.titleEn).split('(')[0].trim();
                      return (
                        <button
                          key={`sym-full-${st.idx}`}
                          type="button"
                          aria-pressed={active}
                          title={shortTitle}
                          onClick={() => {
                            setCurSym(st.idx);
                            if (['e', 'n', 'h', 'i'].includes(tool)) setTool('p');
                          }}
                          className={cn(
                            'w-full flex items-center justify-end gap-2.5 min-h-[34px] rounded-kw-sm border-0 px-2 py-1 text-right cursor-pointer transition-colors',
                            active
                              ? 'bg-surface-hover text-ink font-semibold shadow-[var(--kw-btn-shadow)]'
                              : 'bg-transparent text-ink-secondary font-medium hover:bg-surface-hover/70 hover:text-ink'
                          )}
                        >
                          <span className="min-w-0 flex-1 text-xs truncate text-right">{shortTitle}</span>
                          <span
                            className={cn(
                              'w-6 h-6 rounded-[3px] flex items-center justify-center font-semibold text-sm shrink-0',
                              active
                                ? 'bg-fn-draw text-fn-draw-fg'
                                : 'bg-surface-recessed text-ink'
                            )}
                          >
                            {st.glyph}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="shrink-0 bg-surface px-2 pt-1.5 pb-2">
                  <ListRowButton
                    density="sm"
                    fn="draw"
                    onClick={() => setCustomStitchModalOpen(true)}
                    className="justify-between font-medium"
                  >
                    <ArrowUpRight className="w-3.5 h-3.5 shrink-0 text-ink-muted" />
                    <span className="flex items-center gap-2 min-w-0">
                      <span className="truncate">{t.panels.addCustomStitch}</span>
                      <PlusCircle className="w-4 h-4 shrink-0 text-fn-draw-ink" />
                    </span>
                  </ListRowButton>
                </div>
              </>
            )}
          </aside>
        )}

        {/* TABLET RIGHT DOCKED STUDIO RAIL (md to < lg, 768px–1023px) */}
        {!knitMode && !zenMode && (
          <aside
            aria-label={lang === 'hu' ? 'Tabletes jobb eszköztár' : 'Tablet right toolbar'}
            className="hidden md:flex lg:hidden order-3 shrink-0 w-[52px] rounded-kw-lg bg-surface shadow-[var(--kw-island-light),var(--kw-shadow-sm)] flex-col items-center gap-1.5 py-2 px-1.5 overflow-y-auto"
          >
            <Button
              variant="rail"
              size="icon"
              fn="draw"
              disabled={undoStack.length === 0}
              onClick={handleUndo}
              title={t.toolbar.undo}
              aria-label={t.toolbar.undo}
              className="w-full min-h-[40px]"
            >
              <Undo2 className="w-4 h-4" />
            </Button>
            <Button
              variant="rail"
              size="icon"
              fn="draw"
              disabled={redoStack.length === 0}
              onClick={handleRedo}
              title={t.toolbar.redo}
              aria-label={t.toolbar.redo}
              className="w-full min-h-[40px]"
            >
              <Redo2 className="w-4 h-4" />
            </Button>

            <div className="w-full pt-1.5 flex flex-col gap-1.5">
              <button
                type="button"
                onClick={() => setTouchSheet((s) => (s === 'stitches' ? null : 'stitches'))}
                aria-expanded={touchSheet === 'stitches'}
                aria-label={t.panels.symbols}
                title={t.panels.symbols}
                className={cn(
                  'w-full min-h-[40px] rounded-kw-sm border-0 flex items-center justify-center font-semibold text-base cursor-pointer transition-colors',
                  touchSheet === 'stitches'
                    ? 'bg-surface-hover text-fn-draw-ink shadow-[var(--kw-btn-shadow)]'
                    : 'bg-surface-recessed text-ink hover:bg-surface-hover'
                )}
              >
                {(allStitches[curSym] ?? allStitches[0])?.glyph ?? '■'}
              </button>

              <button
                type="button"
                onClick={() => setTouchSheet((s) => (s === 'yarn' ? null : 'yarn'))}
                aria-expanded={touchSheet === 'yarn'}
                aria-label={t.panels.yarns}
                title={t.panels.yarns}
                className={cn(
                  'w-full min-h-[40px] rounded-kw-sm border-0 flex items-center justify-center cursor-pointer transition-colors',
                  touchSheet === 'yarn'
                    ? 'bg-surface-hover shadow-[var(--kw-btn-shadow)]'
                    : 'bg-surface-recessed hover:bg-surface-hover'
                )}
              >
                <span
                  className="w-6 h-6 rounded-kw-sm shadow-[inset_0_0_0_1px_rgba(128,134,148,0.4)] flex items-center justify-center font-mono text-xs font-bold"
                  style={{
                    backgroundColor: doc.pal[curYarn] ?? DEFAULT_PALETTE[0],
                    color: contrastInk(doc.pal[curYarn] ?? DEFAULT_PALETTE[0]),
                  }}
                >
                  {YARN_LETTERS[curYarn]}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setInspectorModalOpen((v) => !v)}
                aria-expanded={inspectorModalOpen}
                aria-label={t.toolbar.rightPanel}
                title={t.toolbar.rightPanel}
                className={cn(
                  'relative w-full min-h-[40px] rounded-kw-sm border-0 flex items-center justify-center cursor-pointer transition-colors',
                  analysis.mismatchRows.length > 0
                    ? 'bg-fn-danger-soft text-fn-danger-ink'
                    : inspectorModalOpen
                    ? 'bg-surface-hover text-fn-knit-ink shadow-[var(--kw-btn-shadow)]'
                    : 'bg-surface-recessed text-ink-secondary hover:bg-surface-hover hover:text-ink'
                )}
              >
                {analysis.mismatchRows.length > 0 || analysis.floatRows.length > 0 ? (
                  <AlertTriangle className="w-4 h-4" />
                ) : (
                  <ClipboardCheck className="w-4 h-4" />
                )}
              </button>
            </div>

            <div className="w-full pt-1.5 mt-auto flex flex-col gap-1">
              <ToggleButton
                layout="tile"
                fn="canvas"
                pressed={view === 'k'}
                onClick={() => setView(view === 'g' ? 'k' : 'g')}
                title={view === 'g' ? t.toolbar.knitted : t.toolbar.grid}
                aria-label={view === 'g' ? t.toolbar.knitted : t.toolbar.grid}
                className="w-full min-h-[40px] py-1"
              >
                <Grid className="w-4 h-4" />
              </ToggleButton>
              <Button
                variant="rail"
                size="icon"
                fn="canvas"
                onClick={() => setZoom(computeFitZoom())}
                title={t.toolbar.fit}
                aria-label={t.toolbar.fit}
                className="w-full min-h-[40px] text-[10px] font-mono"
              >
                {t.toolbar.fit}
              </Button>
              <Button
                variant="rail"
                size="icon"
                fn="canvas"
                onClick={() => setZenMode(true)}
                title={lang === 'hu' ? 'Zen mód' : 'Zen mode'}
                aria-label={lang === 'hu' ? 'Zen mód' : 'Zen mode'}
                className="w-full min-h-[40px]"
              >
                <Maximize2 className="w-4 h-4" />
              </Button>
            </div>
          </aside>
        )}
      </div>

      {/* BOTTOM THUMB-ZONE KNIT DOCK */}
      {knitMode && (
        <div className="shrink-0 rounded-kw-lg bg-surface px-3 sm:px-5 py-2.5 space-y-2 shadow-[var(--kw-island-light),var(--kw-shadow-md)]">
          {trackerChunks.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap">
              {trackerChunks.map((chunk, idx) => {
                const done = doneStepIdxs.includes(idx);
                const bgHex = chunk.yarnIdx >= 0 ? doc.pal[chunk.yarnIdx] ?? DEFAULT_PALETTE[0] : undefined;
                const fgHex = bgHex ? contrastInk(bgHex) : undefined;
                const label = lang === 'hu' ? chunk.labelHu : chunk.labelEn;
                const tip = getGlossaryTip(chunk.code, lang);
                return (
                  <button
                    key={idx}
                    type="button"
                    aria-pressed={done}
                    title={tip ?? undefined}
                    onClick={() => {
                      setDoneStepIdxs((prev) => (prev.includes(idx) ? prev.filter((x) => x !== idx) : [...prev, idx]));
                      if (chunk.code !== 'k' && chunk.code !== 'p' && tip) {
                        setKnitTipCode((prev) => (prev === chunk.code ? null : chunk.code));
                      }
                    }}
                    className={cn(
                      'inline-flex items-center gap-2 min-h-[40px] sm:min-h-[44px] px-3 py-1.5 rounded-kw-sm border-0 text-sm sm:text-base font-bold whitespace-nowrap shrink-0 cursor-pointer transition-opacity',
                      done
                        ? 'bg-surface-subtle text-ink-muted line-through opacity-50 shadow-none'
                        : 'bg-surface-subtle/90 text-ink hover:bg-surface-hover shadow-[var(--kw-btn-shadow)] active:translate-y-[1px] active:shadow-none'
                    )}
                  >
                    {!chunk.isNoStitch && bgHex ? (
                      <span
                        className="w-6 h-6 rounded-kw-sm shadow-[inset_0_0_0_1px_rgba(128,134,148,0.4)] flex items-center justify-center font-mono text-xs font-extrabold shrink-0"
                        style={{ backgroundColor: bgHex, color: fgHex }}
                      >
                        {YARN_LETTERS[chunk.yarnIdx]}
                      </span>
                    ) : (
                      <span className="w-6 h-6 rounded-kw-sm bg-surface flex items-center justify-center font-mono text-xs font-bold shrink-0">
                        ×
                      </span>
                    )}
                    <span className="tabular-nums">
                      {chunk.isCableRepeat
                        ? `${chunk.count > 1 ? `${chunk.count}× ` : ''}${label}`
                        : `${chunk.count} ${label}`}
                    </span>
                    {done && <Check className="w-4 h-4 text-success shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}

          {knitTipCode && getGlossaryTip(knitTipCode, lang) && (
            <div className="flex items-center justify-between gap-2 rounded-kw-sm bg-fn-file-soft/85 px-2.5 py-1.5 text-xs text-ink">
              <span className="min-w-0">
                <strong className="font-mono mr-1.5">{knitTipCode}:</strong>
                <span>{getGlossaryTip(knitTipCode, lang)}</span>
              </span>
              <button
                type="button"
                onClick={() => setKnitTipCode(null)}
                aria-label={lang === 'hu' ? 'Tipp bezárása' : 'Dismiss tip'}
                className="w-6 h-6 rounded-kw-sm border-0 flex items-center justify-center text-ink-muted hover:text-ink cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {usedLegendStitches.some((st) => st.idx > 0) && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap">
              <span className="inline-flex items-center gap-1 text-xs font-bold text-ink-secondary shrink-0">
                <Highlighter className="w-3.5 h-3.5 text-fn-knit-ink" />
                <span>{lang === 'hu' ? 'Jelölő:' : 'Marker:'}</span>
              </span>
              {usedLegendStitches
                .filter((st) => st.idx > 0)
                .map((st) => {
                  const active = highlightSym === st.idx;
                  const tip = getGlossaryTip(st.code, lang);
                  return (
                    <button
                      key={`mk-${st.idx}`}
                      type="button"
                      aria-pressed={active}
                      title={tip ?? (lang === 'hu' ? st.titleHu : st.titleEn)}
                      onClick={() => {
                        setHighlightSym((prev) => (prev === st.idx ? null : st.idx));
                        if (tip) setKnitTipCode((prev) => (prev === st.code ? null : st.code));
                      }}
                      className={cn(
                        'min-h-[34px] px-2.5 rounded-kw-sm border-0 font-mono text-xs font-bold shrink-0 cursor-pointer active:translate-y-[1px] active:shadow-none',
                        active
                          ? 'bg-fn-knit text-fn-knit-fg shadow-[var(--kw-btn-shadow-primary)]'
                          : 'bg-fn-knit-soft text-ink hover:bg-fn-knit/40 shadow-[var(--kw-btn-shadow)]'
                      )}
                    >
                      {st.glyph} {st.code}
                    </button>
                  );
                })}
              {(highlightSym !== null || highlightYarn !== null) && (
                <button
                  type="button"
                  onClick={() => {
                    setHighlightSym(null);
                    setHighlightYarn(null);
                  }}
                  className="min-h-[34px] px-2.5 rounded-kw-sm border-0 bg-fn-danger-soft text-xs font-bold text-fn-danger-ink hover:bg-fn-danger/25 shadow-[var(--kw-btn-shadow)] active:translate-y-[1px] active:shadow-none shrink-0 cursor-pointer"
                >
                  {lang === 'hu' ? 'Törlés' : 'Clear'}
                </button>
              )}
            </div>
          )}

          {/* Primary One-Handed Thumb Controls */}
          <div className="flex items-center gap-2 sm:gap-3">
            <Button
              variant="secondary"
              fn="knit"
              onClick={retreatKnitRow}
              className="min-h-[52px] min-w-[56px] sm:min-w-[68px] rounded-kw-md"
              aria-label={t.tracker.prev}
            >
              <ChevronLeft className="w-6 h-6" />
            </Button>
            <div className="px-2 sm:px-3 text-center shrink-0">
              <div className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-ink leading-none">
                {doc.trk || '–'}
                <span className="text-sm font-semibold text-ink-secondary"> / {doc.rows}</span>
              </div>
            </div>
            <Button
              variant="primary"
              size="lg"
              fn="knit"
              onClick={advanceKnitRow}
              className="flex-1 min-h-[52px] text-base sm:text-lg"
            >
              <span>{t.tracker.next}</span>
              <ChevronRight className="w-5 h-5 sm:w-6 sm:h-6" />
            </Button>
            <button
              type="button"
              onClick={advanceKnitRow}
              title={lang === 'hu' ? 'Koppints ide a következő sorra ugráshoz' : 'Tap here to advance to the next row'}
              className="hidden lg:block max-w-md truncate text-left font-mono text-xs font-medium text-ink border-0 bg-fn-knit-soft/75 hover:bg-fn-knit/25 rounded-kw-sm px-3 py-3 shadow-[var(--kw-btn-shadow)] active:translate-y-[1px] active:shadow-none cursor-pointer"
            >
              {trackerText}
            </button>
          </div>
        </div>
      )}

      {/* PHONE (< 768px) FLOATING ISLANDS + SHARED TOUCH SHEETS (< 1024px) */}
      {!knitMode && (
        <>
          <MobileFloatingStudio
            doc={doc}
            onChangeDoc={onChangeDoc}
            pushUndo={pushUndo}
            lang={lang}
            zenMode={zenMode}
            onToggleZen={() => setZenMode((v) => !v)}
            stylusOnly={stylusOnly}
            onToggleStylusOnly={() => setStylusOnly((v) => !v)}
            toolButtons={toolButtons}
            effectiveTool={effectiveTool}
            setTool={setTool}
            allStitches={allStitches}
            curSym={curSym}
            setCurSym={setCurSym}
            onSelectToolAfterStitchOrYarn={() => {
              if (['e', 'n', 'h', 'i'].includes(tool)) setTool('p');
            }}
            curYarn={curYarn}
            setCurYarn={setCurYarn}
            yarnStats={yarnStats}
            showYarnLetters={showYarnLetters}
            onToggleYarnLetters={() => setShowYarnLetters((v) => !v)}
            brushMode={brushMode}
            setBrushMode={setBrushMode}
            symX={symX}
            onToggleSymX={() => setSymX((v) => !v)}
            symY={symY}
            onToggleSymY={() => setSymY((v) => !v)}
            highlightYarn={highlightYarn}
            setHighlightYarn={setHighlightYarn}
            highlightSym={highlightSym}
            setHighlightSym={setHighlightSym}
            canUndo={undoStack.length > 0}
            canRedo={redoStack.length > 0}
            onUndo={handleUndo}
            onRedo={handleRedo}
            zoom={zoom}
            setZoom={setZoom}
            computeFitZoom={computeFitZoom}
            view={view}
            setView={setView}
            analysis={analysis}
            inspectorOpen={inspectorModalOpen}
            onOpenInspector={() => {
              if (analysis.mismatchRows.length > 0 || analysis.floatRows.length > 0) {
                jumpToFirstIssue();
              } else {
                setInspectorModalOpen(true);
              }
            }}
            onOpenCustomStitch={() => setCustomStitchModalOpen(true)}
            onOpenCommandPalette={() => {
              setCommandQuery('');
              setCommandOpen(true);
            }}
            onOpenFills={() => {
              setPatternSizeOpen(false);
              setActiveDrawer('fills');
            }}
            onOpenCanvasDrawer={() => {
              setPatternSizeOpen(true);
              setActiveDrawer('pattern');
            }}
            setStatusMsg={setStatusMsg}
            activeSheet={touchSheet}
            setActiveSheet={setTouchSheet}
          />

          <TouchStudioSheet
            sheet={touchSheet}
            onClose={() => setTouchSheet(null)}
            doc={doc}
            onChangeDoc={onChangeDoc}
            pushUndo={pushUndo}
            lang={lang}
            allStitches={allStitches}
            curSym={curSym}
            setCurSym={setCurSym}
            onSelectToolAfterStitchOrYarn={() => {
              if (['e', 'n', 'h', 'i'].includes(tool)) setTool('p');
            }}
            curYarn={curYarn}
            setCurYarn={setCurYarn}
            yarnStats={yarnStats}
            showYarnLetters={showYarnLetters}
            onToggleYarnLetters={() => setShowYarnLetters((v) => !v)}
            onOpenCustomStitch={() => setCustomStitchModalOpen(true)}
          />
        </>
      )}

      {/* Fingertip Offset Touch Loupe */}
      {touchLoupe && !knitMode && !activeDrawer && !commandOpen && (
        <div
          aria-hidden="true"
          className="fixed pointer-events-none z-50 flex items-center gap-2 rounded-kw-md border-0 bg-surface/95 backdrop-blur-md shadow-[var(--kw-island-light),var(--kw-shadow-lg)] px-2.5 py-1.5 font-mono text-xs font-semibold text-ink tabular-nums"
          style={{
            left: Math.max(12, Math.min(typeof window !== 'undefined' ? window.innerWidth - 180 : 300, touchLoupe.clientX - 74)),
            top: Math.max(58, touchLoupe.clientY - 82),
          }}
        >
          <span
            className="w-5 h-5 rounded-[2.5px] shadow-[inset_0_0_0_1px_rgba(128,134,148,0.4)] flex items-center justify-center text-[11px] font-bold shrink-0"
            style={{
              backgroundColor:
                doc.grid[touchLoupe.r]?.[touchLoupe.k] >= 0
                  ? doc.pal[doc.grid[touchLoupe.r][touchLoupe.k]] ?? DEFAULT_PALETTE[0]
                  : 'transparent',
              color:
                doc.grid[touchLoupe.r]?.[touchLoupe.k] >= 0
                  ? contrastInk(doc.pal[doc.grid[touchLoupe.r][touchLoupe.k]] ?? DEFAULT_PALETTE[0])
                  : 'inherit',
            }}
          >
            {allStitches[doc.sy[touchLoupe.r]?.[touchLoupe.k] ?? 0]?.glyph ?? ''}
          </span>
          <span>
            {lang === 'hu' ? 'Sor' : 'R'} {doc.rows - touchLoupe.r} · {lang === 'hu' ? 'Sz' : 'S'} {doc.cols - touchLoupe.k}
            {dragDims ? ` (${dragDims.w}×${dragDims.h})` : ''}
          </span>
        </div>
      )}

      {/* Cursor-Attached Studio Ghost HUD */}
      {hoverHud && !knitMode && !activeDrawer && !commandOpen && (
        <div
          aria-hidden="true"
          className="fixed pointer-events-none z-40 rounded-kw-sm border-0 bg-surface/95 backdrop-blur-md shadow-[var(--kw-island-light),var(--kw-shadow-md)] px-2.5 py-1 font-mono text-[11px] font-medium text-ink tabular-nums"
          style={{
            left: Math.min(typeof window !== 'undefined' ? window.innerWidth - 190 : 900, hoverHud.clientX + 16),
            top: Math.min(typeof window !== 'undefined' ? window.innerHeight - 56 : 700, hoverHud.clientY + 18),
          }}
        >
          <div>
            {lang === 'hu' ? 'Sor' : 'Row'} {doc.rows - hoverHud.r} · {lang === 'hu' ? 'Szem' : 'St'} {doc.cols - hoverHud.k}
            {dragDims ? ` · ${dragDims.w}×${dragDims.h}` : ''}
          </div>
          {pendingStamp ? (
            <div className="text-[11px] text-accent">
              {pendingStamp.name} ({pendingStamp.w}×{pendingStamp.h})
            </div>
          ) : effectiveTool === 'i' ? (
            <div className="text-[11px] text-accent">
              {doc.grid[hoverHud.r]?.[hoverHud.k] >= 0 ? `${YARN_LETTERS[doc.grid[hoverHud.r][hoverHud.k]]} · ` : ''}
              {allStitches[doc.sy[hoverHud.r]?.[hoverHud.k] ?? 0]?.code ?? 'k'}
            </div>
          ) : null}
        </div>
      )}

      {/* Searchable Command Palette (Ctrl/Cmd + K) */}
      <Modal open={commandOpen} onClose={() => setCommandOpen(false)} maxWidthClass="max-w-lg max-h-[80vh]">
        <div className="px-4 py-3 flex items-center gap-2">
          <Search className="w-4 h-4 text-ink-muted shrink-0" />
          <input
            autoFocus
            type="text"
            value={commandQuery}
            onChange={(e) => setCommandQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && filteredCommands[0]) {
                e.preventDefault();
                filteredCommands[0].run();
                setCommandOpen(false);
              }
            }}
            placeholder={lang === 'hu' ? 'Parancs vagy eszköz keresése...' : 'Type a command or action...'}
            className="w-full bg-transparent text-sm font-medium text-ink focus:outline-none"
          />
          <Button variant="secondary" size="sm" onClick={() => setCommandOpen(false)}>
            Esc
          </Button>
        </div>
        <div className="overflow-y-auto space-y-0.5 p-2 max-h-96">
          {filteredCommands.length === 0 ? (
            <p className="p-4 text-sm text-ink-muted text-center">
              {lang === 'hu' ? 'Nincs találat.' : 'No matching command.'}
            </p>
          ) : (
            filteredCommands.map((cmd) => (
              <button
                key={cmd.id}
                type="button"
                onClick={() => {
                  cmd.run();
                  setCommandOpen(false);
                }}
                className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-kw-sm text-left text-sm hover:bg-accent-soft cursor-pointer"
              >
                <span className="font-semibold text-ink">{cmd.label}</span>
                <span className="font-mono text-xs text-ink-muted shrink-0">{cmd.group}</span>
              </button>
            ))
          )}
        </div>
      </Modal>

      {/* Transient Floating Status Toast (neutral high-contrast surface so info != danger) */}
      {statusMsg && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-18 md:bottom-5 left-3 right-3 sm:left-auto sm:right-5 z-[var(--kw-z-toast)] sm:max-w-sm rounded-kw-md bg-ink shadow-kw-lg px-4 py-2.5 flex items-center gap-3 text-[13px] font-medium text-canvas"
        >
          <span className="flex-1 tabular-nums">{statusMsg}</span>
          <button
            type="button"
            onClick={() => setStatusMsg('')}
            aria-label={lang === 'hu' ? 'Értesítés bezárása' : 'Dismiss notification'}
            className="w-7 h-7 rounded-kw-sm flex items-center justify-center text-canvas/75 hover:text-canvas hover:bg-canvas/15 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* SECONDARY OVERLAY DRAWERS (Fills/Stamps & Pattern Setup/Resize/Export) */}
      {activeDrawer !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={
            activeDrawer === 'fills'
              ? lang === 'hu'
                ? 'Kitöltések és motívumok'
                : 'Fills & Motifs'
              : lang === 'hu'
              ? 'Beállítások és export'
              : 'Pattern & Export'
          }
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveDrawer(null);
          }}
          className="fixed inset-0 z-[var(--kw-z-modal)] flex bg-black/50 backdrop-blur-xs"
        >
          {activeDrawer === 'fills' && (
            <div
              style={
                drawerDragY > 0
                  ? { transform: `translateY(${drawerDragY}px)`, transition: 'none' }
                  : { transition: 'transform 180ms cubic-bezier(0.16, 1, 0.3, 1)' }
              }
              className="fixed inset-x-0 bottom-0 max-h-[85dvh] rounded-t-[10px] sm:static sm:ml-auto sm:w-full sm:max-w-md sm:h-full sm:max-h-none sm:rounded-none bg-surface shadow-kw-lg flex flex-col pb-safe"
            >
              <div
                onPointerDown={(e) => {
                  if (window.innerWidth >= 640 || (e.target as HTMLElement).closest('button')) return;
                  drawerDragStartYRef.current = e.clientY;
                  drawerDragStartTimeRef.current = performance.now();
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    // ignore
                  }
                }}
                onPointerMove={(e) => {
                  if (drawerDragStartYRef.current === null) return;
                  setDrawerDragY(Math.max(0, e.clientY - drawerDragStartYRef.current));
                }}
                onPointerUp={(e) => {
                  if (drawerDragStartYRef.current === null) return;
                  const dy = Math.max(0, e.clientY - drawerDragStartYRef.current);
                  const dt = Math.max(1, performance.now() - drawerDragStartTimeRef.current);
                  try {
                    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
                  } catch {
                    // ignore
                  }
                  drawerDragStartYRef.current = null;
                  setDrawerDragY(0);
                  if (dy > 85 || (dy > 32 && dy / dt > 0.45)) setActiveDrawer(null);
                }}
                onPointerCancel={() => {
                  drawerDragStartYRef.current = null;
                  setDrawerDragY(0);
                }}
                className="sticky top-0 z-10 bg-surface rounded-t-[10px] sm:rounded-none touch-none sm:touch-auto select-none"
              >
                <div className="sm:hidden pt-2.5 pb-1 flex justify-center cursor-grab active:cursor-grabbing">
                  <span className="w-10 h-1.5 rounded-full bg-line-strong" aria-hidden="true" />
                </div>
                <div className="px-5 py-3 flex items-center justify-between gap-3">
                  <h2 className="font-display text-base font-semibold text-ink">
                    {lang === 'hu' ? 'Kitöltések és motívumok' : 'Fills & Motifs'}
                  </h2>
                  <Button variant="ghost" size="sm" onClick={() => setActiveDrawer(null)} className="min-h-[38px]">
                    <X className="w-4 h-4" />
                    <span>{lang === 'hu' ? 'Bezárás' : 'Close'}</span>
                  </Button>
                </div>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3">
                <p className="text-xs text-ink-secondary leading-relaxed">
                  {lang === 'hu'
                    ? 'Töltsd ki gyorsan az egész rácsot (vagy a kijelölést) klasszikus kötésmintákkal, vagy ments el saját motívumokat későbbi használatra.'
                    : 'Quickly fill the grid (or your selection) with classic stitch patterns, or save reusable motif stamps for later.'}
                </p>
                <CollapsiblePanel title={t.panels.fills} defaultOpen>
                  <div className="mt-3 space-y-2.5 text-sm">
                    <Select compact value={fillType} onChange={(e) => setFillType(e.target.value as typeof fillType)}>
                      <option value="hound">{lang === 'hu' ? 'Tyúklábminta' : 'Houndstooth'}</option>
                      <option value="hstripe">{lang === 'hu' ? 'Vízszintes csíkok' : 'Horizontal stripes'}</option>
                      <option value="vstripe">{lang === 'hu' ? 'Függőleges csíkok' : 'Vertical stripes'}</option>
                      <option value="check">{lang === 'hu' ? 'Sakktábla' : 'Checkerboard'}</option>
                      <option value="zig">{lang === 'hu' ? 'Cikkcakk' : 'Zigzag'}</option>
                      <option value="diam">{lang === 'hu' ? 'Rombusz' : 'Diamond'}</option>
                    </Select>
                    <div className="grid grid-cols-2 gap-2">
                      <Select compact value={fillYarn1} onChange={(e) => setFillYarn1(Number(e.target.value))}>
                        {doc.pal.map((_, i) => (
                          <option key={i} value={i}>
                            {lang === 'hu' ? 'Fonal' : 'Yarn'} {YARN_LETTERS[i]}
                          </option>
                        ))}
                      </Select>
                      <Select compact value={fillYarn2} onChange={(e) => setFillYarn2(Number(e.target.value))}>
                        {doc.pal.map((_, i) => (
                          <option key={i} value={i}>
                            {lang === 'hu' ? 'Fonal' : 'Yarn'} {YARN_LETTERS[i]}
                          </option>
                        ))}
                      </Select>
                    </div>
                    {fillType !== 'hound' && (
                      <label className="block">
                        <span className="text-[13px] font-medium text-ink-secondary">
                          {lang === 'hu' ? 'Méret (cella)' : 'Size (cells)'}
                        </span>
                        <Input
                          compact
                          type="number"
                          min={1}
                          max={12}
                          value={fillSize}
                          onChange={(e) => setFillSize(Number(e.target.value))}
                          className="mt-1 tabular-nums"
                        />
                      </label>
                    )}
                    <Button
                      variant="primary"
                      fn="draw"
                      onClick={() => {
                        handleApplyFillPattern();
                        setActiveDrawer(null);
                      }}
                      className="w-full"
                    >
                      {t.panels.applyFill}
                    </Button>
                  </div>
                </CollapsiblePanel>

                <CollapsiblePanel title={`${t.panels.stamps} (${stamps.length})`} defaultOpen>
                  <div className="mt-3 space-y-2.5 text-sm">
                    {selection ? (
                      <div className="space-y-1.5">
                        <Input
                          compact
                          type="text"
                          placeholder={lang === 'hu' ? 'Motívum neve...' : 'Motif name...'}
                          value={stampName}
                          onChange={(e) => setStampName(e.target.value)}
                        />
                        <Button variant="primary" fn="draw" onClick={handleSaveStamp} className="w-full">
                          {t.panels.saveStamp}
                        </Button>
                      </div>
                    ) : (
                      <p className="text-[13px] text-ink-secondary leading-relaxed">
                        {lang === 'hu'
                          ? 'Jelölj ki egy területet a rácson a bélyegzőként való mentéshez.'
                          : 'Select a region on the grid to save it as a reusable motif stamp.'}
                      </p>
                    )}

                    {stamps.length > 0 && (
                      <div className="space-y-1.5 pt-1">
                        {stamps.map((st) => (
                          <div key={st.id} className="flex items-center gap-1.5">
                            <Button
                              variant="secondary"
                              fn="draw"
                              onClick={() => {
                                setPendingStamp(st);
                                setActiveDrawer(null);
                              }}
                              className="flex-1 justify-start text-left truncate px-2.5"
                            >
                              <span className="font-medium text-ink truncate">{st.name}</span>{' '}
                              <span className="text-ink-muted tabular-nums">
                                ({st.w}×{st.h})
                              </span>
                            </Button>
                            <Button
                              variant="danger"
                              size="icon"
                              onClick={() => onChangeStamps(stamps.filter((x) => x.id !== st.id))}
                              aria-label="Delete stamp"
                            >
                              <Trash2 className="w-3.5 h-3.5 text-white" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </CollapsiblePanel>
              </div>
            </div>
          )}

          {activeDrawer === 'pattern' && (
            <div
              style={
                drawerDragY > 0
                  ? { transform: `translateY(${drawerDragY}px)`, transition: 'none' }
                  : { transition: 'transform 180ms cubic-bezier(0.16, 1, 0.3, 1)' }
              }
              className="fixed inset-x-0 bottom-0 max-h-[85dvh] rounded-t-[10px] sm:static sm:ml-auto sm:w-full sm:max-w-md sm:h-full sm:max-h-none sm:rounded-none bg-surface shadow-kw-lg flex flex-col pb-safe"
            >
              <div
                onPointerDown={(e) => {
                  if (window.innerWidth >= 640 || (e.target as HTMLElement).closest('button')) return;
                  drawerDragStartYRef.current = e.clientY;
                  drawerDragStartTimeRef.current = performance.now();
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    // ignore
                  }
                }}
                onPointerMove={(e) => {
                  if (drawerDragStartYRef.current === null) return;
                  setDrawerDragY(Math.max(0, e.clientY - drawerDragStartYRef.current));
                }}
                onPointerUp={(e) => {
                  if (drawerDragStartYRef.current === null) return;
                  const dy = Math.max(0, e.clientY - drawerDragStartYRef.current);
                  const dt = Math.max(1, performance.now() - drawerDragStartTimeRef.current);
                  try {
                    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
                  } catch {
                    // ignore
                  }
                  drawerDragStartYRef.current = null;
                  setDrawerDragY(0);
                  if (dy > 85 || (dy > 32 && dy / dt > 0.45)) setActiveDrawer(null);
                }}
                onPointerCancel={() => {
                  drawerDragStartYRef.current = null;
                  setDrawerDragY(0);
                }}
                className="sticky top-0 z-10 bg-surface rounded-t-[10px] sm:rounded-none touch-none sm:touch-auto select-none"
              >
                <div className="sm:hidden pt-2.5 pb-1 flex justify-center cursor-grab active:cursor-grabbing">
                  <span className="w-10 h-1.5 rounded-full bg-line-strong" aria-hidden="true" />
                </div>
                <div className="px-5 py-3 flex items-center justify-between gap-3">
                  <h2 className="font-display text-base font-semibold text-ink">
                    {lang === 'hu' ? 'Beállítások és export' : 'Pattern & Export'}
                  </h2>
                  <Button variant="ghost" size="sm" onClick={() => setActiveDrawer(null)} className="min-h-[38px]">
                    <X className="w-4 h-4" />
                    <span>{lang === 'hu' ? 'Bezárás' : 'Close'}</span>
                  </Button>
                </div>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3">
                <CollapsiblePanel title={t.panels.pattern} defaultOpen>
                  <div className="mt-3 space-y-3 text-sm">
                    <label className="block">
                      <FieldLabel className="mb-1">{t.panels.patternName}</FieldLabel>
                      <Input
                        compact
                        type="text"
                        maxLength={80}
                        value={doc.nm}
                        onChange={(e) => onChangeDoc({ ...doc, nm: e.target.value, updatedAt: Date.now() })}
                        className="text-sm py-2"
                      />
                    </label>

                    <div className="space-y-1.5">
                      <div className="grid grid-cols-2 gap-2">
                        <label className="block">
                          <FieldLabel className="mb-1">{t.panels.stitches10}</FieldLabel>
                          <Input
                            compact
                            type="number"
                            min={5}
                            max={60}
                            value={doc.gauge.s}
                            onChange={(e) =>
                              onChangeDoc({
                                ...doc,
                                gauge: { ...doc.gauge, s: Math.min(60, Math.max(5, Number(e.target.value) || 22)) },
                                updatedAt: Date.now(),
                              })
                            }
                            className="tabular-nums"
                          />
                        </label>
                        <label className="block">
                          <FieldLabel className="mb-1">{t.panels.rows10}</FieldLabel>
                          <Input
                            compact
                            type="number"
                            min={5}
                            max={80}
                            value={doc.gauge.r}
                            onChange={(e) =>
                              onChangeDoc({
                                ...doc,
                                gauge: { ...doc.gauge, r: Math.min(80, Math.max(5, Number(e.target.value) || 30)) },
                                updatedAt: Date.now(),
                              })
                            }
                            className="tabular-nums"
                          />
                        </label>
                      </div>
                      <p className="text-[11px] text-ink-muted leading-snug">
                        {lang === 'hu'
                          ? 'Mérd le a próbakötéseden, hány szem és sor ad ki 10×10 cm-t — ebből számolja az app a valódi cm-méretet.'
                          : 'Measure stitches & rows per 10×10 cm swatch so real cm dimensions stay accurate.'}
                      </p>
                    </div>

                    <label className="block">
                      <FieldLabel className="mb-1">{t.panels.method}</FieldLabel>
                      <Select
                        compact
                        value={doc.mode}
                        onChange={(e) => {
                          pushUndo(doc);
                          onChangeDoc({ ...doc, mode: e.target.value === 'round' ? 'round' : 'flat', updatedAt: Date.now() });
                        }}
                        className="py-2"
                      >
                        <option value="flat">{t.panels.flat}</option>
                        <option value="round">{t.panels.round}</option>
                      </Select>
                    </label>

                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <Button variant="secondary" fn="file" onClick={handleSaveKnitFile}>
                        {t.panels.saveBackup}
                      </Button>
                      <Button
                        variant="secondary"
                        fn="file"
                        onClick={() => {
                          setActiveDrawer(null);
                          onNewBlank();
                        }}
                      >
                        {t.panels.newPattern}
                      </Button>
                    </div>
                  </div>
                </CollapsiblePanel>

                <CollapsiblePanel title={t.panels.preview} defaultOpen>
                  <div className="mt-3 space-y-2.5 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-ink-secondary font-medium">{lang === 'hu' ? 'Ismétlődés' : 'Repeat'}</span>
                      <Select compact value={repCount} onChange={(e) => setRepCount(Number(e.target.value))} className="w-24">
                        <option value={1}>1×</option>
                        <option value={2}>2×</option>
                        <option value={3}>3×</option>
                      </Select>
                    </div>
                    <div className="overflow-auto rounded-kw-sm border-0 bg-knit-bed p-1 flex justify-center">
                      <canvas ref={previewCanvasRef} className="max-w-full rounded-[2.5px]" />
                    </div>
                    <p className="text-ink-secondary font-medium tabular-nums">
                      {doc.cols} × {doc.rows} = {formatDimensionsCm(doc.cols, doc.rows, doc.gauge)}
                    </p>
                  </div>
                </CollapsiblePanel>

                <CollapsiblePanel
                  key={patternSizeOpen ? 'size-open' : 'size-closed'}
                  title={t.panels.size}
                  defaultOpen={patternSizeOpen}
                >
                  <div className="mt-3 space-y-3 text-sm">
                    <div className="grid grid-cols-2 gap-2">
                      <label>
                        <span className="text-[13px] font-medium text-ink-secondary">{t.size.cols}</span>
                        <Input
                          compact
                          type="number"
                          min={2}
                          max={300}
                          value={sizeCols}
                          onChange={(e) => setSizeCols(Number(e.target.value))}
                          className="mt-1 tabular-nums"
                        />
                      </label>
                      <label>
                        <span className="text-[13px] font-medium text-ink-secondary">{t.size.rows}</span>
                        <Input
                          compact
                          type="number"
                          min={2}
                          max={400}
                          value={sizeRows}
                          onChange={(e) => setSizeRows(Number(e.target.value))}
                          className="mt-1 tabular-nums"
                        />
                      </label>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <Button variant="primary" fn="canvas" onClick={handleResize}>
                        {t.size.resize}
                      </Button>
                      <Button
                        variant="secondary"
                        fn="canvas"
                        onClick={() => {
                          pushUndo(doc);
                          onChangeDoc({
                            ...doc,
                            grid: doc.grid.map((r) => r.slice().reverse()),
                            sy: doc.sy.map((r) => r.slice().reverse().map(swapHorizontalStitch)),
                            updatedAt: Date.now(),
                          });
                        }}
                      >
                        {t.size.flipH}
                      </Button>
                    </div>

                    <p className="text-[11px] text-ink-muted leading-snug">
                      {lang === 'hu'
                        ? 'Egyesével való bővítéshez vagy szűkítéshez használd a vászon 4 szélén lévő +/− gombokat.'
                        : 'For quick 1-row or 1-column changes, use the +/− controls around the canvas edges.'}
                    </p>

                    <div className="pt-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-ink-muted">{t.size.shift}</span>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={shiftWrap}
                            onChange={(e) => setShiftWrap(e.target.checked)}
                            className="w-5 h-5 accent-[var(--kw-fn-canvas)]"
                          />
                          <span>{t.size.wrap}</span>
                        </label>
                      </div>
                      <div className="grid grid-cols-4 gap-1.5">
                        <Button variant="secondary" size="icon" fn="canvas" onClick={() => handleShift(0, -1)} aria-label="Shift left" className="w-full">
                          <ArrowLeft className="w-4 h-4" />
                        </Button>
                        <Button variant="secondary" size="icon" fn="canvas" onClick={() => handleShift(-1, 0)} aria-label="Shift up" className="w-full">
                          <ArrowUp className="w-4 h-4" />
                        </Button>
                        <Button variant="secondary" size="icon" fn="canvas" onClick={() => handleShift(1, 0)} aria-label="Shift down" className="w-full">
                          <ArrowDown className="w-4 h-4" />
                        </Button>
                        <Button variant="secondary" size="icon" fn="canvas" onClick={() => handleShift(0, 1)} aria-label="Shift right" className="w-full">
                          <ArrowRight className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>

                    <div className="pt-3 flex items-end gap-2">
                      <label className="flex-1">
                        <span className="text-[13px] font-medium text-ink-secondary">{t.size.stretchLabel}</span>
                        <Input
                          compact
                          type="number"
                          min={2}
                          max={20}
                          value={stretchEvery}
                          onChange={(e) => setStretchEvery(Number(e.target.value))}
                          className="mt-1 tabular-nums"
                        />
                      </label>
                      <Button variant="secondary" fn="canvas" onClick={handleStretchRows}>
                        {t.size.stretchBtn}
                      </Button>
                    </div>
                  </div>
                </CollapsiblePanel>

                <CollapsiblePanel title={t.panels.export} defaultOpen>
                  <div className="mt-3 space-y-2.5 text-sm">
                    <div className="grid grid-cols-2 gap-1.5">
                      <Button variant="primary" fn="file" onClick={() => setPngPreviewUrl(exportPNGDataUrl(doc, allStitches, lang))}>
                        {t.export.png}
                      </Button>
                      <Button
                        variant="secondary"
                        fn="file"
                        onClick={() => {
                          const svg = buildSVGChart(doc, false, allStitches, lang);
                          triggerBlobDownload(new Blob([svg], { type: 'image/svg+xml' }), `${safeFilename(doc.nm)}.svg`);
                        }}
                      >
                        {t.export.svg}
                      </Button>
                      <Button
                        variant="secondary"
                        fn="file"
                        onClick={async () => {
                          const blob = await buildPdfBlob(doc, false, false, allStitches, lang);
                          triggerBlobDownload(blob, `${safeFilename(doc.nm)}.pdf`);
                        }}
                      >
                        {t.export.pdfColor}
                      </Button>
                      <Button
                        variant="secondary"
                        fn="file"
                        onClick={async () => {
                          const blob = await buildPdfBlob(doc, true, false, allStitches, lang);
                          triggerBlobDownload(blob, `${safeFilename(doc.nm)}-bw.pdf`);
                        }}
                      >
                        {t.export.pdfBw}
                      </Button>
                    </div>

                    <Button
                      variant="secondary"
                      fn="file"
                      onClick={async () => {
                        const blob = await buildPdfBlob(doc, false, true, allStitches, lang);
                        triggerBlobDownload(blob, `${safeFilename(doc.nm)}-tiled.pdf`);
                      }}
                      className="w-full"
                    >
                      <Grid className="w-3.5 h-3.5" />
                      {t.export.pdfTiled}
                    </Button>

                    {pngPreviewUrl && (
                      <div className="space-y-1.5 pt-1">
                        <img src={pngPreviewUrl} alt="Chart PNG export" className="w-full rounded-kw-sm" />
                        <a
                          href={pngPreviewUrl}
                          download={`${safeFilename(doc.nm)}.png`}
                          className="inline-flex items-center justify-center gap-1.5 min-h-10 px-3.5 py-2 rounded-kw-sm border-0 bg-fn-file hover:bg-fn-file-hover text-fn-file-fg shadow-[var(--kw-btn-shadow-primary)] active:translate-y-[1px] active:shadow-none font-display font-bold text-xs w-full"
                        >
                          {lang === 'hu' ? 'PNG letöltése' : 'Download PNG'}
                        </a>
                      </div>
                    )}

                    <div className="pt-3 grid grid-cols-2 gap-1.5">
                      <Button variant="secondary" fn="file" onClick={() => imgFileInputRef.current?.click()}>
                        <ImageIcon className="w-3.5 h-3.5" />
                        {t.export.imgImport}
                      </Button>
                      <Button variant="secondary" fn="file" onClick={() => knitFileInputRef.current?.click()}>
                        <Upload className="w-3.5 h-3.5" />
                        {t.export.openKnit}
                      </Button>
                    </div>
                  </div>
                </CollapsiblePanel>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Dedicated Modal: Add Custom Stitch */}
      <Modal
        open={customStitchModalOpen}
        onClose={() => setCustomStitchModalOpen(false)}
        maxWidthClass="max-w-md max-h-[88vh]"
      >
        <div className="flex items-center justify-between gap-4 px-5 py-3.5">
          <SectionTitle className="pb-0 text-base">{t.panels.addCustomStitch}</SectionTitle>
          <Button
            variant="icon"
            size="icon"
            onClick={() => setCustomStitchModalOpen(false)}
            aria-label={lang === 'hu' ? 'Bezárás' : 'Close'}
          >
            <X className="w-4 h-4" />
          </Button>
        </div>

        <div className="overflow-y-auto p-5 space-y-4 text-sm">
          <div className="space-y-3">
            <label className="block">
              <FieldLabel className="mb-1">{lang === 'hu' ? 'Szemjel neve' : 'Stitch name'}</FieldLabel>
              <Input
                compact
                type="text"
                placeholder={lang === 'hu' ? 'Név (pl. Bogyó)' : 'Name (e.g. Bobble)'}
                maxLength={30}
                value={csName}
                onChange={(e) => setCsName(e.target.value)}
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <FieldLabel className="mb-1">{lang === 'hu' ? 'Rövid kód' : 'Code'}</FieldLabel>
                <Input
                  compact
                  type="text"
                  placeholder={lang === 'hu' ? 'pl. mb' : 'e.g. mb'}
                  maxLength={8}
                  value={csCode}
                  onChange={(e) => setCsCode(e.target.value)}
                  className="font-mono"
                />
              </label>
              <label className="block">
                <FieldLabel className="mb-1">{lang === 'hu' ? 'Szimbólum (1–2 jel)' : 'Symbol (1–2 chars)'}</FieldLabel>
                <Input
                  compact
                  type="text"
                  placeholder={lang === 'hu' ? 'pl. B' : 'e.g. B'}
                  maxLength={2}
                  value={csGlyph}
                  onChange={(e) => setCsGlyph(e.target.value)}
                  className="text-center font-bold"
                />
              </label>
            </div>

            <div className="space-y-1.5">
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <FieldLabel className="mb-1">{lang === 'hu' ? 'Felhasznál (szem)' : 'Uses (stitches)'}</FieldLabel>
                  <Input
                    compact
                    type="number"
                    min={0}
                    max={6}
                    value={csUses}
                    onChange={(e) => setCsUses(Number(e.target.value))}
                    className="tabular-nums"
                  />
                </label>
                <label className="block">
                  <FieldLabel className="mb-1">{lang === 'hu' ? 'Létrehoz (szem)' : 'Makes (stitches)'}</FieldLabel>
                  <Input
                    compact
                    type="number"
                    min={0}
                    max={3}
                    value={csMakes}
                    onChange={(e) => setCsMakes(Number(e.target.value))}
                    className="tabular-nums"
                  />
                </label>
              </div>
              <p className="text-[11px] text-ink-muted leading-snug">
                {lang === 'hu'
                  ? '„Felhasznál”: hány meglévő szemet köt le a tűről. „Létrehoz”: hány új szem marad utána (pl. ráhajtás: 0 → 1).'
                  : '“Uses”: stitches consumed from needle. “Makes”: resulting stitches kept (e.g. yarn over: 0 → 1).'}
              </p>
            </div>

            <Button variant="primary" fn="draw" onClick={handleAddCustomStitch} className="w-full">
              <PlusCircle className="w-4 h-4" />
              <span>{lang === 'hu' ? 'Szemjel hozzáadása' : 'Add custom stitch'}</span>
            </Button>

            {csMsg && <p className="text-xs font-medium text-ink-secondary">{csMsg}</p>}
          </div>

          {doc.cus.length > 0 && (
            <div className="pt-3.5 space-y-2">
              <div className="text-xs font-semibold text-ink-secondary">
                {lang === 'hu' ? `Egyedi szemjelek (${doc.cus.length})` : `Custom stitches (${doc.cus.length})`}
              </div>
              <div className="space-y-1.5">
                {doc.cus.map((c, cIdx) => {
                  const fullIdx = BUILTIN_STITCHES.length + cIdx;
                  const usedCount = doc.sy.reduce(
                    (acc, row) => acc + row.filter((v) => v === fullIdx).length,
                    0
                  );
                  return (
                    <div key={`${c.n}-${cIdx}`} className="flex items-center justify-between gap-2 rounded-kw-sm bg-surface-subtle/70 px-3 py-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-6 h-6 rounded-[3px] border-0 bg-surface-recessed flex items-center justify-center font-bold shrink-0">
                          {c.g}
                        </span>
                        <span className="font-mono font-semibold text-ink">{c.n}</span>
                        <span className="text-ink-muted truncate">{c.t}</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono text-[11px] text-ink-muted tabular-nums">
                          {c.u}→{c.m}
                        </span>
                        <Button
                          variant="danger"
                          size="iconSm"
                          disabled={usedCount > 0}
                          title={
                            usedCount > 0
                              ? lang === 'hu'
                                ? `Használatban (${usedCount} cella)`
                                : `In use (${usedCount} cells)`
                              : lang === 'hu'
                              ? 'Törlés'
                              : 'Delete'
                          }
                          aria-label={lang === 'hu' ? 'Szemjel törlése' : 'Delete custom stitch'}
                          onClick={() => {
                            if (usedCount > 0) return;
                            pushUndo(doc);
                            const nextCus = doc.cus.filter((_, j) => j !== cIdx);
                            const nextSy = doc.sy.map((row) =>
                              row.map((v) => (v > fullIdx ? v - 1 : v))
                            );
                            if (curSym === fullIdx) setCurSym(0);
                            else if (curSym > fullIdx) setCurSym((s) => s - 1);
                            onChangeDoc({ ...doc, cus: nextCus, sy: nextSy, updatedAt: Date.now() });
                          }}
                        >
                          <Trash2 className="w-3.5 h-3.5 text-white" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </Modal>

      {/* Dedicated Centered Modal with Blurred Backdrop: Pattern & Checks */}
      <Modal
        open={inspectorModalOpen}
        onClose={() => setInspectorModalOpen(false)}
        maxWidthClass="max-w-xl max-h-[86vh]"
      >
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <SectionTitle className="pb-0 text-base truncate">{t.toolbar.rightPanel}</SectionTitle>
            <span className="font-mono text-xs font-semibold text-ink-muted tabular-nums shrink-0">
              {doc.cols} × {doc.rows} · {formatDimensionsCm(doc.cols, doc.rows, doc.gauge)}
            </span>
          </div>
          <Button
            variant="icon"
            size="icon"
            onClick={() => setInspectorModalOpen(false)}
            aria-label={lang === 'hu' ? 'Bezárás' : 'Close'}
          >
            <X className="w-4 h-4" />
          </Button>
        </div>

        {/* Instant Verdict + Active Row (Non-scrolling Header Section) */}
        <div className="shrink-0 space-y-2.5 px-5 pb-3">
          {analysis.mismatchRows.length > 0 || analysis.floatRows.length > 0 || analysis.multiColorRows.length > 0 ? (
            <Alert
              tone={analysis.mismatchRows.length > 0 ? 'danger' : 'warning'}
              className="px-3.5 py-2.5 text-xs space-y-1.5"
            >
              {analysis.mismatchRows.length > 0 && (
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 font-bold">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {lang === 'hu'
                        ? `Szemszám-eltérés ${analysis.mismatchRows.length} sorban`
                        : `Stitch count mismatch in ${analysis.mismatchRows.length} row(s)`}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {analysis.mismatchRows.slice(0, 10).map((rn) => (
                      <button
                        key={`mdl-err-${rn}`}
                        type="button"
                        onClick={() => {
                          setCursor((prev) => ({ ...prev, r: Math.max(0, Math.min(doc.rows - 1, doc.rows - rn)) }));
                          setInspectorModalOpen(false);
                          window.requestAnimationFrame(() => scrollToChartRow(rn));
                        }}
                        className="rounded-kw-sm border-0 bg-surface/90 text-ink px-2 py-0.5 font-mono text-[11px] font-bold shadow-[var(--kw-btn-shadow)] cursor-pointer active:translate-y-[1px]"
                      >
                        {lang === 'hu' ? `${rn}. sor` : `R${rn}`}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {analysis.floatRows.length > 0 && (
                <div className="space-y-1">
                  <div className="font-semibold">
                    {lang === 'hu'
                      ? `Hosszú szál (> ${floatLimit} szem) ${analysis.floatRows.length} sorban:`
                      : `Long floats (> ${floatLimit} sts) in ${analysis.floatRows.length} row(s):`}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {analysis.floatRows.slice(0, 10).map((rn) => (
                      <button
                        key={`mdl-flt-${rn}`}
                        type="button"
                        onClick={() => {
                          setCursor((prev) => ({ ...prev, r: Math.max(0, Math.min(doc.rows - 1, doc.rows - rn)) }));
                          setInspectorModalOpen(false);
                          window.requestAnimationFrame(() => scrollToChartRow(rn));
                        }}
                        className="rounded-kw-sm border-0 bg-surface/85 text-ink px-2 py-0.5 font-mono text-[11px] font-semibold shadow-[var(--kw-btn-shadow)] cursor-pointer active:translate-y-[1px]"
                      >
                        {lang === 'hu' ? `${rn}. sor` : `R${rn}`}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {analysis.multiColorRows.length > 0 && (
                <div className="text-[11px] opacity-90">
                  {t.checks.colorWarn} {analysis.multiColorRows.slice(0, 8).join(', ')}
                  {analysis.multiColorRows.length > 8 ? '…' : ''}
                </div>
              )}
            </Alert>
          ) : (
            <div className="rounded-kw-md bg-fn-knit-soft/75 text-fn-knit-ink px-3.5 py-2.5 text-xs font-semibold flex items-center gap-2">
              <Check className="w-4 h-4 shrink-0" />
              <span>
                {lang === 'hu'
                  ? `Minden sor szemszáma rendben (${doc.rows} sor)`
                  : `All ${doc.rows} rows match stitch counts`}
              </span>
            </div>
          )}

          {activeLiveRow && (
            <div className="rounded-kw-sm bg-fn-knit-soft/45 px-3 py-2 text-xs space-y-1">
              <div className="flex items-center justify-between gap-2 tabular-nums">
                <span className="font-semibold text-fn-knit-ink">
                  {lang === 'hu' ? `${activeLiveRow.rowNum}. sor (${activeLiveRow.tag})` : `Row ${activeLiveRow.rowNum} (${activeLiveRow.tag})`}
                </span>
                <span className={cn('font-mono text-[11px] font-semibold', activeRowAnalysis?.status === 'mismatch' ? 'text-danger' : 'text-ink-muted')}>
                  {activeRowAnalysis
                    ? `${activeRowAnalysis.uses} → ${activeRowAnalysis.made}`
                    : `${doc.cols} → ${doc.cols}`}
                </span>
              </div>
              <div className="font-mono text-ink-secondary break-words leading-snug">
                {activeLiveRow.text}
              </div>
            </div>
          )}
        </div>

        {/* Scrollable Unified Body */}
        <div className="flex-1 min-h-0 overflow-y-auto px-5 pb-4 space-y-4">
          {/* 1. Yarns & Stitches Spotlight */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-ink-secondary">
                {lang === 'hu' ? 'Fonaligény és kiemelés a rácson' : 'Yarns & canvas spotlight'}
              </span>
              {(highlightYarn !== null || highlightSym !== null) && (
                <button
                  type="button"
                  onClick={() => {
                    setHighlightYarn(null);
                    setHighlightSym(null);
                  }}
                  className="rounded-kw-sm border-0 bg-fn-danger-soft text-fn-danger-ink px-2 py-0.5 text-[11px] font-semibold shadow-[var(--kw-btn-shadow)] cursor-pointer"
                >
                  {lang === 'hu' ? 'Kiemelés ki' : 'Clear'}
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {doc.pal.map((hex, idx) => {
                const st = yarnStats[idx];
                const highlighted = highlightYarn === idx;
                return (
                  <button
                    key={`mdl-y-${idx}`}
                    type="button"
                    aria-pressed={highlighted}
                    onClick={() => setHighlightYarn((prev) => (prev === idx ? null : idx))}
                    className={cn(
                      'inline-flex items-center gap-1.5 min-h-[34px] rounded-kw-sm border-0 px-2.5 py-1 text-xs cursor-pointer shadow-[var(--kw-btn-shadow)] active:translate-y-[1px] active:shadow-none tabular-nums',
                      highlighted
                        ? 'bg-fn-knit text-fn-knit-fg font-semibold shadow-[var(--kw-btn-shadow-primary)]'
                        : 'bg-surface-subtle/85 text-ink hover:bg-surface-hover'
                    )}
                  >
                    <span
                      className="w-4 h-4 rounded-full flex items-center justify-center font-mono text-[10px] font-bold shrink-0"
                      style={{ backgroundColor: hex, color: contrastInk(hex) }}
                    >
                      {YARN_LETTERS[idx]}
                    </span>
                    <span className="font-mono text-[11px]">
                      {st.pct}% · ~{st.meters}m · ~{st.grams}g
                    </span>
                    <Eye className={cn('w-3 h-3 shrink-0', highlighted ? 'opacity-100' : 'opacity-40')} />
                  </button>
                );
              })}
            </div>

            {usedLegendStitches.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {usedLegendStitches.map((st) => {
                  const highlighted = highlightSym === st.idx;
                  const shortName = (lang === 'hu' ? st.titleHu : st.titleEn).split('(')[0].trim();
                  return (
                    <button
                      key={`mdl-s-${st.idx}`}
                      type="button"
                      aria-pressed={highlighted}
                      onClick={() => setHighlightSym((prev) => (prev === st.idx ? null : st.idx))}
                      className={cn(
                        'inline-flex items-center gap-1.5 min-h-[32px] rounded-kw-sm border-0 px-2 py-1 text-xs cursor-pointer shadow-[var(--kw-btn-shadow)] active:translate-y-[1px] active:shadow-none',
                        highlighted
                          ? 'bg-fn-knit text-fn-knit-fg font-semibold shadow-[var(--kw-btn-shadow-primary)]'
                          : 'bg-surface-subtle/75 text-ink-secondary hover:bg-surface-hover hover:text-ink'
                      )}
                    >
                      <span className="font-semibold text-sm leading-none">{st.glyph}</span>
                      <span className="font-mono font-semibold">{st.code}</span>
                      <span className="text-[11px] opacity-80 truncate max-w-[120px]">{shortName}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 2. Unified Row-by-Row Instructions + Stitch & Float Status */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-ink-secondary">
                {lang === 'hu' ? 'Sorok (kattints az ugráshoz)' : 'Rows (click to jump)'}
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  variant="secondary"
                  size="sm"
                  fn="file"
                  onClick={() => {
                    navigator.clipboard?.writeText(fullLiveText).catch(() => {});
                    setStatusMsg(lang === 'hu' ? 'Szöveges leírás másolva.' : 'Pattern instructions copied.');
                  }}
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{lang === 'hu' ? 'Másolás' : 'Copy'}</span>
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  fn="file"
                  onClick={() =>
                    triggerBlobDownload(new Blob([fullLiveText], { type: 'text/plain' }), `${safeFilename(doc.nm)}.txt`)
                  }
                >
                  TXT
                </Button>
                <label className="inline-flex items-center gap-1.5 text-[11px] text-ink-secondary font-semibold">
                  <span>{lang === 'hu' ? 'Max szál' : 'Max float'}</span>
                  <Input
                    compact
                    type="number"
                    min={3}
                    max={20}
                    value={floatLimit}
                    onChange={(e) => setFloatLimit(Math.max(3, Math.min(20, Number(e.target.value) || 5)))}
                    className="w-14 min-h-[30px] py-0.5 px-1.5 text-right text-xs tabular-nums"
                  />
                </label>
              </div>
            </div>

            <div className="space-y-1.5">
              {livePatternRows.map((item) => {
                const rowCheck = analysis.rows.find((r) => r.rowNum === item.rowNum);
                const isActive = item.rowNum === activeCursorRow;
                const isMismatch = rowCheck?.status === 'mismatch';
                const isLongFloat = !isMismatch && (rowCheck?.maxFloat ?? 0) > floatLimit;
                return (
                  <button
                    key={`mdl-lr-${item.rowNum}`}
                    type="button"
                    onClick={() => {
                      setCursor((prev) => ({ ...prev, r: Math.max(0, Math.min(doc.rows - 1, doc.rows - item.rowNum)) }));
                      setInspectorModalOpen(false);
                      window.requestAnimationFrame(() => scrollToChartRow(item.rowNum));
                    }}
                    className={cn(
                      'w-full text-left rounded-kw-sm border-0 px-3 py-2 cursor-pointer transition-colors shadow-[var(--kw-btn-shadow)] active:translate-y-[1px] active:shadow-none',
                      isMismatch
                        ? 'bg-danger-surface text-danger-fg'
                        : isLongFloat
                        ? 'bg-warning-surface text-warning-fg'
                        : isActive
                        ? 'bg-fn-knit-soft text-fn-knit-ink'
                        : 'bg-surface-subtle/70 text-ink hover:bg-surface-hover'
                    )}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs font-semibold tabular-nums">
                      <span className="font-mono">
                        {isActive ? '▸ ' : ''}
                        {lang === 'hu' ? `${item.rowNum}. sor` : `R${item.rowNum}`}
                        {item.tag ? ` · ${item.tag}` : ''}
                      </span>
                      <span className="font-mono text-[11px] opacity-85">
                        {rowCheck ? `${rowCheck.uses}→${rowCheck.made}` : `${doc.cols}→${doc.cols}`}
                        {rowCheck && rowCheck.maxFloat > 0 ? ` · ${lang === 'hu' ? 'szál' : 'flt'} ${rowCheck.maxFloat}` : ''}
                      </span>
                    </div>
                    <div className="mt-0.5 font-mono text-xs break-words leading-snug opacity-95">
                      {item.text}
                    </div>
                    {isMismatch && rowCheck?.message && (
                      <div className="mt-1 text-[11px] font-semibold">
                        {rowCheck.message}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer Trigger: Text <-> Grid */}
        <div className="shrink-0 px-5 pt-2 pb-4">
          <ListRowButton
            density="md"
            fn="file"
            onClick={() => {
              setInspectorModalOpen(false);
              if (!instructionsText.trim()) generateRowInstructions();
              setGridEditorModalOpen(true);
            }}
            className="justify-between font-semibold"
          >
            <span className="flex items-center gap-2 min-w-0">
              <FileCode2 className="w-4 h-4 shrink-0" />
              <span className="truncate">{lang === 'hu' ? 'Szöveg ↔ Rács' : 'Text ↔ Grid'}</span>
            </span>
            <ArrowUpRight className="w-4 h-4 shrink-0" />
          </ListRowButton>
        </div>
      </Modal>

      {/* Dedicated Modal: Text <-> Grid Editor */}
      <Modal
        open={gridEditorModalOpen}
        onClose={() => setGridEditorModalOpen(false)}
        maxWidthClass="max-w-2xl max-h-[88vh]"
      >
        <div className="flex items-center justify-between gap-4 px-5 py-3.5">
          <SectionTitle className="pb-0 text-base">
            {lang === 'hu' ? 'Szöveg ↔ Rács' : 'Text ↔ Grid'}
          </SectionTitle>
          <Button
            variant="icon"
            size="icon"
            onClick={() => setGridEditorModalOpen(false)}
            aria-label={lang === 'hu' ? 'Bezárás' : 'Close'}
          >
            <X className="w-4 h-4" />
          </Button>
        </div>

        <div className="overflow-y-auto p-5 space-y-4 text-sm">
          <div className="space-y-3">
            <p className="text-xs text-ink-secondary leading-relaxed">
              {lang === 'hu'
                ? 'Írd be vagy módosítsd a sorleírásokat (pl. Row 1: k5, p2, k2tog), majd alkalmazd a rácsra. Alapkódok: k = sima, p = fordított, yo = ráhajtás, k2tog = 2 összekötve.'
                : 'Write or edit row instructions (e.g. Row 1: k5, p2, k2tog), then apply to the grid. Common codes: k = knit, p = purl, yo = yarn over, k2tog = knit 2 together.'}
            </p>
            <Textarea
              rows={10}
              value={instructionsText}
              onChange={(e) => setInstructionsText(e.target.value)}
              placeholder="Row 1: k5, p2, k2tog..."
              className="p-3 font-mono text-xs leading-relaxed"
            />
            {parseErrors.length > 0 && (
              <ul className="rounded-kw-sm bg-danger-surface px-3 py-2 text-xs font-medium text-danger-fg space-y-0.5">
                {parseErrors.map((err, idx) => (
                  <li key={idx}>• {err}</li>
                ))}
              </ul>
            )}
            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button variant="secondary" fn="file" onClick={generateRowInstructions}>
                {lang === 'hu' ? 'Frissítés rácsról' : 'Load from grid'}
              </Button>
              <Button variant="primary" fn="draw" onClick={applyInstructionsToGrid}>
                {t.export.fromTxt}
              </Button>
            </div>
          </div>

          <div className="pt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-ink-muted">
              {lang === 'hu'
                ? 'Sor- és oszlopszám módosítása, tükrözés vagy eltolás:'
                : 'Need to resize rows/columns, flip, or shift?'}
            </span>
            <Button
              variant="ghost"
              size="sm"
              fn="canvas"
              onClick={() => {
                setGridEditorModalOpen(false);
                setPatternSizeOpen(true);
                setActiveDrawer('pattern');
              }}
            >
              <span>{lang === 'hu' ? 'Rácsméret és átalakítás →' : 'Grid Size & Transform →'}</span>
            </Button>
          </div>
        </div>
      </Modal>

      <ImageImportModal
        imageElement={pendingImageEl}
        onClose={() => setPendingImageEl(null)}
        cols={doc.cols}
        rows={doc.rows}
        gauge={doc.gauge}
        currentPalette={doc.pal}
        onApply={(newGrid, newPal, replacedPal) => {
          pushUndo(doc);
          onChangeDoc({
            ...doc,
            pal: replacedPal ? newPal : doc.pal,
            grid: newGrid,
            sy: Array.from({ length: doc.rows }, () => Array(doc.cols).fill(0)),
            updatedAt: Date.now(),
          });
        }}
        lang={lang}
      />
    </div>
  );
};

/* --------------------------------------------------------------------------
   Pattern Library Modal
   -------------------------------------------------------------------------- */

export const PatternLibraryModal: React.FC<{
  open: boolean;
  onClose: () => void;
  patterns: KnitDocument[];
  activeId: string;
  onSelectPattern: (id: string) => void;
  onNewPattern: () => void;
  onDuplicatePattern: (id: string) => void;
  onDeletePattern: (id: string) => void;
  onImportPattern: (doc: KnitDocument) => void;
  lang: Lang;
}> = ({
  open,
  onClose,
  patterns,
  activeId,
  onSelectPattern,
  onNewPattern,
  onDuplicatePattern,
  onDeletePattern,
  onImportPattern,
  lang,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [importError, setImportError] = useState<string | null>(null);

  if (!open) return null;

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 5_000_000) {
      setImportError(lang === 'hu' ? 'A fájl túl nagy (maximum 5 MB).' : 'File too large (5 MB max).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const raw = JSON.parse(String(reader.result));
        if (!(raw && typeof raw.app === 'string' && (raw.v === 1 || raw.v === 2))) {
          throw new Error('Invalid header');
        }
        const doc = validDoc(raw);
        if (!doc) throw new Error('Invalid schema');
        doc.id = crypto.randomUUID ? crypto.randomUUID() : `pat-${Date.now()}`;
        setImportError(null);
        onImportPattern(doc);
        onClose();
      } catch {
        setImportError(lang === 'hu' ? 'Érvénytelen vagy nem támogatott .knit fájl.' : 'Invalid or unsupported .knit file.');
      }
    };
    reader.readAsText(file);
  };

  const handleExportOne = (doc: KnitDocument) => {
    const payload = {
      app: 'knitworkshop',
      v: 2,
      id: doc.id,
      nm: doc.nm,
      cols: doc.cols,
      rows: doc.rows,
      pal: doc.pal,
      grid: doc.grid,
      sy: doc.sy,
      mode: doc.mode,
      gauge: doc.gauge,
      trk: doc.trk,
      cus: doc.cus,
    };
    triggerBlobDownload(new Blob([JSON.stringify(payload)], { type: 'application/json' }), `${safeFilename(doc.nm)}.knit`);
  };

  return (
    <Modal open={open} onClose={onClose} maxWidthClass="max-w-2xl max-h-[85vh]">
      <div className="flex items-center justify-between gap-4 px-6 py-4">
        <div>
          <SectionTitle>{lang === 'hu' ? 'Mintakönyvtár' : 'Pattern Library'}</SectionTitle>
          <p className="text-xs text-ink-muted mt-0.5">
            {lang === 'hu'
              ? `${patterns.length} mentett minta helyben a böngészőben`
              : `${patterns.length} saved patterns stored locally in this browser`}
          </p>
        </div>
        <Button variant="icon" size="icon" onClick={onClose} aria-label={lang === 'hu' ? 'Bezárás' : 'Close'} className="text-ink-muted">
          <X className="w-5 h-5" />
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2 bg-surface-subtle px-6 py-3">
        <Button
          variant="primary"
          fn="file"
          onClick={() => {
            onNewPattern();
            onClose();
          }}
        >
          <FilePlus2 className="w-4 h-4" />
          {lang === 'hu' ? 'Új üres minta' : 'New blank pattern'}
        </Button>
        <Button variant="secondary" fn="file" onClick={() => fileRef.current?.click()}>
          <Upload className="w-4 h-4" />
          {lang === 'hu' ? '.knit importálása' : 'Import .knit'}
        </Button>
        <input ref={fileRef} type="file" accept=".knit,application/json" hidden onChange={handleFile} />
        {importError && (
          <span className="rounded-kw-sm bg-danger-surface px-2.5 py-1 text-xs font-medium text-danger-fg">
            {importError}
          </span>
        )}
      </div>

      <div className="overflow-y-auto space-y-1 px-6 py-3">
        {patterns.map((p) => {
          const isActive = p.id === activeId;
          return (
            <div
              key={p.id}
              className={cn(
                'flex flex-wrap items-center justify-between gap-3 rounded-kw-md px-3 -mx-3 py-3 transition-colors',
                isActive ? 'bg-fn-file-soft/45' : 'hover:bg-surface-hover/50'
              )}
            >
              <button
                type="button"
                onClick={() => {
                  onSelectPattern(p.id);
                  onClose();
                }}
                className="flex-1 min-w-[200px] text-left group cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <span className="font-medium text-sm text-ink group-hover:text-fn-file-ink transition-colors">{p.nm}</span>
                  {isActive && (
                    <span className="text-xs font-semibold text-fn-file-ink">
                      · {lang === 'hu' ? 'Aktív' : 'Active'}
                    </span>
                  )}
                </div>
                <div className="text-xs text-ink-muted mt-0.5 tabular-nums">
                  {p.cols} × {p.rows} · {formatDimensionsCm(p.cols, p.rows, p.gauge)} · {p.pal.length}{' '}
                  {lang === 'hu' ? 'fonal' : 'yarns'} ·{' '}
                  {p.mode === 'round' ? (lang === 'hu' ? 'körben' : 'round') : lang === 'hu' ? 'síkban' : 'flat'}
                </div>
              </button>

              <div className="flex items-center gap-1.5 shrink-0">
                <Button
                  variant="icon"
                  size="icon"
                  fn="file"
                  onClick={() => handleExportOne(p)}
                  title={lang === 'hu' ? '.knit mentése' : 'Download .knit'}
                  aria-label={lang === 'hu' ? '.knit mentése' : 'Download .knit'}
                >
                  <Upload className="w-4 h-4 rotate-180" />
                </Button>
                <Button
                  variant="icon"
                  size="icon"
                  fn="file"
                  onClick={() => onDuplicatePattern(p.id)}
                  title={lang === 'hu' ? 'Másolat készítése' : 'Duplicate'}
                  aria-label={lang === 'hu' ? 'Másolat készítése' : 'Duplicate'}
                >
                  <Copy className="w-4 h-4" />
                </Button>
                <Button
                  variant="danger"
                  size="icon"
                  disabled={patterns.length <= 1}
                  onClick={() => onDeletePattern(p.id)}
                  title={lang === 'hu' ? 'Törlés' : 'Delete'}
                  aria-label={lang === 'hu' ? 'Törlés' : 'Delete'}
                >
                  <Trash2 className="w-4 h-4 text-white" />
                </Button>
              </div>
            </div>
          );
        })}
      </div>
    </Modal>
  );
};

/* --------------------------------------------------------------------------
   Image Import Modal
   -------------------------------------------------------------------------- */

const ImageImportModal: React.FC<{
  imageElement: HTMLImageElement | null;
  onClose: () => void;
  cols: number;
  rows: number;
  gauge: Gauge;
  currentPalette: string[];
  onApply: (grid: number[][], palette: string[], replacedPalette: boolean) => void;
  lang: Lang;
}> = ({ imageElement, onClose, cols, rows, gauge, currentPalette, onApply, lang }) => {
  const t = tFor(lang);
  const [useImagePal, setUseImagePal] = useState(true);
  const [palCount, setPalCount] = useState(4);
  const [dither, setDither] = useState(true);
  const [alphaNoStitch, setAlphaNoStitch] = useState(true);
  const [brightness, setBrightness] = useState(0);
  const [contrast, setContrast] = useState(0);
  const [result, setResult] = useState<{ grid: number[][]; palette: string[] } | null>(null);
  const previewRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!imageElement) return;
    const res = convertImageToGrid(imageElement, {
      cols,
      rows,
      gauge,
      useImagePalette: useImagePal,
      paletteCount: palCount,
      currentPalette,
      dither,
      alphaToNoStitch: alphaNoStitch,
      brightness,
      contrast,
    });
    setResult(res);
  }, [imageElement, cols, rows, gauge, useImagePal, palCount, currentPalette, dither, alphaNoStitch, brightness, contrast]);

  useEffect(() => {
    if (!result || !previewRef.current) return;
    const printTheme = resolveChartTheme('print');
    const canvas = previewRef.current;
    const w = Math.max(2, Math.min(12, Math.floor(320 / cols)));
    const h = (w * gauge.s) / gauge.r;
    canvas.width = Math.ceil(cols * w);
    canvas.height = Math.ceil(rows * h);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = printTheme.paperBg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const emptySy = Array.from({ length: rows }, () => Array(cols).fill(0));
    drawCells(ctx, result.grid, emptySy, result.palette, cols, rows, w, h, 'g', BUILTIN_STITCHES, printTheme);
  }, [result, cols, rows, gauge]);

  if (!imageElement) return null;

  return (
    <Modal open={!!imageElement} onClose={onClose} maxWidthClass="max-w-2xl max-h-[90vh]">
      <div className="flex items-center justify-between px-6 py-4">
        <SectionTitle>{t.export.imgImport}</SectionTitle>
        <Button variant="icon" size="icon" onClick={onClose} aria-label={lang === 'hu' ? 'Bezárás' : 'Close'} className="text-ink-muted">
          <X className="w-5 h-5" />
        </Button>
      </div>

      <div className="overflow-y-auto p-6 grid gap-6 md:grid-cols-[1fr_280px]">
        <div className="flex flex-col items-center justify-center rounded-kw-md border-0 bg-surface-recessed p-4 min-h-[240px]">
          <canvas ref={previewRef} className="max-w-full max-h-[340px] rounded-kw-sm bg-paper shadow-kw-sm" />
          <p className="mt-2 font-mono text-xs text-ink-muted tabular-nums">
            {cols} × {rows} {lang === 'hu' ? 'szem' : 'stitches'}
          </p>
        </div>

        <div className="space-y-4 text-sm">
          <div>
            <FieldLabel>{lang === 'hu' ? 'Színkezelés' : 'Color source'}</FieldLabel>
            <Select value={useImagePal ? 'img' : 'pal'} onChange={(e) => setUseImagePal(e.target.value === 'img')}>
              <option value="img">{lang === 'hu' ? 'Kép színeiből (új fonalak)' : 'From image (new yarns)'}</option>
              <option value="pal">{lang === 'hu' ? 'Jelenlegi fonalakra' : 'Map to current yarns'}</option>
            </Select>
          </div>

          {useImagePal && (
            <div>
              <FieldLabel>
                {lang === 'hu' ? `Fonalak száma: ${palCount}` : `Number of yarns: ${palCount}`}
              </FieldLabel>
              <input
                type="range"
                min={2}
                max={12}
                value={palCount}
                onChange={(e) => setPalCount(Number(e.target.value))}
                className="w-full accent-neutral-800 dark:accent-neutral-300"
              />
            </div>
          )}

          <div>
            <FieldLabel>
              {t.export.brightness}: {brightness > 0 ? `+${brightness}` : brightness}
            </FieldLabel>
            <input
              type="range"
              min={-40}
              max={40}
              value={brightness}
              onChange={(e) => setBrightness(Number(e.target.value))}
              className="w-full accent-neutral-800 dark:accent-neutral-300"
            />
          </div>

          <div>
            <FieldLabel>
              {t.export.contrast}: {contrast > 0 ? `+${contrast}` : contrast}
            </FieldLabel>
            <input
              type="range"
              min={-40}
              max={40}
              value={contrast}
              onChange={(e) => setContrast(Number(e.target.value))}
              className="w-full accent-neutral-800 dark:accent-neutral-300"
            />
          </div>

          <label className="flex items-center gap-3 cursor-pointer">
            <input type="checkbox" checked={dither} onChange={(e) => setDither(e.target.checked)} className="w-5 h-5 accent-neutral-800 dark:accent-neutral-300" />
            <span className="text-sm font-medium text-ink">{t.export.dither}</span>
          </label>

          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={alphaNoStitch}
              onChange={(e) => setAlphaNoStitch(e.target.checked)}
              className="w-5 h-5 accent-neutral-800 dark:accent-neutral-300"
            />
            <span className="text-sm font-medium text-ink">{t.export.alphaNoStitch}</span>
          </label>
        </div>
      </div>

      <div className="flex items-center justify-end gap-3 px-6 py-4">
        <Button variant="secondary" onClick={onClose}>
          {lang === 'hu' ? 'Mégse' : 'Cancel'}
        </Button>
        <Button
          variant="primary"
          fn="file"
          onClick={() => {
            if (!result) return;
            onApply(result.grid, result.palette, useImagePal);
            onClose();
          }}
        >
          {t.export.applyImg}
        </Button>
      </div>
    </Modal>
  );
};
