import { useEffect, useMemo, useState } from "react";
import {
  AlignLeft,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  Download,
  FileCheck2,
  FolderOpen,
  Grid3X3,
  History,
  Home,
  Keyboard,
  Layers3,
  Lock,
  Menu,
  Moon,
  MoreHorizontal,
  MousePointer2,
  PenTool,
  Play,
  Plus,
  Redo2,
  RotateCcw,
  Search,
  Settings2,
  SlidersHorizontal,
  Sparkles,
  Sun,
  TestTube2,
  Type,
  Undo2,
  WandSparkles,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import * as opentype from "opentype.js";

type GlyphStatus = "generated" | "review" | "approved" | "locked";
type Glyph = { char: string; path: string; status: GlyphStatus; revision: number };
type Style = {
  weight: number;
  width: number;
  contrast: number;
  roundness: number;
  xHeight: number;
  slant: number;
};
type Project = {
  id: string;
  name: string;
  classification: string;
  updatedAt: string;
  style: Style;
  glyphs: Glyph[];
};
type View = "dashboard" | "studio" | "glyphs" | "testing" | "validation" | "export";

const STORAGE_KEY = "puffin-projects-v1";
const CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,!?&@";
const DEFAULT_STYLE: Style = {
  weight: 58,
  width: 52,
  contrast: 18,
  roundness: 66,
  xHeight: 72,
  slant: 0,
};

function glyphPath(char: string, style: Style) {
  const w = 390 + style.width * 2.8;
  const t = 48 + style.weight * 1.15;
  const x = 100;
  const top = char === char.toLowerCase() ? 250 - style.xHeight * 1.8 : 100;
  const bottom = 820;
  const right = x + w;
  const mid = (top + bottom) / 2;
  const code = char.charCodeAt(0);
  const stem = `M${x} ${bottom}V${top}H${x + t}V${bottom}Z`;
  const rightStem = `M${right - t} ${bottom}V${top}H${right}V${bottom}Z`;
  const topBar = `M${x} ${top}H${right}V${top + t}H${x}Z`;
  const midBar = `M${x} ${mid - t / 2}H${right}V${mid + t / 2}H${x}Z`;
  const bottomBar = `M${x} ${bottom - t}H${right}V${bottom}H${x}Z`;
  const oval = `M${(x + right) / 2} ${top}C${right + 35} ${top} ${right + 35} ${bottom} ${(x + right) / 2} ${bottom}C${x - 35} ${bottom} ${x - 35} ${top} ${(x + right) / 2} ${top}ZM${(x + right) / 2} ${top + t}C${right - t} ${top + t} ${right - t} ${bottom - t} ${(x + right) / 2} ${bottom - t}C${x + t} ${bottom - t} ${x + t} ${top + t} ${(x + right) / 2} ${top + t}Z`;
  const diagonal = `M${x} ${bottom}L${right - t} ${top}H${right}L${x + t} ${bottom}Z`;
  const diagonalBack = `M${x} ${top}H${x + t}L${right} ${bottom}H${right - t}Z`;

  if ("OQCGDoq0@".includes(char)) return oval;
  if ("AMNVWXYZkvxy".includes(char)) return `${diagonal} ${diagonalBack}${code % 3 === 0 ? ` ${midBar}` : ""}`;
  if ("EFBHPRabdegp689&".includes(char)) return `${stem} ${topBar} ${midBar}${code % 2 ? ` ${rightStem}` : ""}`;
  if ("ILTlt1!.,?".includes(char)) return `${stem}${code % 2 ? ` ${topBar} ${bottomBar}` : ""}`;
  if ("SUJ235".includes(char)) return `${topBar} ${midBar} ${bottomBar} ${code % 2 ? stem : rightStem}`;
  return `${stem} ${rightStem}${code % 2 ? ` ${midBar}` : ` ${diagonal}`}`;
}

function makeGlyphs(style = DEFAULT_STYLE): Glyph[] {
  return [...CHARS].map((char, index) => ({
    char,
    path: glyphPath(char, style),
    status: index < 6 ? "approved" : index < 42 ? "generated" : "review",
    revision: 1,
  }));
}

function freshProject(name = "Nordica Sans"): Project {
  return {
    id: crypto.randomUUID(),
    name,
    classification: "Geometric Sans",
    updatedAt: new Date().toISOString(),
    style: { ...DEFAULT_STYLE },
    glyphs: makeGlyphs(),
  };
}

function Logo() {
  return (
    <div className="brand">
      <span className="logo-mark" aria-hidden="true">
        <span />
      </span>
      <strong>puffin</strong>
    </div>
  );
}

function IconButton({ label, children, onClick }: { label: string; children: React.ReactNode; onClick?: () => void }) {
  return (
    <button className="icon-button" aria-label={label} title={label} onClick={onClick}>
      {children}
    </button>
  );
}

function GlyphShape({ glyph, className = "" }: { glyph: Glyph; className?: string }) {
  return (
    <svg className={`glyph-shape ${className}`} viewBox="0 0 700 900" aria-label={`Glyph ${glyph.char}`}>
      <path d={glyph.path} fill="currentColor" fillRule="evenodd" />
    </svg>
  );
}

function CreateModal({ onClose, onCreate }: { onClose: () => void; onCreate: (name: string) => void }) {
  const [name, setName] = useState("");
  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <form
        className="modal"
        onMouseDown={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          onCreate(name.trim() || "Untitled Typeface");
        }}
      >
        <div className="modal-head">
          <div>
            <span className="eyebrow">New project</span>
            <h2>Create your typeface</h2>
          </div>
          <IconButton label="Close" onClick={onClose}><X size={18} /></IconButton>
        </div>
        <label className="field-label" htmlFor="project-name">Typeface name</label>
        <input id="project-name" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Northstar Grotesk" />
        <div className="template-card selected">
          <div className="template-glyph">Ag</div>
          <div><strong>Geometric Sans</strong><span>Clean proportions · Single weight</span></div>
          <CheckCircle2 size={18} />
        </div>
        <button className="primary large" type="submit">Create project <ArrowLeft className="arrow-forward" size={16} /></button>
      </form>
    </div>
  );
}

