// Acceso a carpetas reales del disco mediante la File System Access API
// (Chrome / Edge). Todo ocurre en local: nada sale del equipo.

interface DirHandle {
  kind: 'directory';
  name: string;
  values(): AsyncIterableIterator<DirHandle | FileHandle>;
  getDirectoryHandle(name: string, options?: { create?: boolean }): Promise<DirHandle>;
  getFileHandle(name: string, options?: { create?: boolean }): Promise<FileHandle>;
  removeEntry(name: string, options?: { recursive?: boolean }): Promise<void>;
}

interface FileHandle {
  kind: 'file';
  name: string;
  getFile(): Promise<File>;
  createWritable(): Promise<{ write(data: string): Promise<void>; close(): Promise<void> }>;
}

declare global {
  interface Window {
    showDirectoryPicker?: (options?: { mode?: 'read' | 'readwrite' }) => Promise<DirHandle>;
  }
}

export type DirectoryHandle = DirHandle;

export interface DiskFile {
  path: string;
  content: string;
}

export interface OpenedFolder {
  root: DirHandle;
  files: DiskFile[];
  skipped: number;
}

const IGNORED_DIRS = new Set(['node_modules', '.git', 'vendor', 'dist', '.next', '.cache']);
const BINARY_EXTENSIONS = new Set([
  'png', 'jpg', 'jpeg', 'gif', 'webp', 'ico', 'bmp', 'avif',
  'pdf', 'zip', 'rar', '7z', 'gz', 'tar', 'exe', 'dll', 'so',
  'mp3', 'mp4', 'wav', 'ogg', 'webm', 'mov',
  'woff', 'woff2', 'ttf', 'otf', 'eot',
  'db', 'sqlite', 'lock',
]);
const MAX_FILE_SIZE = 2 * 1024 * 1024;
const MAX_FILES = 2000;

export function isFolderAccessSupported(): boolean {
  return typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function';
}

export async function pickFolder(): Promise<OpenedFolder | null> {
  if (!window.showDirectoryPicker) return null;
  let root: DirHandle;
  try {
    root = await window.showDirectoryPicker({ mode: 'readwrite' });
  } catch {
    return null; // el usuario canceló
  }
  const files: DiskFile[] = [];
  let skipped = 0;

  async function walk(dir: DirHandle, prefix: string) {
    for await (const entry of dir.values()) {
      if (files.length >= MAX_FILES) {
        skipped++;
        continue;
      }
      const path = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.kind === 'directory') {
        if (IGNORED_DIRS.has(entry.name)) continue;
        await walk(entry, path);
        continue;
      }
      const ext = entry.name.includes('.') ? entry.name.split('.').pop()!.toLowerCase() : '';
      if (BINARY_EXTENSIONS.has(ext)) {
        skipped++;
        continue;
      }
      const file = await entry.getFile();
      if (file.size > MAX_FILE_SIZE) {
        skipped++;
        continue;
      }
      files.push({ path, content: await file.text() });
    }
  }

  await walk(root, '');
  files.sort((a, b) => a.path.localeCompare(b.path));
  return { root, files, skipped };
}

async function resolveParent(root: DirHandle, path: string, create: boolean) {
  const parts = path.split('/');
  const fileName = parts.pop()!;
  let dir = root;
  for (const part of parts) {
    dir = await dir.getDirectoryHandle(part, { create });
  }
  return { dir, fileName };
}

export async function writeDiskFile(root: DirHandle, path: string, content: string) {
  const { dir, fileName } = await resolveParent(root, path, true);
  const handle = await dir.getFileHandle(fileName, { create: true });
  const writable = await handle.createWritable();
  await writable.write(content);
  await writable.close();
}

export async function deleteDiskFile(root: DirHandle, path: string) {
  const { dir, fileName } = await resolveParent(root, path, false);
  await dir.removeEntry(fileName);
}
