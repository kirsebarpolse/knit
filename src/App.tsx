import { useEffect, useMemo, useState } from 'react';
import { FlipHorizontal2, PaintBucket, PenTool, SlidersHorizontal } from 'lucide-react';
import type { KnitDocument, Lang, MotifStamp, ProjectItem, TabId } from './core';
import {
  loadLang,
  loadPatternLibrary,
  loadProjects,
  loadStamps,
  loadTheme,
  makeBlankPattern,
  saveLang,
  savePatternLibrary,
  saveProjects,
  saveStamps,
  saveTheme,
} from './core';
import { AppOuterRail, LinearTopHeader, MobileBottomDock, OfflineIndicator, cn } from './ui';
import { DesignerWorkspace, PatternLibraryModal } from './DesignerWorkspace';
import { CalculatorsView, ProjectsView, ReferenceView, TemplatesView } from './ToolsViews';

export type DesignerSection = 'tools' | 'brush' | 'fills' | 'canvas';

export default function App() {
  const initialLib = useMemo(() => loadPatternLibrary(), []);
  const [patterns, setPatterns] = useState<KnitDocument[]>(initialLib.patterns);
  const [activeId, setActiveId] = useState<string>(initialLib.activeId);
  const [stamps, setStamps] = useState<MotifStamp[]>(() => loadStamps());
  const [projects, setProjects] = useState<ProjectItem[]>(() => loadProjects());
  const [activeTab, setActiveTab] = useState<TabId>('draw');
  const [lang, setLang] = useState<Lang>(() => loadLang());
  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadTheme());
  const [libraryOpen, setLibraryOpen] = useState(false);

  // Shared Designer rail & mode state so the single Discord outer rail stays unified across the app
  const [designerSection, setDesignerSection] = useState<DesignerSection>('tools');
  const [leftCompact, setLeftCompact] = useState<boolean>(() => {
    try {
      const raw = JSON.parse(localStorage.getItem('kw-workspace-prefs-v2') || '{}');
      return raw.leftCompact === undefined ? false : Boolean(raw.leftCompact);
    } catch {
      return false;
    }
  });
  const [zenMode, setZenMode] = useState<boolean>(() => {
    try {
      const raw = JSON.parse(localStorage.getItem('kw-workspace-prefs-v2') || '{}');
      return Boolean(raw.zenMode);
    } catch {
      return false;
    }
  });
  const [knitMode, setKnitMode] = useState(false);

  const activeDoc = useMemo(
    () => patterns.find((p) => p.id === activeId) ?? patterns[0],
    [patterns, activeId]
  );

  // Sync theme on <html> and theme-color meta
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    saveTheme(theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      const canvasColor = getComputedStyle(root).getPropertyValue('--kw-canvas').trim();
      if (canvasColor) meta.setAttribute('content', canvasColor);
    }
  }, [theme]);

  useEffect(() => {
    saveLang(lang);
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    savePatternLibrary(patterns, activeId);
  }, [patterns, activeId]);

  useEffect(() => {
    saveStamps(stamps);
  }, [stamps]);

  useEffect(() => {
    saveProjects(projects);
  }, [projects]);

  const handleUpdateActiveDoc = (next: KnitDocument) => {
    setPatterns((prev) => prev.map((p) => (p.id === next.id ? next : p)));
  };

  const handleCreateBlank = () => {
    const fresh = makeBlankPattern(
      24,
      24,
      lang === 'hu' ? `Új minta ${patterns.length + 1}` : `Untitled ${patterns.length + 1}`,
      activeDoc.gauge
    );
    setPatterns((prev) => [fresh, ...prev]);
    setActiveId(fresh.id);
    setActiveTab('draw');
  };

  const handleDuplicate = (id: string) => {
    const src = patterns.find((p) => p.id === id);
    if (!src) return;
    const copy: KnitDocument = {
      ...src,
      id: crypto.randomUUID ? crypto.randomUUID() : `pat-${Date.now()}`,
      nm: `${src.nm} (${lang === 'hu' ? 'másolat' : 'copy'})`,
      grid: src.grid.map((r) => r.slice()),
      sy: src.sy.map((r) => r.slice()),
      pal: src.pal.slice(),
      cus: src.cus.map((c) => ({ ...c })),
      gauge: { ...src.gauge },
      updatedAt: Date.now(),
    };
    setPatterns((prev) => [copy, ...prev]);
    setActiveId(copy.id);
  };

  const handleDelete = (id: string) => {
    if (patterns.length <= 1) return;
    const next = patterns.filter((p) => p.id !== id);
    setPatterns(next);
    if (activeId === id) {
      setActiveId(next[0].id);
    }
  };

  const handleImportOrCreate = (doc: KnitDocument) => {
    setPatterns((prev) => [doc, ...prev]);
    setActiveId(doc.id);
    setActiveTab('draw');
  };

  const designerCategories: Array<{
    id: DesignerSection;
    icon: typeof PenTool;
    label: string;
  }> = [
    { id: 'tools', icon: PenTool, label: lang === 'hu' ? 'Rajzeszközök' : 'Drawing tools' },
    { id: 'brush', icon: FlipHorizontal2, label: lang === 'hu' ? 'Ecset és tükör' : 'Brush & mirror' },
    { id: 'fills', icon: PaintBucket, label: lang === 'hu' ? 'Kitöltések és motívumok' : 'Fills & motifs' },
    { id: 'canvas', icon: SlidersHorizontal, label: lang === 'hu' ? 'Vászon és export' : 'Canvas & export' },
  ];

  const handleSelectDesignerCategory = (id: DesignerSection) => {
    if (designerSection === id && !leftCompact) {
      setLeftCompact(true);
    } else {
      setDesignerSection(id);
      setLeftCompact(false);
    }
  };

  return (
    <div className="h-dvh w-full bg-canvas flex flex-row gap-1.5 sm:gap-2 p-1.5 sm:p-2 overflow-hidden text-ink">
      {/* Unified Leftmost Discord Outer Rail (Desktop & Tablet md+) */}
      {!(activeTab === 'draw' && zenMode) && (
        <AppOuterRail
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          onOpenLibrary={() => setLibraryOpen(true)}
          lang={lang}
          onToggleLang={() => setLang((l) => (l === 'en' ? 'hu' : 'en'))}
          theme={theme}
          onToggleTheme={() => setTheme((th) => (th === 'dark' ? 'light' : 'dark'))}
          middleSlot={
            activeTab === 'draw' && !knitMode ? (
              <>
                {designerCategories.map(({ id, icon: Icon, label }) => {
                  const active = !leftCompact && designerSection === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => handleSelectDesignerCategory(id)}
                      aria-pressed={active}
                      title={label}
                      aria-label={label}
                      className={cn(
                        'relative w-10 h-10 rounded-kw-md border-0 flex items-center justify-center cursor-pointer transition-colors',
                        active
                          ? 'bg-surface-hover text-fn-draw-ink shadow-[var(--kw-btn-shadow)]'
                          : 'bg-transparent text-ink-muted hover:text-ink hover:bg-surface'
                      )}
                    >
                      {active && (
                        <span
                          aria-hidden="true"
                          className="absolute -left-1.5 top-2.5 bottom-2.5 w-[3px] rounded-r-full bg-fn-draw"
                        />
                      )}
                      <Icon className="w-[18px] h-[18px]" />
                    </button>
                  );
                })}
              </>
            ) : undefined
          }
        />
      )}

      {/* Main Content Stack (Single Top Header Island + Island Workspace) */}
      <div className="flex-1 min-w-0 min-h-0 flex flex-col gap-1.5 sm:gap-2">
        {activeTab !== 'draw' && (
          <LinearTopHeader
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            onOpenLibrary={() => setLibraryOpen(true)}
            lang={lang}
            onToggleLang={() => setLang((l) => (l === 'en' ? 'hu' : 'en'))}
            theme={theme}
            onToggleTheme={() => setTheme((th) => (th === 'dark' ? 'light' : 'dark'))}
          />
        )}

        <main
          className={cn(
            'flex-1 min-w-0 min-h-0',
            activeTab === 'draw' ? 'flex flex-col' : 'overflow-y-auto pb-20 md:pb-2'
          )}
        >
          {activeTab === 'draw' && (
            <DesignerWorkspace
              doc={activeDoc}
              onChangeDoc={handleUpdateActiveDoc}
              onNewBlank={handleCreateBlank}
              onOpenLibrary={() => setLibraryOpen(true)}
              stamps={stamps}
              onChangeStamps={setStamps}
              lang={lang}
              onToggleLang={() => setLang((l) => (l === 'en' ? 'hu' : 'en'))}
              theme={theme}
              onToggleTheme={() => setTheme((th) => (th === 'dark' ? 'light' : 'dark'))}
              designerSection={designerSection}
              onChangeDesignerSection={setDesignerSection}
              leftCompact={leftCompact}
              setLeftCompact={setLeftCompact}
              zenMode={zenMode}
              setZenMode={setZenMode}
              knitMode={knitMode}
              setKnitMode={setKnitMode}
            />
          )}

          {activeTab === 'calc' && <CalculatorsView gauge={activeDoc.gauge} lang={lang} />}

          {activeTab === 'tpl' && (
            <TemplatesView
              gauge={activeDoc.gauge}
              designerCols={activeDoc.cols}
              lang={lang}
              onCreateDesignerChart={handleImportOrCreate}
            />
          )}

          {activeTab === 'proj' && <ProjectsView projects={projects} onChange={setProjects} lang={lang} />}

          {activeTab === 'ref' && <ReferenceView customStitches={activeDoc.cus} lang={lang} />}
        </main>
      </div>

      {/* Mobile Floating Bottom Navigation Island */}
      <MobileBottomDock
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        lang={lang}
        hidden={activeTab === 'draw' && (knitMode || zenMode)}
      />

      <PatternLibraryModal
        open={libraryOpen}
        onClose={() => setLibraryOpen(false)}
        patterns={patterns}
        activeId={activeId}
        onSelectPattern={(id) => {
          setActiveId(id);
          setActiveTab('draw');
        }}
        onNewPattern={handleCreateBlank}
        onDuplicatePattern={handleDuplicate}
        onDeletePattern={handleDelete}
        onImportPattern={handleImportOrCreate}
        lang={lang}
      />

      <OfflineIndicator lang={lang} />
    </div>
  );
}