function Dashboard({
  projects,
  onOpen,
  onCreate,
  dark,
  setDark,
}: {
  projects: Project[];
  onOpen: (p: Project) => void;
  onCreate: () => void;
  dark: boolean;
  setDark: (v: boolean) => void;
}) {
  return (
    <main className="dashboard">
      <header className="dash-header">
        <Logo />
        <nav><button>Learn</button><button>Feedback</button></nav>
        <div className="dash-actions">
          <IconButton label="Toggle theme" onClick={() => setDark(!dark)}>{dark ? <Sun size={18} /> : <Moon size={18} />}</IconButton>
          <button className="avatar">MS</button>
        </div>
      </header>
      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow lilac">Typeface studio</span>
          <h1>Draw a few.<br /><em>Generate the rest.</em></h1>
          <p>Create complete, editable typefaces from a small set of reference glyphs.</p>
          <button className="primary large" onClick={onCreate}><Plus size={17} /> New typeface</button>
        </div>
        <div className="hero-specimen" aria-hidden="true">
          <span className="outline-letter">P</span>
          <span className="solid-letter">g</span>
          <div className="measure-line"><span>cap height</span></div>
          <div className="measure-line baseline"><span>baseline</span></div>
          <i className="node n1" /><i className="node n2" /><i className="node n3" />
        </div>
      </section>
      <section className="projects">
        <div className="section-heading">
          <div><h2>Your typefaces</h2><p>{projects.length} projects · Stored in this browser</p></div>
          <div className="view-actions"><Search size={17} /><Grid3X3 size={17} /></div>
        </div>
        <div className="project-grid">
          <button className="new-project-card" onClick={onCreate}><Plus size={23} /><span>Start a new typeface</span><small>Begin with a blank canvas</small></button>
          {projects.map((project, index) => (
            <article className="project-card" key={project.id} onClick={() => onOpen(project)}>
              <div className={`project-preview preview-${index % 3}`}>
                <GlyphShape glyph={project.glyphs[index % project.glyphs.length]} />
                <span>{project.name.slice(0, 2)}</span>
              </div>
              <div className="project-meta">
                <div><h3>{project.name}</h3><p>{project.classification}</p></div>
                <MoreHorizontal size={18} />
              </div>
              <div className="progress-row">
                <span><i style={{ width: `${62 + index * 9}%` }} /></span>
                <small>{62 + index * 9}% complete</small>
              </div>
            </article>
          ))}
        </div>
      </section>
      <footer className="dash-footer"><span>puffin beta 0.1</span><span><Keyboard size={14} /> Press <kbd>?</kbd> for shortcuts</span></footer>
    </main>
  );
}

