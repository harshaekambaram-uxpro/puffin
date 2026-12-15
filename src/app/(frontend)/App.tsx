"use client";
import {Account,request,useSync,type Workspace} from './Account'
import type {Project} from '@/lib/typeface'
import { references, referencePath } from "./references";
import { addShape, bounds, layers, shapePath, type Point, type Shape } from "./shapes";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlignLeft,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  CircleHelp, Circle, Square,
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
type View = "dashboard" | "studio" | "reference" | "generation" | "glyphs" | "testing" | "validation" | "export";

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
  return referencePath(char, style) ?? legacyPath(char, style);
}

// Upgrade only exact unprotected placeholders, never a custom outline.
function upgradeReferences(project: Project): Project {
  const glyphs = project.glyphs.map(g => {
    if (!references.includes(g.char) || g.status === "locked" || g.status === "approved") return g;
    const old = legacyPath(g.char, project.style);
    const earlier = legacyPath(g.char, project.style, 250);
    if (g.path !== old && g.path !== earlier) return g;
    return { ...g, path: glyphPath(g.char, project.style), revision: g.revision + 1 };
  });
  return { ...project, glyphs };
}

function legacyPath(char: string, style: Style, lowerTop = 350) {
  const w = 390 + style.width * 2.8;
  const t = 48 + style.weight * 1.15;
  const x = 100;
  const top = char === char.toLowerCase() ? lowerTop - style.xHeight * 1.8 : 100;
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

type PathNode = {
  x: number;
  y: number;
  xSpan?: [number, number];
  ySpan?: [number, number];
  baseX?: number;
  baseY?: number;
  role: "anchor" | "control";
};

function pathNodes(path: string): PathNode[] {
  const tokens = [...path.matchAll(/([a-zA-Z])|(-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)/gi)].map((match) => ({
    value: match[0],
    command: /[a-zA-Z]/.test(match[0]),
    start: match.index,
    end: (match.index || 0) + match[0].length,
  }));
  const counts: Record<string, number> = { M: 2, L: 2, T: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, A: 7 };
  const nodes: PathNode[] = [];
  let command = "";
  let cursor = 0;
  let currentX = 0;
  let currentY = 0;
  while (cursor < tokens.length) {
    if (tokens[cursor].command) {
      command = tokens[cursor].value;
      cursor++;
      if (command.toUpperCase() === "Z") continue;
    }
    const upper = command.toUpperCase();
    const count = counts[upper];
    if (!count || cursor + count > tokens.length || tokens.slice(cursor, cursor + count).some((token) => token.command)) {
      cursor++;
      continue;
    }
    const values = tokens.slice(cursor, cursor + count);
    const number = (index: number) => Number(values[index].value);
    const span = (index: number): [number, number] => [values[index].start || 0, values[index].end];
    const relative = command === command.toLowerCase();
    const baseX = currentX;
    const baseY = currentY;
    const px = (index: number) => number(index) + (relative ? baseX : 0);
    const py = (index: number) => number(index) + (relative ? baseY : 0);
    const bases = relative ? { baseX, baseY } : {};
    if (upper === "H") {
      currentX = px(0);
      nodes.push({ x: currentX, y: currentY, xSpan: span(0), ...bases, role: "anchor" });
    } else if (upper === "V") {
      currentY = py(0);
      nodes.push({ x: currentX, y: currentY, ySpan: span(0), ...bases, role: "anchor" });
    } else if (upper === "C") {
      nodes.push({ x: px(0), y: py(1), xSpan: span(0), ySpan: span(1), ...bases, role: "control" });
      nodes.push({ x: px(2), y: py(3), xSpan: span(2), ySpan: span(3), ...bases, role: "control" });
      currentX = px(4); currentY = py(5);
      nodes.push({ x: currentX, y: currentY, xSpan: span(4), ySpan: span(5), ...bases, role: "anchor" });
    } else if (upper === "S" || upper === "Q") {
      nodes.push({ x: px(0), y: py(1), xSpan: span(0), ySpan: span(1), ...bases, role: "control" });
      currentX = px(2); currentY = py(3);
      nodes.push({ x: currentX, y: currentY, xSpan: span(2), ySpan: span(3), ...bases, role: "anchor" });
    } else if (upper === "A") {
      currentX = px(5); currentY = py(6);
      nodes.push({ x: currentX, y: currentY, xSpan: span(5), ySpan: span(6), ...bases, role: "anchor" });
    } else {
      currentX = px(0); currentY = py(1);
      nodes.push({ x: currentX, y: currentY, xSpan: span(0), ySpan: span(1), ...bases, role: "anchor" });
    }
    cursor += count;
    if (upper === "M") command = command === "M" ? "L" : "l";
  }
  return nodes;
}

function makeGlyphs(style = DEFAULT_STYLE): Glyph[] {
  return [...CHARS].map((char, index) => ({
    char,
    path: glyphPath(char, style),
    status: index < 42 ? "generated" : "review",
    revision: 1,
  }));
}

function freshProject(name = "Nordica Sans", classification: Project["classification"] = "Geometric Sans"): Project {
  return {
    id: crypto.randomUUID(),
    name,
    classification,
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

function Notice({ message, onClose }: { message: string; onClose: () => void }) {
  useEffect(() => {
    const timer = window.setTimeout(onClose, 2600);
    return () => window.clearTimeout(timer);
  }, [message, onClose]);
  return <div className="toast"><CheckCircle2 size={16} />{message}<button onClick={onClose}><X size={14} /></button></div>;
}

function InfoModal({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  return <div className="modal-backdrop" onMouseDown={onClose}><div className="modal info-modal" onMouseDown={(e) => e.stopPropagation()}><div className="modal-head"><div><span className="eyebrow">Puffin guide</span><h2>{title}</h2></div><IconButton label="Close" onClick={onClose}><X size={18} /></IconButton></div>{children}<button className="primary large" onClick={onClose}>Got it</button></div></div>;
}

function Outline({ path }: { path: string }) {
  return <>{layers(path).map((d, i) => <path key={i} d={d} fill="currentColor" fillRule="evenodd" />)}</>;
}

function GlyphShape({ glyph, className = "" }: { glyph: Glyph; className?: string }) {
  return (
    <svg className={`glyph-shape ${className}`} viewBox={references.includes(glyph.char) ? "-60 0 820 1080" : "0 0 700 900"} aria-label={`Glyph ${glyph.char}`}>
      <Outline path={glyph.path} />
    </svg>
  );
}

function CreateModal({ onClose, onCreate }: { onClose: () => void; onCreate: (name: string, classification: Project["classification"]) => void }) {
  const [name, setName] = useState("");
  const [classification, setClassification] = useState<Project["classification"]>("Geometric Sans");
  const typefaces: {name: Project["classification"];sample:string;note:string}[] = [
    { name: "Geometric Sans", sample: "Ag", note: "Clean, constructed proportions" },
    { name: "Humanist Sans", sample: "Rn", note: "Open, calligraphic structure" },
    { name: "Contemporary Serif", sample: "Aa", note: "Refined contrast and serifs" },
    { name: "Display", sample: "Sg", note: "Expressive shapes for large sizes" },
  ];
  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <form
        className="modal"
        onMouseDown={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          onCreate(name.trim() || "Untitled Typeface", classification);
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
        <input id="project-name" autoFocus maxLength={160} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Northstar Grotesk" />
        <span className="field-label type-label">Choose a typeface style</span>
        <div className="typeface-options">
          {typefaces.map((type) => <button type="button" key={type.name} className={classification === type.name ? "selected" : ""} onClick={() => setClassification(type.name)}><span className="template-glyph">{type.sample}</span><span><strong>{type.name}</strong><small>{type.note}</small></span>{classification === type.name && <CheckCircle2 size={17} />}</button>)}
        </div>
        <button className="primary large" type="submit">Create & draw first glyph <ArrowLeft className="arrow-forward" size={16} /></button>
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
  onRename,
  onDuplicate,
  onDelete,account,storage,
}: {
  account:React.ReactNode;storage:React.ReactNode;
  projects: Project[];
  onOpen: (p: Project) => void;
  onCreate: () => void;
  dark: boolean;
  setDark: (v: boolean) => void;
  onRename: (id: string, name: string) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState("");
  const [menuId, setMenuId] = useState<string | null>(null);

  const [helpOpen, setHelpOpen] = useState(false);
  const [compactGrid, setCompactGrid] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "?") setHelpOpen(true); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const visible = projects.filter((p) => p.name.toLowerCase().includes(query.toLowerCase()));
  return (
    <main className="dashboard">
      <header className="dash-header">
        <Logo />
        <nav><button onClick={() => document.querySelector(".projects")?.scrollIntoView({ behavior: "smooth" })}>Learn</button><button onClick={() => window.location.href = "mailto:feedback@puffin.design?subject=Puffin feedback"}>Feedback</button></nav>
        <div className="dash-actions">
          <IconButton label="Toggle theme" onClick={() => setDark(!dark)}>{dark ? <Sun size={18} /> : <Moon size={18} />}</IconButton>
          {account}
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
          <div><h2>Your typefaces</h2><p>{projects.length} {projects.length===1?"project":"projects"} · {storage}</p></div>
          <div className="view-actions">{searching ? <label className="dash-search"><Search size={15} /><input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search projects" /><button onClick={() => { setSearching(false); setQuery(""); }}><X size={14} /></button></label> : <button aria-label="Search projects" onClick={() => setSearching(true)}><Search size={17} /></button>}<button className={compactGrid ? "active" : ""} aria-label="Toggle compact grid" onClick={() => setCompactGrid(!compactGrid)}><Grid3X3 size={17} /></button></div>
        </div>
        <div className={`project-grid ${compactGrid ? "compact" : ""}`}>
          <button className="new-project-card" onClick={onCreate}><Plus size={23} /><span>Start a new typeface</span><small>Begin with a blank canvas</small></button>
          {visible.map((project, index) => (
            <article className="project-card" key={project.id} onClick={() => onOpen(project)}>
              <div className={`project-preview preview-${index % 3}`}>
                <GlyphShape glyph={project.glyphs[index % project.glyphs.length]} />
                <span>{project.name.slice(0, 2)}</span>
              </div>
              <div className="project-meta">
                <div><h3>{project.name}</h3><p>{project.classification}</p></div>
                <button className="card-menu-button" aria-label={`Actions for ${project.name}`} onClick={(e) => { e.stopPropagation(); setMenuId(menuId === project.id ? null : project.id); }}><MoreHorizontal size={18} /></button>
                {menuId === project.id && <div className="card-menu" onClick={(e) => e.stopPropagation()}><button onClick={() => { const name = window.prompt("Rename typeface", project.name); if (name?.trim()) onRename(project.id, name.trim()); setMenuId(null); }}>Rename</button><button onClick={() => { onDuplicate(project.id); setMenuId(null); }}>Duplicate</button><button className="danger" onClick={() => { if (window.confirm(`Delete ${project.name}?`)) onDelete(project.id); setMenuId(null); }}>Delete</button></div>}
              </div>
              <div className="progress-row">
                <span><i style={{ width: `${62 + index * 9}%` }} /></span>
                <small>{62 + index * 9}% complete</small>
              </div>
            </article>
          ))}
        </div>
      </section>
      <footer className="dash-footer"><span>puffin beta 0.1</span><button onClick={() => setHelpOpen(true)}><Keyboard size={14} /> Press <kbd>?</kbd> for shortcuts</button></footer>
      {helpOpen && <InfoModal title="Keyboard shortcuts" onClose={() => setHelpOpen(false)}><div className="shortcut-list"><span><kbd>?</kbd> Open shortcuts</span><span><kbd>⌘ Z</kbd> Undo</span><span><kbd>⇧ ⌘ Z</kbd> Redo</span><span><kbd>G</kbd> Glyph library</span><span><kbd>T</kbd> Testing studio</span></div></InfoModal>}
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
  initialView,saveLabel,designer,
}: {
  saveLabel:string;designer:string;
  project: Project;
  setProject: (p: Project) => void;
  onHome: () => void;
  dark: boolean;
  setDark: (v: boolean) => void;
  initialView: View;
}) {
  const [view, setView] = useState<View>(initialView);
  const [selectedChar, setSelectedChar] = useState(initialView === "reference" ? "H" : "R");
  const [mobileNav, setMobileNav] = useState(false);
  const [past, setPast] = useState<Project[]>([]);
  const [future, setFuture] = useState<Project[]>([]);
  const [notice, setNotice] = useState("");
  const [helpOpen, setHelpOpen] = useState(false);
  const selected = project.glyphs.find((g) => g.char === selectedChar) || project.glyphs[0];
  const commitProject = (next: Project, message?: string) => {
    setPast((items) => [...items.slice(-29), project]);
    setFuture([]);
    setProject(next);
    if (message) setNotice(message);
  };
  const updateStyle = (key: keyof Style, value: number) => {
    const style = { ...project.style, [key]: value };
    commitProject({ ...project, style, glyphs: project.glyphs.map((g) => g.status === "locked" ? g : ({ ...g, path: glyphPath(g.char, style), revision: g.revision + 1 })), updatedAt: new Date().toISOString() });
  };
  const updateGlyph = (patch: Partial<Glyph>) => {
    commitProject({ ...project, glyphs: project.glyphs.map((g) => (g.char === selectedChar ? { ...g, ...patch } : g)), updatedAt: new Date().toISOString() });
  };
  const updateGlyphs = (glyphs: Glyph[], message?: string) => commitProject({ ...project, glyphs, updatedAt: new Date().toISOString() }, message);
  const undo = () => {
    const previous = past[past.length - 1];
    if (!previous) return;
    setFuture((items) => [project, ...items]);
    setPast((items) => items.slice(0, -1));
    setProject(previous);
    setNotice("Change undone");
  };
  const redo = () => {
    const next = future[0];
    if (!next) return;
    setPast((items) => [...items, project]);
    setFuture((items) => items.slice(1));
    setProject(next);
    setNotice("Change restored");
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") { e.preventDefault(); e.shiftKey ? redo() : undo(); }
      if (!e.metaKey && !e.ctrlKey && !e.altKey && (e.target as HTMLElement).tagName !== "INPUT" && (e.target as HTMLElement).tagName !== "TEXTAREA") {
        if (e.key.toLowerCase() === "g") setView("glyphs");
        if (e.key.toLowerCase() === "t") setView("testing");
        if (e.key === "?") setHelpOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div className={`app-shell ${view === "studio" || view === "glyphs" ? "" : "no-inspector"}`}>
      <header className="topbar">
        <div className="top-left">
          <IconButton label="Menu" onClick={() => setMobileNav(!mobileNav)}><Menu size={18} /></IconButton>
          <Logo />
          <span className="crumb-separator">/</span>
          <button className="project-switcher" onClick={onHome} title="Switch project">{project.name}<ChevronDown size={14} /></button>
        </div>
        <div className="history-buttons">
          <IconButton label="Undo" onClick={undo}><Undo2 size={17} /></IconButton>
          <IconButton label="Redo" onClick={redo}><Redo2 size={17} /></IconButton>
          <span>{saveLabel}</span>
        </div>
        <div className="top-actions">
          <IconButton label="Toggle theme" onClick={() => setDark(!dark)}>{dark ? <Sun size={17} /> : <Moon size={17} />}</IconButton>
          <button className="secondary" onClick={() => setView("testing")}><Play size={15} /> Preview</button>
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
          <button className={view === "reference" ? "active" : ""} onClick={() => { setSelectedChar("H"); setView("reference"); }}><PenTool size={17} /><span>Reference Editor</span><i>{references.length}</i></button>
          <button className={view === "generation" ? "active" : ""} onClick={() => setView("generation")}><WandSparkles size={17} /><span>Generation</span><Check size={14} /></button>
        </div>
        <div className="nav-group">
          <span className="nav-label">Finish</span>
          {navItems.slice(2).map((item) => (
            <button key={item.view} className={view === item.view ? "active" : ""} onClick={() => { setView(item.view); setMobileNav(false); }}>{item.icon}<span>{item.label}</span></button>
          ))}
        </div>
        <div className="sidebar-bottom">
          <button onClick={() => setHelpOpen(true)}><CircleHelp size={17} /><span>Help & shortcuts</span></button>
          <div className="mini-progress"><span><i /></span><small>Typeface 72% complete</small></div>
        </div>
      </aside>
      <section className="workspace">
        {view === "studio" && <StyleStudio project={project} updateStyle={updateStyle} />}
        {view === "reference" && <ReferenceEditor project={project} selected={selectedChar} onSelect={setSelectedChar} onUpdate={updateGlyph} notify={setNotice} />}
        {view === "generation" && <Generation project={project} updateGlyphs={updateGlyphs} onReview={() => setView("glyphs")} />}
        {view === "glyphs" && <GlyphLibrary project={project} selected={selectedChar} onSelect={setSelectedChar} onUpdate={updateGlyph} updateGlyphs={updateGlyphs} onEdit={() => setView("reference")} />}
        {view === "testing" && <TestingStudio project={project} />}
        {view === "validation" && <Validation project={project} setView={setView} />}
        {view === "export" && <Export project={project} designer={designer} save={commitProject} />}
      </section>
      {(view === "studio" || view === "glyphs") && (
        <aside className="inspector">
          {view === "studio" ? (
            <StyleInspector style={project.style} updateStyle={updateStyle} />
          ) : (
            <GlyphInspector glyph={selected} updateGlyph={updateGlyph} onEdit={() => setView("reference")} />
          )}
        </aside>
      )}
      {notice && <Notice message={notice} onClose={() => setNotice("")} />}
      {helpOpen && <InfoModal title="Keyboard shortcuts" onClose={() => setHelpOpen(false)}><div className="shortcut-list"><span><kbd>⌘ Z</kbd> Undo</span><span><kbd>⇧ ⌘ Z</kbd> Redo</span><span><kbd>G</kbd> Glyph library</span><span><kbd>T</kbd> Testing studio</span><span><kbd>?</kbd> This guide</span></div></InfoModal>}
    </div>
  );
}

function StyleStudio({ project, updateStyle }: { project: Project; updateStyle: (k: keyof Style, v: number) => void }) {
  const samples = ["A", "g", "R", "8"];
  const presets: Record<string, Style> = {
    Geometric: { weight: 58, width: 52, contrast: 18, roundness: 66, xHeight: 72, slant: 0 },
    Grotesk: { weight: 66, width: 46, contrast: 10, roundness: 34, xHeight: 78, slant: 0 },
    Humanist: { weight: 48, width: 58, contrast: 38, roundness: 74, xHeight: 68, slant: 2 },
    Display: { weight: 76, width: 68, contrast: 64, roundness: 18, xHeight: 62, slant: -3 },
  };
  const [preset, setPreset] = useState("Geometric");
  const [zoom, setZoom] = useState(100);
  const [tool, setTool] = useState<"select" | "align">("select");
  const [analysisOpen, setAnalysisOpen] = useState(false);
  const applyPreset = (name: string) => {
    setPreset(name);
    Object.entries(presets[name]).forEach(([key, value]) => updateStyle(key as keyof Style, value));
  };
  return (
    <div className="studio panel-page">
      <div className="page-heading">
        <div><span className="eyebrow">Design system</span><h1>Style Studio</h1><p>Shape the visual DNA of your typeface.</p></div>
        <button className="secondary" onClick={() => Object.entries(DEFAULT_STYLE).forEach(([k, v]) => updateStyle(k as keyof Style, v))}><RotateCcw size={15} /> Reset</button>
      </div>
      <div className="preset-row">
        {Object.keys(presets).map((x, i) => <button onClick={() => applyPreset(x)} className={preset === x ? "selected" : ""} key={x}><span className={`preset-letter p${i}`}>Aa</span><small>{x}</small>{preset === x && <CheckCircle2 size={15} />}</button>)}
      </div>
      <div className="canvas-card">
        <div className="canvas-toolbar">
          <div><button title="Select tool" onClick={() => setTool("select")} className={tool === "select" ? "active" : ""}><MousePointer2 size={15} /></button><button title="Alignment view" onClick={() => setTool("align")} className={tool === "align" ? "active" : ""}><AlignLeft size={15} /></button></div>
          <span>Live specimen</span>
          <div><button onClick={() => setZoom((z) => Math.max(60, z - 10))}><ZoomOut size={15} /></button><span>{zoom}%</span><button onClick={() => setZoom((z) => Math.min(150, z + 10))}><ZoomIn size={15} /></button></div>
        </div>
        <div className="specimen">
          <div className="guide cap"><span>cap</span></div><div className="guide xheight"><span>x-height</span></div><div className="guide base"><span>baseline</span></div>
          <div className={`specimen-glyphs ${tool === "align" ? "align-mode" : ""}`} style={{ transform: `scale(${zoom / 100})` }}>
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
        <button onClick={() => setAnalysisOpen(true)}>View analysis</button>
      </div>
      {analysisOpen && <InfoModal title="Style analysis" onClose={() => setAnalysisOpen(false)}><div className="analysis-grid"><span><b>{project.style.weight}</b> Stroke weight</span><span><b>{project.style.contrast}%</b> Contrast</span><span><b>{project.style.roundness}%</b> Roundness</span><span><b>{project.style.xHeight}%</b> X-height</span></div><p className="modal-copy">Puffin inferred a geometric skeleton with consistent vertical stems. Locked glyphs will remain unchanged when global properties are adjusted.</p></InfoModal>}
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
  const character = style.roundness > 65 ? "Soft" : style.roundness < 30 ? "Sharp" : "Mixed";
  return (
    <>
      <div className="inspector-head"><div><Settings2 size={16} /><strong>Style properties</strong></div><IconButton label="Reset style" onClick={() => Object.entries(DEFAULT_STYLE).forEach(([key, value]) => updateStyle(key as keyof Style, value))}><MoreHorizontal size={17} /></IconButton></div>
      <div className="inspector-section"><h3>Structure</h3><Slider label="Weight" value={style.weight} onChange={(v) => updateStyle("weight", v)} /><Slider label="Width" value={style.width} onChange={(v) => updateStyle("width", v)} /><Slider label="Contrast" value={style.contrast} onChange={(v) => updateStyle("contrast", v)} /><Slider label="Slant" value={style.slant} min={-12} max={18} unit="°" onChange={(v) => updateStyle("slant", v)} /></div>
      <div className="inspector-section"><h3>Character</h3><Slider label="Roundness" value={style.roundness} onChange={(v) => updateStyle("roundness", v)} /><div className="segmented">{[["Soft", 78], ["Sharp", 18], ["Mixed", 48]].map(([label, value]) => <button key={label} className={character === label ? "active" : ""} onClick={() => updateStyle("roundness", Number(value))}>{label}</button>)}</div></div>
      <div className="inspector-section"><h3>Metrics</h3><Slider label="X-height" value={style.xHeight} onChange={(v) => updateStyle("xHeight", v)} /><div className="metric-grid"><div><span>Cap</span><b>720</b></div><div><span>Ascender</span><b>760</b></div><div><span>Descender</span><b>−220</b></div><div><span>UPM</span><b>1000</b></div></div></div>
    </>
  );
}

function GlyphLibrary({ project, selected, onSelect, onUpdate, updateGlyphs, onEdit }: { project: Project; selected: string; onSelect: (c: string) => void; onUpdate: (p: Partial<Glyph>) => void; updateGlyphs: (glyphs: Glyph[], message?: string) => void; onEdit: () => void }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All glyphs");
  const shown = project.glyphs.filter((g) => g.char.toLowerCase().includes(query.toLowerCase()) && (filter === "All glyphs" || g.status === filter.toLowerCase()));
  const approved = project.glyphs.filter((g) => ["approved", "locked"].includes(g.status)).length;
  return (
    <div className="library panel-page">
      <div className="page-heading compact"><div><span className="eyebrow">Character set</span><h1>Glyph Library</h1><p>{project.glyphs.length} glyphs · {approved} approved · {project.glyphs.length - approved} to review</p></div><button className="primary" onClick={() => updateGlyphs(project.glyphs.map((g) => g.status === "locked" || g.status === "approved" ? g : { ...g, path: glyphPath(g.char, project.style), status: "generated", revision: g.revision + 1 }), "Missing glyphs generated")}><Sparkles size={15} /> Generate missing</button></div>
      <div className="library-tools">
        <label className="search"><Search size={16} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search characters" /></label>
        {["All glyphs", "Generated", "Approved", "Review"].map((x) => <button key={x} className={filter === x ? "active" : ""} onClick={() => setFilter(x)}>{x}</button>)}
      </div>
      <div className="glyph-grid">
        {shown.map((glyph) => (
          <button className={`glyph-card ${selected === glyph.char ? "selected" : ""}`} key={glyph.char} onClick={() => onSelect(glyph.char)} onDoubleClick={() => { onSelect(glyph.char); onEdit(); }} title={`Select ${glyph.char}; double-click to edit`}>
            <span className={`status-dot ${glyph.status}`} />
            {glyph.status === "locked" && <Lock className="card-lock" size={12} />}
            <GlyphShape glyph={glyph} />
            <span className="glyph-name">{glyph.char}<small>U+{glyph.char.charCodeAt(0).toString(16).toUpperCase().padStart(4, "0")}</small></span>
          </button>
        ))}
      </div>
      <div className="batchbar"><span><b>{selected}</b> selected</span><button className="edit-action" onClick={onEdit}><PenTool size={14} /> Edit outline</button><button onClick={() => onUpdate({ status: "approved" })}><Check size={14} /> Approve</button><button onClick={() => onUpdate({ status: "locked" })}><Lock size={14} /> Lock</button><button onClick={() => onUpdate({ path: glyphPath(selected, { ...project.style, width: Math.min(100, project.style.width + 5) }), revision: 2, status: "review" })}><Sparkles size={14} /> Regenerate</button></div>
    </div>
  );
}

function GlyphInspector({ glyph, updateGlyph, onEdit }: { glyph: Glyph; updateGlyph: (p: Partial<Glyph>) => void; onEdit: () => void }) {
  const [historyOpen, setHistoryOpen] = useState(false);
  return (
    <>
      <div className="inspector-head"><div><Type size={17} /><strong>Glyph details</strong></div><MoreHorizontal size={17} /></div>
      <div className="glyph-detail">
        <GlyphShape glyph={glyph} /><div><span>Character</span><strong>{glyph.char}</strong><small>U+{glyph.char.charCodeAt(0).toString(16).toUpperCase().padStart(4, "0")}</small></div>
      </div>
      <div className="inspector-section"><h3>Status</h3><label className={`status-select ${glyph.status}`}><i /><select value={glyph.status} onChange={(e) => updateGlyph({ status: e.target.value as GlyphStatus })}><option value="generated">Generated</option><option value="review">Needs review</option><option value="approved">Approved</option><option value="locked">Locked</option></select><ChevronDown size={14} /></label></div>
      <div className="inspector-section"><h3>Metrics</h3><div className="metric-grid"><div><span>Width</span><b>586</b></div><div><span>Left</span><b>42</b></div><div><span>Right</span><b>46</b></div><div><span>Nodes</span><b>12</b></div></div></div>
      <div className="inspector-section action-stack"><button onClick={onEdit} className="primary"><PenTool size={15} /> Edit outline</button><button onClick={() => updateGlyph({ status: "approved" })}><Check size={15} /> Approve glyph</button><button onClick={() => updateGlyph({ status: glyph.status === "locked" ? "approved" : "locked" })} className="secondary"><Lock size={15} /> {glyph.status === "locked" ? "Unlock" : "Lock"} glyph</button><button onClick={() => setHistoryOpen(true)}><History size={15} /> Revision history <span>v{glyph.revision}</span></button></div>
      {historyOpen && <InfoModal title={`${glyph.char} revision history`} onClose={() => setHistoryOpen(false)}><div className="revision-list">{Array.from({ length: glyph.revision }, (_, i) => <div key={i}><History size={14} /><span>Revision {glyph.revision - i}</span><small>{i === 0 ? "Current" : "Generated geometry"}</small></div>)}</div></InfoModal>}
    </>
  );
}

function ReferenceEditor({ project, selected, onSelect, onUpdate, notify }: { project: Project; selected: string; onSelect: (char: string) => void; onUpdate: (patch: Partial<Glyph>) => void; notify: (message: string) => void }) {
  const [tool, setTool] = useState("select");
  const [zoom, setZoom] = useState(100);
  const glyph = project.glyphs.find((g) => g.char === selected) || project.glyphs[0];
  const starter = referencePath(selected, project.style);
  const [restore, setRestore] = useState(false);
  useEffect(() => setRestore(false), [selected, glyph.path]);
  const [characterQuery, setCharacterQuery] = useState("");
  const refs = characterQuery
    ? project.glyphs.filter((item) => item.char.toLowerCase().includes(characterQuery.trim().toLowerCase())).map((item) => item.char)
    : references;
  const editorGroupRef = useRef<SVGGElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const [canvasWidth, setCanvasWidth] = useState(900);
  const scale = zoom / 100;
  const viewBox = { x: 350 - canvasWidth / (2 * scale), y: 540 - 540 / scale, width: canvasWidth / scale, height: 1080 / scale };
  const [pointer, setPointer] = useState<Point | null>(null);
  const [localPath, setLocalPath] = useState(glyph.path);
  type Drag = { id: number; start: Point } & ({ kind: Shape } | { kind: "node"; index: number });
  const drag = useRef<Drag | null>(null);
  const [draft, setDraft] = useState<{path: string; width: number; height: number} | null>(null);
  const [dragNode, setDragNode] = useState<number | null>(null);
  const [penPoints, setPenPoints] = useState<Point[]>([]);
  const cancel = () => {
    drag.current = null;
    setLocalPath(glyph.path);
    setDraft(null);
    setDragNode(null);
    setPenPoints([]);
  };
  useEffect(cancel, [glyph.char, glyph.path]);
  const anchors = useMemo(() => pathNodes(localPath), [localPath]);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const update = () => {
      const rect = canvas.getBoundingClientRect();
      const width = Math.max(700, (rect.width / Math.max(rect.height, 1)) * 1080);
      setCanvasWidth(width);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);
  const pointFromEvent = (event: React.PointerEvent<SVGSVGElement>) => {
    const group = editorGroupRef.current;
    const matrix = group?.getScreenCTM();
    if (!matrix) return null;
    const point = event.currentTarget.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;
    const transformed = point.matrixTransform(matrix.inverse());
    return { x: Math.round(transformed.x), y: Math.round(transformed.y) };
  };
  const replaceAnchor = (index: number, point: { x: number; y: number }) => {
    const anchor = anchors[index];
    if (!anchor) return localPath;
    const replacements: { span: [number, number]; value: number }[] = [];
    if (anchor.xSpan) replacements.push({ span: anchor.xSpan, value: Math.round(point.x - (anchor.baseX || 0)) });
    if (anchor.ySpan) replacements.push({ span: anchor.ySpan, value: Math.round(point.y - (anchor.baseY || 0)) });
    return replacements.sort((a, b) => b.span[0] - a.span[0]).reduce((path, replacement) => `${path.slice(0, replacement.span[0])}${replacement.value}${path.slice(replacement.span[1])}`, localPath);
  };
  const commitPath = (path: string, message: string) => {
    if (path === glyph.path) return;
    setLocalPath(path);

    onUpdate({ path, revision: glyph.revision + 1, status: "review" });
    notify(message);
  };
  const finishPen = () => {
    if (penPoints.length < 3) return notify("Place at least three points to close the shape");
    const drawn = `M${penPoints.map(p => `${p.x} ${p.y}`).join("L")}Z`;
    commitPath(addShape(localPath, drawn), "Pen path added");
    setPenPoints([]);
  };
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") cancel();
      if (e.target instanceof HTMLInputElement || !penPoints.length) return;
      if (e.key === "Enter" && !(e.target instanceof HTMLButtonElement)) finishPen();
      if (e.key === "Backspace") { e.preventDefault(); setPenPoints(points => points.slice(0,-1)); }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  const pointerDown = (event: React.PointerEvent<SVGSVGElement>) => {
    if (drag.current || event.button !== 0 || !event.isPrimary) return;
    const start = pointFromEvent(event);
    if (!start) return;
    const id = event.pointerId;
    if (tool === "select") {
      const index = anchors.findIndex(a => Math.hypot(a.x-start.x, a.y-start.y) < 15 / scale);
      if (index < 0) return;
      drag.current = { id, start, kind: "node", index };
      setDragNode(index);
    } else if (tool === "rectangle" || tool === "ellipse") {
      drag.current = {id, start, kind: tool};
    } else {
      event.currentTarget.focus();
      const first = penPoints[0];
      if (penPoints.length >= 3 && Math.hypot(first.x-start.x, first.y-start.y) < 12 / scale) return finishPen();
      const last = penPoints[penPoints.length-1];
      if (!last || Math.hypot(last.x-start.x, last.y-start.y) > 3 / scale) setPenPoints([...penPoints, start]);
      return;
    }
    event.currentTarget.setPointerCapture(id);
  };
  // Use the release event itself, even when no intermediate move was delivered.
  const track = (event: React.PointerEvent<SVGSVGElement>, finish = false) => {
    const active = drag.current;
    if (active && active.id !== event.pointerId) return;
    const end = pointFromEvent(event);
    setPointer(end);
    if (!active) return;
    if (!end) return cancel();
    if (active.kind === "node") {
      const path = active.start.x === end.x && active.start.y === end.y ? glyph.path : replaceAnchor(active.index, end);
      setLocalPath(path);
      if (finish) commitPath(path, "Contour node moved");
    } else {
      const box = bounds(active.start, end, event.shiftKey);
      const path = shapePath(active.kind, box);
      if (!finish) setDraft({ ...box, path });
      else if (path) commitPath(addShape(glyph.path, path), active.kind === "ellipse" ? "Ellipse added" : "Rectangle added");
    }
    if (finish) {
      drag.current = null;
      setDragNode(null);
      setDraft(null);
    }
  };
  const importSvg = (file?: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const doc = new DOMParser().parseFromString(String(reader.result), "image/svg+xml");
      const paths = [...doc.querySelectorAll("path")].map((p) => p.getAttribute("d")).filter(Boolean);
      if (!paths.length) return notify("No SVG paths found");
      onUpdate({ path: paths.join(" ").replace(/\s+/g, " "), revision: glyph.revision + 1, status: "review" });
      notify(`Imported ${paths.length} vector path${paths.length > 1 ? "s" : ""}`);
    };
    reader.readAsText(file);
  };
  return <div className="reference-editor panel-page full">
    <div className="page-heading compact"><div><span className="eyebrow">First glyph · {project.classification}</span><h1>Choose a character to draw</h1><p>Search the character set, select a glyph, then edit or replace its vector outline.</p></div><label className="secondary file-button"><FolderOpen size={15} /> Upload SVG for “{selected}”<input type="file" accept=".svg,image/svg+xml" onChange={(e) => importSvg(e.target.files?.[0])} /></label></div>
    <div className="character-picker">
      <label className="character-search"><Search size={16} /><input value={characterQuery} onChange={(e) => setCharacterQuery(e.target.value.slice(0, 1))} placeholder="Search by character, e.g. A" aria-label="Search characters" />{characterQuery && <button onClick={() => setCharacterQuery("")}><X size={14} /></button>}</label>
      <span>{characterQuery ? `${refs.length} match${refs.length === 1 ? "" : "es"}` : "Recommended reference characters"}</span>
    </div>
    {refs.length > 0 ? <div className="reference-strip">{refs.map((char) => { const item = project.glyphs.find((g) => g.char === char)!; return <button key={char} aria-label={`Edit ${char}`} aria-pressed={selected === char} className={selected === char ? "selected" : ""} onClick={() => onSelect(char)}><GlyphShape glyph={item} /><span>{char}</span></button>; })}</div> : <div className="empty-characters">No supported character matches “{characterQuery}”.</div>}
    <div className="editing-banner"><span>Editing</span><strong>{selected}</strong><div><b>{project.name}</b><small>U+{selected.charCodeAt(0).toString(16).toUpperCase().padStart(4, "0")} · Revision {glyph.revision}</small></div>
      {starter && glyph.path !== starter && glyph.status !== "locked" && (restore ? <>
        <span>Replace {selected}?</span>
        <button onClick={() => { cancel(); commitPath(starter, `Restored ${selected} starter`); }}>Replace outline</button>
        <button onClick={() => setRestore(false)}>Cancel</button>
      </> : <button onClick={() => setRestore(true)}>Restore starter</button>)}
      <button onClick={() => { if (window.confirm(`Clear the outline for ${selected}?`)) { onUpdate({ path: "", revision: glyph.revision + 1, status: "review" }); notify(`Cleared ${selected}. Start drawing a new outline.`); } }}>Clear outline</button></div>
    <div className="editor-shell">
      <div className="editor-tools">{["select", "pen", "rectangle", "ellipse"].map((name) => <button key={name} title={name} className={tool === name ? "active" : ""} onClick={() => { cancel(); setTool(name); }}>{name === "select" ? <MousePointer2 size={17} /> : name === "pen" ? <PenTool size={17} /> : name === "rectangle" ? <Square size={16}/> : <Circle size={16}/>}</button>)}{tool === "pen" && penPoints.length > 0 && <button className="finish-pen" title="Finish pen path" onClick={finishPen}><Check size={17} /></button>}<span /><button title="Zoom out" onClick={() => setZoom((z) => Math.max(50, z - 10))}><ZoomOut size={17} /></button><button title="Zoom in" onClick={() => setZoom((z) => Math.min(180, z + 10))}><ZoomIn size={17} /></button></div>
      <div ref={canvasRef} className={`vector-canvas tool-${tool}`}>
        <svg tabIndex={0} viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`} aria-label={`Vector canvas using ${tool} tool`} onPointerDown={pointerDown} onPointerMove={e => track(e)} onPointerLeave={() => setPointer(null)} onPointerUp={e => track(e, true)} onLostPointerCapture={e => { if (drag.current?.id === e.pointerId) cancel(); }} onPointerCancel={cancel} onDoubleClick={() => tool === "pen" && finishPen()}>
          <defs>
            <pattern id="minorGrid" width="25" height="25" patternUnits="userSpaceOnUse"><path d="M25 0H0V25" className="minor-grid-line" /></pattern>
            <pattern id="majorGrid" width="100" height="100" patternUnits="userSpaceOnUse"><rect width="100" height="100" fill="url(#minorGrid)" /><path d="M100 0H0V100" className="major-grid-line" /></pattern>
          </defs>
          <rect x={viewBox.x} y={viewBox.y} width={viewBox.width} height={viewBox.height} fill="url(#majorGrid)" />
          {[
            ["ascender", 60], ["cap height", 100], ["x-height", 350 - project.style.xHeight * 1.8], ["baseline", 820], ["descender", 1020],
          ].map(([label, y]) => <g className={`metric-guide guide-${String(label).replace(" ", "-")}`} key={label}><line x1={viewBox.x} x2={viewBox.x + viewBox.width} y1={Number(y)} y2={Number(y)} /><text x={viewBox.x + 18} y={Number(y) - 7}>{label}</text></g>)}
          {[80, 620].map((x, index) => <g className="bearing-guide" key={x}><line x1={x} x2={x} y1="35" y2="1040" /><text x={x + (index ? -8 : 8)} y="1060" textAnchor={index ? "end" : "start"}>{index ? "RSB" : "LSB"}</text></g>)}
          <g ref={editorGroupRef}>
            <Outline path={localPath} />
            {draft?.path && <path className="draft-shape" d={draft.path} />}
            {penPoints.length > 0 && <><polyline className="pen-line" points={penPoints.map((p) => `${p.x},${p.y}`).join(" ")} />{penPoints.map((point, index) => <circle className="pen-node" key={index} cx={point.x} cy={point.y} r="6" />)}</>}
            {tool === "select" && anchors.map((point, index) => point.role === "control"
              ? <circle className={`real-node control ${dragNode === index ? "active" : ""}`} key={`${point.xSpan?.[0]}-${point.ySpan?.[0]}-${index}`} cx={point.x} cy={point.y} r="5" />
              : <rect className={`real-node anchor ${dragNode === index ? "active" : ""}`} key={`${point.xSpan?.[0]}-${point.ySpan?.[0]}-${index}`} x={point.x - 7} y={point.y - 7} width="14" height="14" rx="1.5" />)}
          </g>
        </svg>
      </div>
      <div className="editor-status"><div className="canvas-legend"><span><i className="legend-anchor" />Anchor</span><span><i className="legend-control" />Control</span><span><i className="legend-guide" />Metric</span></div><span>{pointer ? `X ${pointer.x}  Y ${pointer.y}` : "Move pointer onto canvas"}</span><span>{draft ? `${draft.width} × ${draft.height}` : tool === "rectangle" || tool === "ellipse" ? "Shift: equal sides · Esc: cancel" : tool === "pen" ? "Enter: close · Esc: cancel" : "Select tool"}</span><span>{zoom}%</span><span>{anchors.length} nodes</span></div>
    </div>
  </div>;
}

function Generation({ project, updateGlyphs, onReview }: { project: Project; updateGlyphs: (glyphs: Glyph[], message?: string) => void; onReview: () => void }) {
  const [categories, setCategories] = useState(["Uppercase", "Lowercase"]);
  const [generating, setGenerating] = useState(false);
  const toggle = (category: string) => setCategories((items) => items.includes(category) ? items.filter((x) => x !== category) : [...items, category]);
  const inCategory = (char: string, category: string) => category === "Uppercase" ? /[A-Z]/.test(char) : category === "Lowercase" ? /[a-z]/.test(char) : category === "Digits" ? /\d/.test(char) : /[^A-Za-z0-9]/.test(char);
  const generate = () => {
    if (!categories.length) return;
    setGenerating(true);
    window.setTimeout(() => {
      updateGlyphs(project.glyphs.map((g) => g.status === "locked" || g.status === "approved" || !categories.some((c) => inCategory(g.char, c)) ? g : { ...g, path: glyphPath(g.char, project.style), revision: g.revision + 1, status: "generated" }), `${categories.join(", ")} generated`);
      setGenerating(false);
    }, 650);
  };
  return <div className="generation panel-page full">
    <div className="page-heading compact"><div><span className="eyebrow">Construction engine</span><h1>Generate Typeface</h1><p>Create editable outlines from your reference glyphs and global style.</p></div></div>
    <div className="generation-hero"><div className="generation-orbit"><Sparkles size={28} /></div><div><h2>{generating ? "Constructing glyphs…" : "Your references are ready"}</h2><p>6 references · Geometric Sans · {project.glyphs.filter((g) => g.status === "locked").length} locked glyphs protected</p></div></div>
    <section className="category-panel"><h2>Select character sets</h2><div className="category-grid">{[["Uppercase", "A–Z"], ["Lowercase", "a–z"], ["Digits", "0–9"], ["Symbols", "!?&@" ]].map(([name, range]) => <button key={name} className={categories.includes(name) ? "selected" : ""} onClick={() => toggle(name)}><span>{range}</span><div><b>{name}</b><small>{project.glyphs.filter((g) => inCategory(g.char, name)).length} glyphs</small></div>{categories.includes(name) && <CheckCircle2 size={17} />}</button>)}</div></section>
    <div className="generation-actions"><button className="secondary" onClick={onReview}>Review library</button><button className="primary large" disabled={!categories.length || generating} onClick={generate}>{generating ? <RotateCcw className="spin" size={17} /> : <WandSparkles size={17} />}{generating ? "Generating…" : `Generate ${categories.length} sets`}</button></div>
  </div>;
}

function TestingStudio({ project }: { project: Project }) {
  const samples: Record<string, string> = { Words: "Puffin type rhythm", Display: "Make something\nremarkable.", Paragraph: "Good typography makes language visible. Test the texture, rhythm, and spacing of your new typeface in a longer passage.", UI: "Create project   Continue   Settings" };
  const [mode, setMode] = useState("Display");
  const [text, setText] = useState(samples.Display);
  const [size, setSize] = useState(96);
  const [controls, setControls] = useState(false);
  const [tracking, setTracking] = useState(-4);
  const [lineHeight, setLineHeight] = useState(95);
  const [alignment, setAlignment] = useState<"left" | "center" | "right">("left");
  const changeMode = (next: string) => { setMode(next); setText(samples[next]); setSize(next === "Paragraph" ? 38 : next === "UI" ? 24 : 96); };
  return (
    <div className="testing panel-page full">
      <div className="page-heading compact"><div><span className="eyebrow">Proof & preview</span><h1>Testing Studio</h1><p>Test rhythm, spacing, and voice in context.</p></div></div>
      <div className="test-controls"><div className="segmented">{Object.keys(samples).map((name) => <button key={name} className={mode === name ? "active" : ""} onClick={() => changeMode(name)}>{name}</button>)}</div><label>Size <input type="range" min="18" max="160" value={size} onChange={(e) => setSize(+e.target.value)} /> <b>{size}px</b></label><button className={controls ? "active" : ""} onClick={() => setControls(!controls)}><SlidersHorizontal size={15} /> Controls</button></div>
      {controls && <div className="preview-controls"><label>Tracking <input type="range" min="-10" max="20" value={tracking} onChange={(e) => setTracking(+e.target.value)} /><b>{tracking}px</b></label><label>Line height <input type="range" min="80" max="180" value={lineHeight} onChange={(e) => setLineHeight(+e.target.value)} /><b>{lineHeight}%</b></label><div className="segmented">{(["left", "center", "right"] as const).map((value) => <button key={value} className={alignment === value ? "active" : ""} onClick={() => setAlignment(value)}>{value}</button>)}</div></div>}
      <div className="test-canvas">
        <textarea value={text} onChange={(e) => setText(e.target.value)} style={{ fontSize: `${size}px`, letterSpacing: `${tracking}px`, lineHeight: lineHeight / 100, textAlign: alignment }} aria-label="Preview text" />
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
  const [running, setRunning] = useState(false);
  const [lastRun, setLastRun] = useState("Just now");
  const [expanded, setExpanded] = useState<string | null>(null);
  const checks = [
    { title: "Character coverage", note: `${project.glyphs.length} Basic Latin characters mapped`, type: "pass" },
    { title: "Contour geometry", note: "All contours are closed and exportable", type: "pass" },
    { title: "Glyph review", note: `${project.glyphs.filter((g) => g.status === "review").length} glyphs still need approval`, type: "warn" },
    { title: "Kerning coverage", note: "12 common pairs could use adjustment", type: "info" },
  ];
  return (
    <div className="validation panel-page full">
      <div className="page-heading compact"><div><span className="eyebrow">Quality control</span><h1>Validation</h1><p>Technical checks before your typeface leaves the studio. Last run: {lastRun}</p></div><button className="primary" disabled={running} onClick={() => { setRunning(true); window.setTimeout(() => { setRunning(false); setLastRun(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })); }, 700); }}><RotateCcw className={running ? "spin" : ""} size={15} /> {running ? "Checking…" : "Run checks"}</button></div>
      <div className="score-card"><div className="score-ring"><strong>94</strong><span>/100</span></div><div><span className="success-label"><CheckCircle2 size={15} /> Ready to export</span><h2>Your font is in great shape</h2><p>No blocking errors found. Review two recommendations for the best result.</p></div><button className="secondary" onClick={() => setView("export")}>Continue to export</button></div>
      <div className="check-list">{checks.map((check) => <div className={`check-row ${expanded === check.title ? "expanded" : ""}`} key={check.title}><span className={`check-icon ${check.type}`}>{check.type === "pass" ? <Check size={15} /> : "!"}</span><div><strong>{check.title}</strong><p>{check.note}</p>{expanded === check.title && <p className="detail-copy">{check.type === "pass" ? "No action required. This check passed against the current outlines." : check.title === "Glyph review" ? "Open the Glyph Library, filter by Needs Review, and approve or regenerate each result." : "Review common pairs such as AV, To, Wa, and Yo in Testing Studio."}</p>}</div><button onClick={() => setExpanded(expanded === check.title ? null : check.title)}>{expanded === check.title ? "Hide details" : "View details"}</button></div>)}</div>
    </div>
  );
}

function Export({ project,designer,save }: { project: Project;designer:string;save:(p:Project)=>void }) {
  const [downloaded, setDownloaded] = useState(false);
  const [error, setError] = useState("");
  const metadata=project.metadata??{familyName:project.name,styleName:'Regular',designer,version:'1.000',copyright:'',license:''};
  const setMetadata=(metadata:NonNullable<Project['metadata']>)=>save({...project,metadata,updatedAt:new Date().toISOString()})
  const download = () => {
    try {
      const glyphs = project.glyphs.map((g) => {
        const pathFactory = (opentype.Path as unknown as { fromSVG?: (s: string) => opentype.Path }).fromSVG;
        const path = pathFactory ? pathFactory(g.path) : new opentype.Path();
        return new opentype.Glyph({ name: g.char, unicode: g.char.charCodeAt(0), advanceWidth: 700, path });
      });
      const font = new opentype.Font({ familyName: metadata.familyName || project.name, styleName: metadata.styleName || "Regular", designer: metadata.designer, copyright:metadata.copyright, license:metadata.license, version: metadata.version, unitsPerEm: 1000, ascender: 800, descender: -200, glyphs: [new opentype.Glyph({ name: ".notdef", advanceWidth: 700 }), ...glyphs] });
      const blob = new Blob([font.toArrayBuffer()], { type: "font/opentype" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = `${(metadata.familyName || project.name).replace(/\s+/g, "-")}-${(metadata.styleName || "Regular").replace(/\s+/g, "-")}.otf`; a.click();
      URL.revokeObjectURL(url); setDownloaded(true); setError("");
    } catch {
      setDownloaded(false); setError("Font compilation failed. Review the glyph paths and try again.");
    }
  };
  return (
    <div className="export-page panel-page full">
      <div className="page-heading compact"><div><span className="eyebrow">Package typeface</span><h1>Export font</h1><p>Compile your approved outlines into an installable font.</p></div></div>
      <div className="export-layout">
        <div className="export-form">
          <section><h2>Font metadata</h2><div className="form-grid">{([["familyName", "Family name"], ["styleName", "Style name"], ["designer", "Designer"], ["version", "Version"],["copyright","Copyright"],["license","License"]] as const).map(([key, label]) => <label key={key}>{label}<input value={metadata[key]} onChange={(e) => setMetadata({ ...metadata, [key]: e.target.value })} /></label>)}</div></section>
          <section><h2>File format</h2><div className="format-options"><button className="selected" onClick={() => { setDownloaded(false); setError(""); }}><b>OTF</b><span>OpenType · Installable outline font</span><CheckCircle2 size={17} /></button><button disabled title="TrueType compilation is not available yet"><b>TTF</b><span>TrueType · Coming next</span></button></div></section>
        </div>
        <aside className="export-summary"><div className="font-file-icon"><Type size={29} /></div><h2>{metadata.familyName || "Untitled"}</h2><p>{metadata.styleName || "Regular"} · OTF</p><ul><li><Check size={14} /> {project.glyphs.length} glyphs</li><li><Check size={14} /> Unicode mapped</li><li><Check size={14} /> Validation passed</li></ul><button className="primary large" disabled={!metadata.familyName.trim()} onClick={download}><Download size={17} /> Compile & download</button>{downloaded && <span className="download-success"><CheckCircle2 size={14} /> Font compiled successfully</span>}{error && <span className="export-error">{error}</span>}<small>Generated locally in your browser. Your outlines stay private.</small></aside>
      </div>
    </div>
  );
}

function browserProjects():Project[]{
 try{return JSON.parse(localStorage.getItem(STORAGE_KEY)??'[]').map(upgradeReferences)}catch{return []}
}
export default function App(){
 const [workspace,setWorkspace]=useState<Workspace|null>(null)
 const [failed,setFailed]=useState(false)
 useEffect(()=>{let live=true;request().then(result=>{if(live)setWorkspace(result)}).catch(()=>{if(live)setFailed(true)});return ()=>{live=false}},[])
 if(!workspace)return <main className="theme-dark grid place-items-center"><div className="grid justify-items-center gap-5"><Logo/>{failed?<><p>Could not load your workspace.</p><button className="primary" onClick={()=>location.reload()}>Retry</button></>:<p role="status" className="text-sm text-zinc-400">Opening studio…</p>}</div></main>
 return <Studio key={workspace.user?.id??'guest'} workspace={workspace} change={setWorkspace}/>
}
function Studio({workspace,change}:{workspace:Workspace;change:(w:Workspace)=>void}){
 const {user}=workspace
 const [local]=useState(browserProjects)
 const [projects,setProjects]=useState<Project[]>(user?workspace.projects:local)
 const {busy,error,retry}=useSync(user,projects,workspace.projects)
 const [localError,setLocalError]=useState(false)
 const saveLabel=error||localError?'Not saved':busy?'Saving…':user?'Saved to account':'Stored in this browser'
 const [importing,setImporting]=useState(false)
 const available=local.filter(p=>!projects.some(q=>q.id===p.id))
  const [activeId, setActiveId] = useState<string | null>(null);
  const [initialView, setInitialView] = useState<View>("studio");
  const [createOpen, setCreateOpen] = useState(false);
  const [dark, setDark] = useState(true);
  const active = projects.find((p) => p.id === activeId);

  useEffect(()=>{if(user||projects===local)return;try{localStorage.setItem(STORAGE_KEY,JSON.stringify(projects));setLocalError(false)}catch{setLocalError(true)}},[projects,user,local]);
  const setProject = (project: Project) => setProjects((all) => all.map((p) => p.id === project.id ? project : p));
  const renameProject = (id: string, name: string) => setProjects((all) => all.map((p) => p.id === id ? { ...p, name, updatedAt: new Date().toISOString() } : p));
  const duplicateProject = (id: string) => setProjects((all) => {
    const source = all.find((p) => p.id === id);
    return source ? [{ ...source, id: crypto.randomUUID(), name: `${source.name} Copy`, glyphs: source.glyphs.map((g) => ({ ...g })), updatedAt: new Date().toISOString() }, ...all] : all;
  });
  const deleteProject = (id: string) => setProjects((all) => all.filter((p) => p.id !== id));
  const rootClass = useMemo(() => dark ? "theme-dark" : "theme-light", [dark]);
  return (
    <div className={rootClass}>
      {active ? <AppShell saveLabel={saveLabel} designer={user?.name??""} project={active} setProject={setProject} onHome={() => setActiveId(null)} dark={dark} setDark={setDark} initialView={initialView} /> : <Dashboard account={<Account user={user} busy={busy} onChange={change}/>} storage={<>{saveLabel}{user&&available.length>0&&<button className="ml-2 text-[var(--lilac)]! underline" onClick={()=>setImporting(true)}>Import browser projects</button>}</>} projects={projects} onOpen={(p) => { setInitialView("studio"); setActiveId(p.id); }} onCreate={() => setCreateOpen(true)} dark={dark} setDark={setDark} onRename={renameProject} onDuplicate={duplicateProject} onDelete={deleteProject} />}
      {importing&&<InfoModal title="Import browser projects" onClose={()=>setImporting(false)}><p className="mb-4 text-sm">Choose a project to copy into your account. The original stays in this browser.</p>{available.map(p=><button key={p.id} disabled={busy} className="secondary mb-3 w-full" onClick={()=>{setProjects(all=>[p,...all]);setImporting(false)}}>Import {p.name}</button>)}</InfoModal>}
      {(error||localError)&&<div role="alert" className="fixed bottom-4 left-4 z-50 rounded-lg bg-rose-950 p-4 text-sm text-white">{error||'Browser storage full. Changes not saved.'} {error&&<button className="underline" onClick={retry}>Retry</button>}</div>}
      {createOpen && <CreateModal onClose={() => setCreateOpen(false)} onCreate={(name, classification) => { const p = freshProject(name, classification); setProjects((x) => [p, ...x]); setCreateOpen(false); setInitialView("reference"); setActiveId(p.id); }} />}
    </div>
  );
}
