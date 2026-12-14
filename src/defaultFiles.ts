import { FileLanguage, ProjectFile } from './types';

const EXTENSION_LANGUAGES: Record<string, FileLanguage> = {
  html: 'html',
  htm: 'html',
  css: 'css',
  scss: 'scss',
  less: 'less',
  js: 'javascript',
  mjs: 'javascript',
  cjs: 'javascript',
  jsx: 'javascript',
  ts: 'typescript',
  tsx: 'typescript',
  json: 'json',
  md: 'markdown',
  markdown: 'markdown',
  php: 'php',
  py: 'python',
  xml: 'xml',
  svg: 'xml',
  sql: 'sql',
  yml: 'yaml',
  yaml: 'yaml',
  sh: 'shell',
  bat: 'bat',
  cmd: 'bat',
  ini: 'ini',
  env: 'ini',
};

export function detectLanguage(filename: string): FileLanguage {
  const base = filename.split('/').pop()?.toLowerCase() ?? '';
  const ext = base.includes('.') ? base.split('.').pop() ?? '' : '';
  return EXTENSION_LANGUAGES[ext] ?? 'plaintext';
}

export const DEFAULT_FILES: ProjectFile[] = [
  {
    id: 'file-html',
    name: 'index.html',
    language: 'html',
    content: `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Mi Proyecto</title>
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
  <main class="card">
    <span class="badge">100% Código Manual</span>
    <h1>Hola, PureCode Studio</h1>
    <p>Edita <code>index.html</code>, <code>styles.css</code> o <code>app.js</code> para ver los cambios en tiempo real en la vista previa.</p>
    <div class="counter-box">
      <button id="btn-dec" type="button">-</button>
      <span id="count">0</span>
      <button id="btn-inc" type="button">+</button>
    </div>
  </main>
  <script src="app.js"></script>
</body>
</html>
`,
  },
  {
    id: 'file-css',
    name: 'styles.css',
    language: 'css',
    content: `* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

body {
  min-height: 100vh;
  display: grid;
  place-items: center;
  font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
  background: linear-gradient(135deg, #0f172a, #1e293b);
  color: #f8fafc;
  padding: 24px;
}

.card {
  max-width: 440px;
  width: 100%;
  background: rgba(30, 41, 59, 0.9);
  border: 1px solid rgba(148, 163, 184, 0.2);
  border-radius: 16px;
  padding: 32px;
  text-align: center;
  box-shadow: 0 20px 45px rgba(0, 0, 0, 0.35);
}

.badge {
  display: inline-block;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: #38bdf8;
  background: rgba(56, 189, 248, 0.12);
  border: 1px solid rgba(56, 189, 248, 0.3);
  padding: 4px 10px;
  border-radius: 999px;
  margin-bottom: 16px;
}

h1 {
  font-size: 1.75rem;
  margin-bottom: 12px;
}

p {
  color: #cbd5e1;
  line-height: 1.6;
  margin-bottom: 24px;
}

code {
  background: rgba(15, 23, 42, 0.7);
  padding: 2px 6px;
  border-radius: 4px;
  color: #7dd3fc;
  font-size: 0.9em;
}

.counter-box {
  display: inline-flex;
  align-items: center;
  gap: 16px;
  background: #0f172a;
  padding: 8px 14px;
  border-radius: 12px;
  border: 1px solid rgba(148, 163, 184, 0.2);
}

button {
  width: 36px;
  height: 36px;
  border: none;
  border-radius: 8px;
  background: #0284c7;
  color: white;
  font-size: 1.25rem;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.15s ease;
}

button:hover {
  background: #0369a1;
}

#count {
  min-width: 32px;
  font-size: 1.35rem;
  font-weight: 700;
}
`,
  },
  {
    id: 'file-js',
    name: 'app.js',
    language: 'javascript',
    content: `const countEl = document.getElementById('count');
const incBtn = document.getElementById('btn-inc');
const decBtn = document.getElementById('btn-dec');

let count = 0;

function render() {
  countEl.textContent = String(count);
  console.log('Contador actualizado:', count);
}

incBtn.addEventListener('click', () => {
  count += 1;
  render();
});

decBtn.addEventListener('click', () => {
  count -= 1;
  render();
});

console.info('Vista previa iniciada correctamente.');
`,
  },
  {
    id: 'file-md',
    name: 'LEEME.md',
    language: 'markdown',
    content: `# PureCode Studio

Entorno de desarrollo estilo Visual Studio Code diseñado para programar **sin IA** y **sin plugins**.

## Restricciones activas
- Sin tienda ni instalación de extensiones.
- Sin autocompletado por inteligencia artificial.
- Sin chat ni asistentes externos.
- Política CSP local sin conexiones a APIs de IA.
`,
  },
];