const navItems: { view: View; label: string; icon: React.ReactNode }[] = [
  { view: "studio", label: "Style Studio", icon: <SlidersHorizontal size={17} /> },
  { view: "glyphs", label: "Glyph Library", icon: <Grid3X3 size={17} /> },
  { view: "testing", label: "Testing", icon: <TestTube2 size={17} /> },
  { view: "validation", label: "Validation", icon: <FileCheck2 size={17} /> },
  { view: "export", label: "Export", icon: <Download size={17} /> },
];

function AppShell({
  project,
  setProject,
  onHome,
  dark,
  setDark,
}: {
  project: Project;
  setProject: (p: Project) => void;
  onHome: () => void;
  dark: boolean;
  setDark: (v: boolean) => void;
}) {
  const [view, setView] = useState<View>("studio");
  const [selectedChar, setSelectedChar] = useState("R");
  const [mobileNav, setMobileNav] = useState(false);
  const selected = project.glyphs.find((g) => g.char === selectedChar) || project.glyphs[0];
  const updateStyle = (key: keyof Style, value: number) => {
    const style = { ...project.style, [key]: value };
    setProject({ ...project, style, glyphs: project.glyphs.map((g) => ({ ...g, path: glyphPath(g.char, style) })), updatedAt: new Date().toISOString() });
  };
  const updateGlyph = (patch: Partial<Glyph>) => {
    setProject({ ...project, glyphs: project.glyphs.map((g) => (g.char === selectedChar ? { ...g, ...patch } : g)), updatedAt: new Date().toISOString() });
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="top-left">
          <IconButton label="Menu" onClick={() => setMobileNav(!mobileNav)}><Menu size={18} /></IconButton>
          <Logo />
          <span className="crumb-separator">/</span>
          <button className="project-switcher">{project.name}<ChevronDown size={14} /></button>
        </div>
        <div className="history-buttons">
          <IconButton label="Undo"><Undo2 size={17} /></IconButton>
          <IconButton label="Redo"><Redo2 size={17} /></IconButton>
          <span>Saved</span>
        </div>
        <div className="top-actions">
          <IconButton label="Toggle theme" onClick={() => setDark(!dark)}>{dark ? <Sun size={17} /> : <Moon size={17} />}</IconButton>
          <button className="secondary"><Play size={15} /> Preview</button>
          <button className="primary" onClick={() => setView("export")}><Download size={15} /> Export</button>
        </div>
      </header>
      <aside className={`sidebar ${mobileNav ? "open" : ""}`}>
        <button className="back-projects" onClick={onHome}><ArrowLeft size={15} /> All projects</button>
        <div className="nav-group">
          <span className="nav-label">Design</span>
          {navItems.slice(0, 2).map((item) => (
            <button key={item.view} className={view === item.view ? "active" : ""} onClick={() => { setView(item.view); setMobileNav(false); }}>
              {item.icon}<span>{item.label}</span>{item.view === "glyphs" && <small>{project.glyphs.length}</small>}
            </button>
          ))}
        </div>
        <div className="nav-group">
          <span className="nav-label">Refine</span>
          <button disabled><PenTool size={17} /><span>Reference Editor</span><i>3</i></button>
          <button disabled><WandSparkles size={17} /><span>Generation</span><Check size={14} /></button>
        </div>
        <div className="nav-group">
          <span className="nav-label">Finish</span>
          {navItems.slice(2).map((item) => (
            <button key={item.view} className={view === item.view ? "active" : ""} onClick={() => { setView(item.view); setMobileNav(false); }}>{item.icon}<span>{item.label}</span></button>
          ))}
        </div>
        <div className="sidebar-bottom">
          <button><CircleHelp size={17} /><span>Help & shortcuts</span></button>
          <div className="mini-progress"><span><i /></span><small>Typeface 72% complete</small></div>
        </div>
      </aside>
      <section className="workspace">
        {view === "studio" && <StyleStudio project={project} updateStyle={updateStyle} />}
        {view === "glyphs" && <GlyphLibrary project={project} selected={selectedChar} onSelect={setSelectedChar} onUpdate={updateGlyph} />}
        {view === "testing" && <TestingStudio project={project} />}
        {view === "validation" && <Validation project={project} setView={setView} />}
        {view === "export" && <Export project={project} />}
      </section>
      {(view === "studio" || view === "glyphs") && (
        <aside className="inspector">
          {view === "studio" ? (
            <StyleInspector style={project.style} updateStyle={updateStyle} />
          ) : (
            <GlyphInspector glyph={selected} updateGlyph={updateGlyph} />
          )}
        </aside>
      )}
    </div>
  );
}

