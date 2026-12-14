import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  FilePlus,
  FolderOpen,
  FolderClosed,
  ListCollapse,
  RefreshCw,
  Trash2,
  FileText,
  FileCode,
  FileJson,
  FileType,
  Save,
} from 'lucide-react';
import { ProjectFile } from '../types';

interface TreeFolder {
  name: string;
  path: string;
  folders: TreeFolder[];
  files: ProjectFile[];
}

function buildTree(files: ProjectFile[]): TreeFolder {
  const root: TreeFolder = { name: '', path: '', folders: [], files: [] };
  for (const file of files) {
    const parts = file.name.split('/');
    let node = root;
    for (let i = 0; i < parts.length - 1; i++) {
      const path = parts.slice(0, i + 1).join('/');
      let child = node.folders.find((f) => f.name === parts[i]);
      if (!child) {
        child = { name: parts[i], path, folders: [], files: [] };
        node.folders.push(child);
      }
      node = child;
    }
    node.files.push(file);
  }
  const sort = (n: TreeFolder) => {
    n.folders.sort((a, b) => a.name.localeCompare(b.name));
    n.files.sort((a, b) => a.name.localeCompare(b.name));
    n.folders.forEach(sort);
  };
  sort(root);
  return root;
}

function baseName(path: string) {
  return path.split('/').pop() ?? path;
}

function FileIcon({ file }: { file: ProjectFile }) {
  const color: Record<string, string> = {
    html: '#e44d26',
    css: '#42a5f5',
    scss: '#cd6799',
    less: '#1d365d',
    javascript: '#f1e05a',
    typescript: '#3178c6',
    json: '#cbcb41',
    markdown: '#519aba',
    php: '#8892bf',
    python: '#3572a5',
  };
  const c = color[file.language] ?? '#8b8b8b';
  if (file.language === 'json') return <FileJson size={15} color={c} />;
  if (file.language === 'markdown' || file.language === 'plaintext')
    return <FileText size={15} color={c} />;
  if (file.language === 'css' || file.language === 'scss' || file.language === 'less')
    return <FileType size={15} color={c} />;
  return <FileCode size={15} color={c} />;
}

interface FileExplorerProps {
  rootName: string;
  isDiskFolder: boolean;
  folderSupported: boolean;
  files: ProjectFile[];
  activeFileId?: string;
  dirtyIds: Set<string>;
  onOpenFile: (id: string) => void;
  onCreateFile: (path: string) => void;
  onDeleteFile: (id: string) => void;
  onOpenFolder: () => void;
  onReloadFolder: () => void;
  onCloseFolder: () => void;
  onSaveAll: () => void;
}

