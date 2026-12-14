export type FileLanguage =
  | 'html'
  | 'css'
  | 'scss'
  | 'less'
  | 'javascript'
  | 'typescript'
  | 'json'
  | 'markdown'
  | 'php'
  | 'python'
  | 'xml'
  | 'sql'
  | 'yaml'
  | 'shell'
  | 'bat'
  | 'ini'
  | 'plaintext';

export interface ProjectFile {
  id: string;
  name: string;
  language: FileLanguage;
  content: string;
}

export interface ConsoleEntry {
  id: string;
  level: 'log' | 'info' | 'warn' | 'error';
  message: string;
  timestamp: string;
}

export type SidebarView = 'explorer' | 'search' | 'policy';

export type ViewportMode = 'desktop' | 'tablet' | 'mobile';