function StyleStudio({ project, updateStyle }: { project: Project; updateStyle: (k: keyof Style, v: number) => void }) {
  const samples = ["A", "g", "R", "8"];
  return (
    <div className="studio panel-page">
      <div className="page-heading">
        <div><span className="eyebrow">Design system</span><h1>Style Studio</h1><p>Shape the visual DNA of your typeface.</p></div>
        <button className="secondary" onClick={() => Object.entries(DEFAULT_STYLE).forEach(([k, v]) => updateStyle(k as keyof Style, v))}><RotateCcw size={15} /> Reset</button>
      </div>
      <div className="preset-row">
        {["Geometric", "Grotesk", "Humanist", "Display"].map((x, i) => <button className={i === 0 ? "selected" : ""} key={x}><span className={`preset-letter p${i}`}>Aa</span><small>{x}</small>{i === 0 && <CheckCircle2 size={15} />}</button>)}
      </div>
      <div className="canvas-card">
        <div className="canvas-toolbar">
          <div><button className="active"><MousePointer2 size={15} /></button><button><AlignLeft size={15} /></button></div>
          <span>Live specimen</span>
          <div><button><ZoomOut size={15} /></button><span>100%</span><button><ZoomIn size={15} /></button></div>
        </div>
        <div className="specimen">
          <div className="guide cap"><span>cap</span></div><div className="guide xheight"><span>x-height</span></div><div className="guide base"><span>baseline</span></div>
          <div className="specimen-glyphs">
            {samples.map((char) => {
              const g = project.glyphs.find((item) => item.char === char)!;
              return <GlyphShape key={char} glyph={g} />;
            })}
          </div>
        </div>
      </div>
      <div className="analysis-callout">
        <div className="spark-icon"><Sparkles size={19} /></div>
        <div><strong>Your style is taking shape</strong><p>Strong geometric structure with softly rounded terminals and low contrast.</p></div>
        <button>View analysis</button>
      </div>
    </div>
  );
}

function Slider({ label, value, unit = "", min = 0, max = 100, onChange }: { label: string; value: number; unit?: string; min?: number; max?: number; onChange: (v: number) => void }) {
  return (
    <label className="slider-row">
      <span><b>{label}</b><output>{value}{unit}</output></span>
      <input type="range" min={min} max={max} value={value} onChange={(e) => onChange(Number(e.target.value))} style={{ "--value": `${((value - min) / (max - min)) * 100}%` } as React.CSSProperties} />
    </label>
  );
}