export function FileExplorer({
  rootName,
  isDiskFolder,
  folderSupported,
  files,
  activeFileId,
  dirtyIds,
  onOpenFile,
  onCreateFile,
  onDeleteFile,
  onOpenFolder,
  onReloadFolder,
  onCloseFolder,
  onSaveAll,
}: FileExplorerProps) {
  const tree = useMemo(() => buildTree(files), [files]);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [rootOpen, setRootOpen] = useState(true);
  // Carpeta donde se está creando un archivo nuevo ('' = raíz), o null si no se está creando
  const [creatingIn, setCreatingIn] = useState<string | null>(null);
  const [newName, setNewName] = useState('');

  const toggle = (path: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });

  const startCreate = (folderPath: string) => {
    setRootOpen(true);
    if (folderPath) {
      setCollapsed((prev) => {
        const next = new Set(prev);
        next.delete(folderPath);
        return next;
      });
    }
    setNewName('');
    setCreatingIn(folderPath);
  };

  const submitCreate = () => {
    const trimmed = newName.trim().replace(/^\/+|\/+$/g, '');
    if (trimmed && creatingIn !== null) {
      onCreateFile(creatingIn ? `${creatingIn}/${trimmed}` : trimmed);
    }
    setCreatingIn(null);
    setNewName('');
  };

  const renderNewInput = (depth: number) => (
    <form
      className="explorer-row explorer-new"
      style={{ paddingLeft: 8 + depth * 12 }}
      onSubmit={(e) => {
        e.preventDefault();
        submitCreate();
      }}
    >
      <FilePlus size={14} />
      <input
        autoFocus
        value={newName}
        placeholder="nombre.js o carpeta/nombre.js"
        onChange={(e) => setNewName(e.target.value)}
        onBlur={submitCreate}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            setCreatingIn(null);
            setNewName('');
          }
        }}
      />
    </form>
  );

  const renderFolder = (folder: TreeFolder, depth: number) => (
    <div key={folder.path || '__root'}>
      {folder.folders.map((sub) => {
        const isOpen = !collapsed.has(sub.path);
        return (
          <div key={sub.path}>
            <div
              className="explorer-row folder"
              style={{ paddingLeft: 8 + depth * 12 }}
              onClick={() => toggle(sub.path)}
              title={sub.path}
            >
              {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              {isOpen ? (
                <FolderOpen size={15} color="#dcb67a" />
              ) : (
                <FolderClosed size={15} color="#dcb67a" />
              )}
              <span className="explorer-label">{sub.name}</span>
              <span className="explorer-row-actions">
                <button
                  type="button"
                  title={`Nuevo archivo en ${sub.name}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    startCreate(sub.path);
                  }}
                >
                  <FilePlus size={13} />
                </button>
              </span>
            </div>
            {isOpen && (
              <>
                {creatingIn === sub.path && renderNewInput(depth + 1)}
                {renderFolder(sub, depth + 1)}
              </>
            )}
          </div>
        );
      })}
      {folder.files.map((file) => (
        <div
          key={file.id}
          className={`explorer-row file ${file.id === activeFileId ? 'active' : ''}`}
          style={{ paddingLeft: 8 + depth * 12 + 14 }}
          onClick={() => onOpenFile(file.id)}
          title={file.name}
        >
          <FileIcon file={file} />
          <span className="explorer-label">{baseName(file.name)}</span>
          {dirtyIds.has(file.id) && <span className="dirty-dot" title="Cambios sin guardar" />}
          <span className="explorer-row-actions">
            <button
              type="button"
              title={`Eliminar ${file.name}`}
              onClick={(e) => {
                e.stopPropagation();
                onDeleteFile(file.id);
              }}
            >
              <Trash2 size={13} />
            </button>
          </span>
        </div>
      ))}
    </div>
  );

  return (
    <aside className="explorer">
      <div className="explorer-header">
        <span>EXPLORADOR</span>
        <div className="explorer-header-actions">
          <button type="button" title="Nuevo archivo" onClick={() => startCreate('')}>
            <FilePlus size={15} />
          </button>
          {folderSupported && (
            <button type="button" title="Abrir carpeta del disco" onClick={onOpenFolder}>
              <FolderOpen size={15} />
            </button>
          )}
          {isDiskFolder && (
            <>
              <button type="button" title="Guardar todo en el disco" onClick={onSaveAll}>
                <Save size={15} />
              </button>
              <button type="button" title="Volver a leer la carpeta" onClick={onReloadFolder}>
                <RefreshCw size={14} />
              </button>
            </>
          )}
          <button type="button" title="Contraer carpetas" onClick={() => {
            const all = new Set<string>();
            const walk = (n: TreeFolder) => n.folders.forEach((f) => { all.add(f.path); walk(f); });
            walk(tree);
            setCollapsed(all);
          }}>
            <ListCollapse size={15} />
          </button>
        </div>
      </div>

      <div className="explorer-root" onClick={() => setRootOpen((v) => !v)}>
        {rootOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
        <span>{rootName.toUpperCase()}</span>
        {isDiskFolder && (
          <button
            type="button"
            className="explorer-close-folder"
            title="Cerrar carpeta y volver al proyecto local"
            onClick={(e) => {
              e.stopPropagation();
              onCloseFolder();
            }}
          >
            ×
          </button>
        )}
      </div>

      {rootOpen && (
        <div className="explorer-tree">
          {creatingIn === '' && renderNewInput(0)}
          {renderFolder(tree, 0)}
          {files.length === 0 && creatingIn === null && (
            <div className="explorer-empty">La carpeta no tiene archivos de texto.</div>
          )}
        </div>
      )}

      {!isDiskFolder && folderSupported && (
        <div className="explorer-footer">
          <button type="button" className="explorer-open-btn" onClick={onOpenFolder}>
            <FolderOpen size={14} />
            Abrir carpeta…
          </button>
          <p>Abre una carpeta de tu PC para ver y editar sus archivos.</p>
        </div>
      )}
    </aside>
  );
}
