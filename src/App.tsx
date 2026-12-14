import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Code2,
  ShieldCheck,
  Sparkles,
  Plus,
  X,
  RotateCcw,
  PanelRightClose,
  PanelRightOpen,
  Files,
} from 'lucide-react';
import { DEFAULT_FILES, detectLanguage } from './defaultFiles';
import { ConsoleEntry, ProjectFile, ViewportMode } from './types';
import { MonacoEditorPane } from './components/MonacoEditorPane';
import { PreviewPane } from './components/PreviewPane';
import { FileExplorer } from './components/FileExplorer';
import {
  DirectoryHandle,
  deleteDiskFile,
  isFolderAccessSupported,
  pickFolder,
  writeDiskFile,
} from './utils/fileSystem';

const STORAGE_KEY = 'purecode-studio-files-v1';

function loadInitialFiles(): ProjectFile[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ProjectFile[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Ignorar errores de almacenamiento local
  }
  return DEFAULT_FILES.filter((f) => f.name !== 'LEEME.md');
}

export default function App() {
  const [files, setFiles] = useState<ProjectFile[]>(loadInitialFiles);
  const [activeFileId, setActiveFileId] = useState<string>(() => loadInitialFiles()[0]?.id ?? '');
  const [openTabIds, setOpenTabIds] = useState<string[]>(() => loadInitialFiles().map((f) => f.id));
  const [showExplorer, setShowExplorer] = useState(true);
  // Carpeta real del disco abierta (null = proyecto local guardado en el navegador)
  const [diskRoot, setDiskRoot] = useState<DirectoryHandle | null>(null);
  // Contenido guardado en disco por archivo, para saber qué tiene cambios sin guardar
  const [savedContents, setSavedContents] = useState<Record<string, string>>({});
  const folderSupported = isFolderAccessSupported();
  const [showPreview, setShowPreview] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [previewVersion, setPreviewVersion] = useState(1);
  const [viewport, setViewport] = useState<ViewportMode>('desktop');
  const [showConsole, setShowConsole] = useState(false);
  const [consoleEntries, setConsoleEntries] = useState<ConsoleEntry[]>([]);
  const [cursor, setCursor] = useState({ line: 1, column: 1 });
  const [splitPercent, setSplitPercent] = useState(50);
  const [autocompleteEnabled, setAutocompleteEnabled] = useState(true);
  const [isAddingFile, setIsAddingFile] = useState(false);
  const [newFileName, setNewFileName] = useState('');

  const workspaceRef = useRef<HTMLDivElement | null>(null);
  const isDraggingRef = useRef(false);

  const openTabs = openTabIds
    .map((id) => files.find((f) => f.id === id))
    .filter((f): f is ProjectFile => Boolean(f));
  const activeFile = openTabs.find((f) => f.id === activeFileId) ?? openTabs[0];

  const dirtyIds = new Set(
    diskRoot ? files.filter((f) => savedContents[f.id] !== f.content).map((f) => f.id) : []
  );

  // Guardar archivos localmente (solo el proyecto local; la carpeta del disco se guarda con Ctrl+S)
  useEffect(() => {
    if (diskRoot) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(files));
    } catch {
      // Ignorar si localStorage está lleno
    }
  }, [files, diskRoot]);

  const saveFileToDisk = useCallback(
    async (file: ProjectFile) => {
      if (!diskRoot) return;
      try {
        await writeDiskFile(diskRoot, file.name, file.content);
        setSavedContents((prev) => ({ ...prev, [file.id]: file.content }));
      } catch (err) {
        alert(`No se pudo guardar ${file.name}: ${(err as Error).message}`);
      }
    },
    [diskRoot]
  );

  const saveRef = useRef<() => void>(() => {});
  saveRef.current = () => {
    if (diskRoot && activeFile) void saveFileToDisk(activeFile);
  };

  const openFile = (id: string) => {
    setOpenTabIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    setActiveFileId(id);
  };

  const closeTab = (id: string) => {
    setOpenTabIds((prev) => {
      const idx = prev.indexOf(id);
      const next = prev.filter((t) => t !== id);
      if (id === activeFile?.id) {
        setActiveFileId(next[Math.min(idx, next.length - 1)] ?? '');
      }
      return next;
    });
  };

  const loadFolder = async () => {
    const opened = await pickFolder();
    if (!opened) return;
    const loaded: ProjectFile[] = opened.files.map((f, i) => ({
      id: `disk-${i}-${f.path}`,
      name: f.path,
      language: detectLanguage(f.path),
      content: f.content,
    }));
    setDiskRoot(opened.root);
    setFiles(loaded);
    setSavedContents(Object.fromEntries(loaded.map((f) => [f.id, f.content])));
    const first =
      loaded.find((f) => f.name.toLowerCase() === 'index.html') ??
      loaded.find((f) => !f.name.includes('/')) ??
      loaded[0];
    setOpenTabIds(first ? [first.id] : []);
    setActiveFileId(first?.id ?? '');
    setShowExplorer(true);
    setPreviewVersion((v) => v + 1);
    if (opened.skipped > 0) {
      console.info(`Se omitieron ${opened.skipped} archivos binarios o muy grandes.`);
    }
  };

  const reloadFolder = async () => {
    if (!diskRoot) return;
    if (dirtyIds.size > 0 && !confirm('Hay cambios sin guardar. ¿Volver a leer la carpeta y descartarlos?')) {
      return;
    }
    await loadFolder();
  };

  const closeFolder = () => {
    if (dirtyIds.size > 0 && !confirm('Hay cambios sin guardar. ¿Cerrar la carpeta igualmente?')) {
      return;
    }
    const local = loadInitialFiles();
    setDiskRoot(null);
    setSavedContents({});
    setFiles(local);
    setOpenTabIds(local.map((f) => f.id));
    setActiveFileId(local[0]?.id ?? '');
    setPreviewVersion((v) => v + 1);
  };

  const saveAll = async () => {
    for (const file of files) {
      if (dirtyIds.has(file.id)) await saveFileToDisk(file);
    }
  };

  // Escuchar logs de consola desde el iframe de vista previa
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data && event.data.source === 'purecode-preview') {
        const now = new Date();
        const timestamp = now.toLocaleTimeString('es-ES', {
          hour12: false,
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        });
        setConsoleEntries((prev) => [
          ...prev.slice(-99),
          {
            id: `${Date.now()}-${Math.random()}`,
            level: event.data.level || 'log',
            message: String(event.data.message ?? ''),
            timestamp,
          },
        ]);
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  // Atajo Ctrl+S para actualizar vista previa
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        saveRef.current();
        setPreviewVersion((v) => v + 1);
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setShowExplorer((v) => !v);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Redimensionar divisor entre editor y vista previa
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDraggingRef.current || !workspaceRef.current) return;
      const rect = workspaceRef.current.getBoundingClientRect();
      const pct = ((e.clientX - rect.left) / rect.width) * 100;
      setSplitPercent(Math.min(80, Math.max(20, pct)));
    };
    const handleMouseUp = () => {
      isDraggingRef.current = false;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, []);

  const handleCodeChange = useCallback(
    (fileId: string, newContent: string) => {
      setFiles((prev) =>
        prev.map((f) => (f.id === fileId ? { ...f, content: newContent } : f))
      );
      if (autoRefresh) {
        setPreviewVersion((v) => v + 1);
      }
    },
    [autoRefresh]
  );

  const createFile = (rawName: string) => {
    const trimmed = rawName.trim().replace(/\\/g, '/').replace(/^\/+/, '');
    if (!trimmed) return;

    const existing = files.find((f) => f.name.toLowerCase() === trimmed.toLowerCase());
    if (existing) {
      openFile(existing.id);
      return;
    }

    const created: ProjectFile = {
      id: `file-${Date.now()}`,
      name: trimmed,
      language: detectLanguage(trimmed),
      content: '',
    };
    setFiles((prev) => [...prev, created]);
    openFile(created.id);
    if (diskRoot) void saveFileToDisk(created);
  };

  const handleCreateFile = (e: React.FormEvent) => {
    e.preventDefault();
    createFile(newFileName);
    setIsAddingFile(false);
    setNewFileName('');
  };

  const handleDeleteFile = async (id: string) => {
    const file = files.find((f) => f.id === id);
    if (!file) return;
    if (diskRoot) {
      if (!confirm(`¿Eliminar "${file.name}" del disco? Esta acción no se puede deshacer.`)) return;
      try {
        await deleteDiskFile(diskRoot, file.name);
      } catch (err) {
        alert(`No se pudo eliminar ${file.name}: ${(err as Error).message}`);
        return;
      }
    } else if (!confirm(`¿Eliminar "${file.name}"?`)) {
      return;
    }
    closeTab(id);
    setFiles((prev) => prev.filter((f) => f.id !== id));
  };

  const handleReset = () => {
    if (diskRoot) {
      void reloadFolder();
      return;
    }
    const initial = DEFAULT_FILES.filter((f) => f.name !== 'LEEME.md');
    setFiles(initial);
    setOpenTabIds(initial.map((f) => f.id));
    setActiveFileId(initial[0].id);
    setConsoleEntries([]);
    setPreviewVersion((v) => v + 1);
  };

  const activeHtmlName =
    activeFile?.language === 'html' ? activeFile.name : undefined;

  return (
    <div className="ide-shell">
      <header className="topbar">
        <div className="topbar-left">
          <Code2 size={18} className="brand-icon" />
          <span className="brand-title">PureCode Studio</span>
          <span
            className="policy-pill"
            title="Editor sin tienda de plugins, sin extensiones y sin asistentes de IA"
          >
            <ShieldCheck size={13} />
            Sin IA · Sin Plugins
          </span>
        </div>

        <div className="topbar-right">
          <button
            type="button"
            className={`topbar-btn ${autocompleteEnabled ? 'active' : ''}`}
            onClick={() => setAutocompleteEnabled((v) => !v)}
            title="Activar o desactivar autocompletado IntelliSense y snippets locales (sin IA)"
          >
            <Sparkles size={14} />
            <span>Autocompletar</span>
          </button>
          <button
            type="button"
            className="topbar-btn"
            onClick={handleReset}
            title="Restaurar archivos iniciales"
          >
            <RotateCcw size={14} />
            <span>Restaurar</span>
          </button>
          <button
            type="button"
            className={`topbar-btn ${showPreview ? 'active' : ''}`}
            onClick={() => setShowPreview((v) => !v)}
            title="Mostrar u ocultar vista previa"
          >
            {showPreview ? <PanelRightClose size={14} /> : <PanelRightOpen size={14} />}
            <span>Vista Previa</span>
          </button>
        </div>
      </header>

      <main className="workspace">
        <nav className="activity-bar">
          <button
            type="button"
            className={`activity-btn ${showExplorer ? 'active' : ''}`}
            title="Explorador (Ctrl+B)"
            onClick={() => setShowExplorer((v) => !v)}
          >
            <Files size={22} />
          </button>
        </nav>

        {showExplorer && (
          <FileExplorer
            rootName={diskRoot ? diskRoot.name : 'Proyecto local'}
            isDiskFolder={Boolean(diskRoot)}
            folderSupported={folderSupported}
            files={files}
            activeFileId={activeFile?.id}
            dirtyIds={dirtyIds}
            onOpenFile={openFile}
            onCreateFile={createFile}
            onDeleteFile={handleDeleteFile}
            onOpenFolder={loadFolder}
            onReloadFolder={reloadFolder}
            onCloseFolder={closeFolder}
            onSaveAll={saveAll}
          />
        )}

        <div className="editor-preview-area" ref={workspaceRef}>
        <section
          className="editor-pane"
          style={{ width: showPreview ? `${splitPercent}%` : '100%' }}
        >
          <div className="tabs-bar">
            {openTabs.map((file) => (
              <div
                key={file.id}
                className={`tab-item ${file.id === activeFile?.id ? 'active' : ''}`}
                onClick={() => setActiveFileId(file.id)}
                title={file.name}
              >
                <span>{file.name.split('/').pop()}</span>
                {dirtyIds.has(file.id) && <span className="dirty-dot" />}
                <button
                  type="button"
                  className="tab-close"
                  title={`Cerrar ${file.name}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    closeTab(file.id);
                  }}
                >
                  <X size={12} />
                </button>
              </div>
            ))}

            {isAddingFile ? (
              <form className="tab-new-form" onSubmit={handleCreateFile}>
                <input
                  type="text"
                  autoFocus
                  placeholder="archivo.js"
                  value={newFileName}
                  onChange={(e) => setNewFileName(e.target.value)}
                  onBlur={() => {
                    if (!newFileName.trim()) setIsAddingFile(false);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      setIsAddingFile(false);
                      setNewFileName('');
                    }
                  }}
                />
              </form>
            ) : (
              <button
                type="button"
                className="tab-add-btn"
                title="Nuevo archivo"
                onClick={() => setIsAddingFile(true)}
              >
                <Plus size={14} />
              </button>
            )}
          </div>

          <div className="editor-area">
            {activeFile ? (
              <MonacoEditorPane
                file={activeFile}
                autocompleteEnabled={autocompleteEnabled}
                onChange={handleCodeChange}
                onCursorChange={(line, column) => setCursor({ line, column })}
              />
            ) : (
              <div className="editor-empty">
                <div className="editor-empty-card">
                  <h2>PureCode Studio</h2>
                  <p>Abre un archivo desde el explorador de la izquierda.</p>
                  <p className="muted">Ctrl+B muestra u oculta el explorador · Ctrl+S guarda</p>
                </div>
              </div>
            )}
          </div>
        </section>

        {showPreview && (
          <>
            <div
              className="split-resizer"
              onMouseDown={() => {
                isDraggingRef.current = true;
                document.body.style.cursor = 'col-resize';
                document.body.style.userSelect = 'none';
              }}
            />
            <div
              className="preview-container"
              style={{ width: `${100 - splitPercent}%` }}
            >
              <PreviewPane
                files={files}
                activeHtmlName={activeHtmlName}
                previewVersion={previewVersion}
                autoRefresh={autoRefresh}
                viewport={viewport}
                showConsole={showConsole}
                consoleEntries={consoleEntries}
                onToggleAutoRefresh={() => setAutoRefresh((v) => !v)}
                onManualRefresh={() => setPreviewVersion((v) => v + 1)}
                onChangeViewport={setViewport}
                onToggleConsole={() => setShowConsole((v) => !v)}
                onClearConsole={() => setConsoleEntries([])}
              />
            </div>
          </>
        )}
        </div>
      </main>

      <footer className="statusbar">
        <div className="statusbar-left">
          <span>Sin IA · Sin Plugins</span>
          {diskRoot && (
            <span title="Carpeta abierta del disco">
              Carpeta: {diskRoot.name}
              {dirtyIds.size > 0 ? ` · ${dirtyIds.size} sin guardar` : ''}
            </span>
          )}
        </div>
        <div className="statusbar-right">
          <span>
            Ln {cursor.line}, Col {cursor.column}
          </span>
          <span>{activeFile?.language.toUpperCase() ?? 'TEXT'}</span>
          <span>UTF-8</span>
        </div>
      </footer>
    </div>
  );
}