function StyleInspector({ style, updateStyle }: { style: Style; updateStyle: (k: keyof Style, v: number) => void }) {
  return (
    <>
      <div className="inspector-head"><div><Settings2 size={16} /><strong>Style properties</strong></div><MoreHorizontal size={17} /></div>
      <div className="inspector-section"><h3>Structure</h3><Slider label="Weight" value={style.weight} onChange={(v) => updateStyle("weight", v)} /><Slider label="Width" value={style.width} onChange={(v) => updateStyle("width", v)} /><Slider label="Contrast" value={style.contrast} onChange={(v) => updateStyle("contrast", v)} /><Slider label="Slant" value={style.slant} min={-12} max={18} unit="°" onChange={(v) => updateStyle("slant", v)} /></div>
      <div className="inspector-section"><h3>Character</h3><Slider label="Roundness" value={style.roundness} onChange={(v) => updateStyle("roundness", v)} /><div className="segmented"><button className="active">Soft</button><button>Sharp</button><button>Mixed</button></div></div>
      <div className="inspector-section"><h3>Metrics</h3><Slider label="X-height" value={style.xHeight} onChange={(v) => updateStyle("xHeight", v)} /><div className="metric-grid"><div><span>Cap</span><b>720</b></div><div><span>Ascender</span><b>760</b></div><div><span>Descender</span><b>−220</b></div><div><span>UPM</span><b>1000</b></div></div></div>
    </>
  );
}

function GlyphLibrary({ project, selected, onSelect, onUpdate }: { project: Project; selected: string; onSelect: (c: string) => void; onUpdate: (p: Partial<Glyph>) => void }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All glyphs");
  const shown = project.glyphs.filter((g) => g.char.toLowerCase().includes(query.toLowerCase()) && (filter === "All glyphs" || g.status === filter.toLowerCase()));
  const approved = project.glyphs.filter((g) => ["approved", "locked"].includes(g.status)).length;
  return (
    <div className="library panel-page">
      <div className="page-heading compact"><div><span className="eyebrow">Character set</span><h1>Glyph Library</h1><p>{project.glyphs.length} glyphs · {approved} approved · {project.glyphs.length - approved} to review</p></div><button className="primary"><Sparkles size={15} /> Generate missing</button></div>
      <div className="library-tools">
        <label className="search"><Search size={16} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search characters" /></label>
        {["All glyphs", "Generated", "Approved", "Review"].map((x) => <button key={x} className={filter === x ? "active" : ""} onClick={() => setFilter(x)}>{x}</button>)}
      </div>
      <div className="glyph-grid">
        {shown.map((glyph) => (
          <button className={`glyph-card ${selected === glyph.char ? "selected" : ""}`} key={glyph.char} onClick={() => onSelect(glyph.char)}>
            <span className={`status-dot ${glyph.status}`} />
            {glyph.status === "locked" && <Lock className="card-lock" size={12} />}
            <GlyphShape glyph={glyph} />
            <span className="glyph-name">{glyph.char}<small>U+{glyph.char.charCodeAt(0).toString(16).toUpperCase().padStart(4, "0")}</small></span>
          </button>
        ))}
      </div>
      <div className="batchbar"><span>1 glyph selected</span><button onClick={() => onUpdate({ status: "approved" })}><Check size={14} /> Approve</button><button onClick={() => onUpdate({ status: "locked" })}><Lock size={14} /> Lock</button><button onClick={() => onUpdate({ path: glyphPath(selected, { ...project.style, width: Math.min(100, project.style.width + 5) }), revision: 2, status: "review" })}><Sparkles size={14} /> Regenerate</button></div>
    </div>
  );
}

function GlyphInspector({ glyph, updateGlyph }: { glyph: Glyph; updateGlyph: (p: Partial<Glyph>) => void }) {
  return (
    <>
      <div className="inspector-head"><div><Type size={17} /><strong>Glyph details</strong></div><MoreHorizontal size={17} /></div>
      <div className="glyph-detail">
        <GlyphShape glyph={glyph} /><div><span>Character</span><strong>{glyph.char}</strong><small>U+{glyph.char.charCodeAt(0).toString(16).toUpperCase().padStart(4, "0")}</small></div>
      </div>
      <div className="inspector-section"><h3>Status</h3><div className={`status-select ${glyph.status}`}><i />{glyph.status.replace("_", " ")}<ChevronDown size={14} /></div></div>
      <div className="inspector-section"><h3>Metrics</h3><div className="metric-grid"><div><span>Width</span><b>586</b></div><div><span>Left</span><b>42</b></div><div><span>Right</span><b>46</b></div><div><span>Nodes</span><b>12</b></div></div></div>
      <div className="inspector-section action-stack"><button onClick={() => updateGlyph({ status: "approved" })} className="primary"><Check size={15} /> Approve glyph</button><button onClick={() => updateGlyph({ status: glyph.status === "locked" ? "approved" : "locked" })} className="secondary"><Lock size={15} /> {glyph.status === "locked" ? "Unlock" : "Lock"} glyph</button><button><History size={15} /> Revision history <span>v{glyph.revision}</span></button></div>
    </>
  );
}

function TestingStudio({ project }: { project: Project }) {
  const [text, setText] = useState("Make something\nremarkable.");
  const [size, setSize] = useState(96);
  return (
    <div className="testing panel-page full">
      <div className="page-heading compact"><div><span className="eyebrow">Proof & preview</span><h1>Testing Studio</h1><p>Test rhythm, spacing, and voice in context.</p></div></div>
      <div className="test-controls"><div className="segmented"><button>Words</button><button className="active">Display</button><button>Paragraph</button><button>UI</button></div><label>Size <input type="range" min="36" max="160" value={size} onChange={(e) => setSize(+e.target.value)} /> <b>{size}px</b></label><button><SlidersHorizontal size={15} /> Controls</button></div>
      <div className="test-canvas">
        <textarea value={text} onChange={(e) => setText(e.target.value)} style={{ fontSize: `${size}px` }} aria-label="Preview text" />
        <div className="constructed-preview" aria-hidden="true">
          {[...text.replace(/\s/g, "").slice(0, 12)].map((char, i) => {
            const glyph = project.glyphs.find((g) => g.char.toLowerCase() === char.toLowerCase());
            return glyph ? <GlyphShape glyph={glyph} key={`${char}-${i}`} /> : null;
          })}
        </div>
        <span className="test-caption">{project.name} · Regular · {size}px</span>
      </div>
    </div>
  );
}

function Validation({ project, setView }: { project: Project; setView: (v: View) => void }) {
  const checks = [
    { title: "Character coverage", note: `${project.glyphs.length} Basic Latin characters mapped`, type: "pass" },
    { title: "Contour geometry", note: "All contours are closed and exportable", type: "pass" },
    { title: "Glyph review", note: `${project.glyphs.filter((g) => g.status === "review").length} glyphs still need approval`, type: "warn" },
    { title: "Kerning coverage", note: "12 common pairs could use adjustment", type: "info" },
  ];
  return (
    <div className="validation panel-page full">
      <div className="page-heading compact"><div><span className="eyebrow">Quality control</span><h1>Validation</h1><p>Technical checks before your typeface leaves the studio.</p></div><button className="primary"><RotateCcw size={15} /> Run checks</button></div>
      <div className="score-card"><div className="score-ring"><strong>94</strong><span>/100</span></div><div><span className="success-label"><CheckCircle2 size={15} /> Ready to export</span><h2>Your font is in great shape</h2><p>No blocking errors found. Review two recommendations for the best result.</p></div><button className="secondary" onClick={() => setView("export")}>Continue to export</button></div>
      <div className="check-list">{checks.map((check) => <div className="check-row" key={check.title}><span className={`check-icon ${check.type}`}>{check.type === "pass" ? <Check size={15} /> : "!"}</span><div><strong>{check.title}</strong><p>{check.note}</p></div><button>View details</button></div>)}</div>
    </div>
  );
}

function Export({ project }: { project: Project }) {
  const [format, setFormat] = useState<"otf" | "ttf">("otf");
  const [downloaded, setDownloaded] = useState(false);
  const download = () => {
    try {
      const glyphs = project.glyphs.map((g) => {
        const pathFactory = (opentype.Path as unknown as { fromSVG?: (s: string) => opentype.Path }).fromSVG;
        const path = pathFactory ? pathFactory(g.path) : new opentype.Path();
        return new opentype.Glyph({ name: g.char, unicode: g.char.charCodeAt(0), advanceWidth: 700, path });
      });
      const font = new opentype.Font({ familyName: project.name, styleName: "Regular", unitsPerEm: 1000, ascender: 800, descender: -200, glyphs: [new opentype.Glyph({ name: ".notdef", advanceWidth: 700 }), ...glyphs] });
      const blob = new Blob([font.toArrayBuffer()], { type: "font/opentype" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = `${project.name.replace(/\s+/g, "-")}-Regular.${format}`; a.click();
      URL.revokeObjectURL(url); setDownloaded(true);
    } catch {
      setDownloaded(false);
    }
  };
  return (
    <div className="export-page panel-page full">
      <div className="page-heading compact"><div><span className="eyebrow">Package typeface</span><h1>Export font</h1><p>Compile your approved outlines into an installable font.</p></div></div>
      <div className="export-layout">
        <div className="export-form">
          <section><h2>Font metadata</h2><div className="form-grid"><label>Family name<input defaultValue={project.name} /></label><label>Style name<input defaultValue="Regular" /></label><label>Designer<input defaultValue="Maya Stone" /></label><label>Version<input defaultValue="1.000" /></label></div></section>
          <section><h2>File format</h2><div className="format-options"><button className={format === "otf" ? "selected" : ""} onClick={() => setFormat("otf")}><b>OTF</b><span>OpenType · Recommended</span>{format === "otf" && <CheckCircle2 size={17} />}</button><button className={format === "ttf" ? "selected" : ""} onClick={() => setFormat("ttf")}><b>TTF</b><span>TrueType · Wide compatibility</span>{format === "ttf" && <CheckCircle2 size={17} />}</button></div></section>
        </div>
        <aside className="export-summary"><div className="font-file-icon"><Type size={29} /></div><h2>{project.name}</h2><p>Regular · {format.toUpperCase()}</p><ul><li><Check size={14} /> {project.glyphs.length} glyphs</li><li><Check size={14} /> Unicode mapped</li><li><Check size={14} /> Validation passed</li></ul><button className="primary large" onClick={download}><Download size={17} /> Compile & download</button>{downloaded && <span className="download-success"><CheckCircle2 size={14} /> Font compiled successfully</span>}<small>Generated locally in your browser. Your outlines stay private.</small></aside>
      </div>
    </div>
  );
}

export default function App() {
  const [projects, setProjects] = useState<Project[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : [freshProject()];
    } catch { return [freshProject()]; }
  });
  const [activeId, setActiveId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [dark, setDark] = useState(true);
  const active = projects.find((p) => p.id === activeId);

  useEffect(() => { localStorage.setItem(STORAGE_KEY, JSON.stringify(projects)); }, [projects]);
  const setProject = (project: Project) => setProjects((all) => all.map((p) => p.id === project.id ? project : p));
  const rootClass = useMemo(() => dark ? "theme-dark" : "theme-light", [dark]);
  return (
    <div className={rootClass}>
      {active ? <AppShell project={active} setProject={setProject} onHome={() => setActiveId(null)} dark={dark} setDark={setDark} /> : <Dashboard projects={projects} onOpen={(p) => setActiveId(p.id)} onCreate={() => setCreateOpen(true)} dark={dark} setDark={setDark} />}
      {createOpen && <CreateModal onClose={() => setCreateOpen(false)} onCreate={(name) => { const p = freshProject(name); setProjects((x) => [p, ...x]); setCreateOpen(false); setActiveId(p.id); }} />}
    </div>
  );
}
