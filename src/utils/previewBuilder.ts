import { ProjectFile } from '../types';

const CONSOLE_BRIDGE_SCRIPT = `
<script>
(function() {
  function serialize(val) {
    if (val === undefined) return 'undefined';
    if (val === null) return 'null';
    if (typeof val === 'string') return val;
    if (val instanceof Error) return val.stack || val.message;
    try {
      return JSON.stringify(val);
    } catch (e) {
      return String(val);
    }
  }
  ['log', 'info', 'warn', 'error'].forEach(function(level) {
    var orig = console[level];
    console[level] = function() {
      var args = Array.prototype.slice.call(arguments).map(serialize);
      try {
        window.parent.postMessage({
          source: 'purecode-preview',
          level: level,
          message: args.join(' ')
        }, '*');
      } catch (e) {}
      if (orig) orig.apply(console, arguments);
    };
  });
  window.addEventListener('error', function(event) {
    try {
      window.parent.postMessage({
        source: 'purecode-preview',
        level: 'error',
        message: (event.message || 'Error') + (event.lineno ? ' (línea ' + event.lineno + ')' : '')
      }, '*');
    } catch (e) {}
  });
  window.addEventListener('unhandledrejection', function(event) {
    try {
      window.parent.postMessage({
        source: 'purecode-preview',
        level: 'error',
        message: 'Unhandled Promise Rejection: ' + serialize(event.reason)
      }, '*');
    } catch (e) {}
  });
})();
</script>
`;

// Resuelve rutas relativas (./, ../) respecto a la carpeta del HTML
function resolvePath(baseDir: string, ref: string): string {
  const parts = ref.startsWith('/') ? [] : baseDir ? baseDir.split('/') : [];
  for (const seg of ref.replace(/^\//, '').split(/[?#]/)[0].split('/')) {
    if (seg === '..') parts.pop();
    else if (seg && seg !== '.') parts.push(seg);
  }
  return parts.join('/');
}

export function buildPreviewHtml(files: ProjectFile[], activeHtmlName?: string): string {
  const htmlFile =
    (activeHtmlName && files.find((f) => f.name === activeHtmlName && f.language === 'html')) ||
    files.find((f) => f.name.toLowerCase() === 'index.html') ||
    files.find((f) => f.name.toLowerCase().endsWith('/index.html')) ||
    files.find((f) => f.language === 'html');

  const cssMap = new Map<string, string>();
  const jsMap = new Map<string, string>();

  for (const file of files) {
    if (file.language === 'css') {
      cssMap.set(file.name, file.content);
    } else if (file.language === 'javascript') {
      jsMap.set(file.name, file.content);
    }
  }

  let html = htmlFile
    ? htmlFile.content
    : '<!DOCTYPE html><html><head><meta charset="UTF-8"></head><body><p style="font-family:sans-serif;padding:20px;color:#94a3b8;">Crea un archivo <code>index.html</code> para ver la vista previa.</p></body></html>';

  const baseDir = htmlFile && htmlFile.name.includes('/')
    ? htmlFile.name.slice(0, htmlFile.name.lastIndexOf('/'))
    : '';

  const injectedCss = new Set<string>();
  const injectedJs = new Set<string>();

  // Replace local <link rel="stylesheet" href="..."> with inline <style>
  html = html.replace(
    /<link\b[^>]*rel=["']stylesheet["'][^>]*href=["']([^"']+)["'][^>]*\/?>/gi,
    (match, href: string) => {
      const cleanName = resolvePath(baseDir, href);
      const css = cssMap.get(cleanName);
      if (css !== undefined) {
        injectedCss.add(cleanName);
        return `<style data-file="${cleanName}">\n${css}\n</style>`;
      }
      return match;
    }
  );

  // Also handle href before rel
  html = html.replace(
    /<link\b[^>]*href=["']([^"']+)["'][^>]*rel=["']stylesheet["'][^>]*\/?>/gi,
    (match, href: string) => {
      const cleanName = resolvePath(baseDir, href);
      const css = cssMap.get(cleanName);
      if (css !== undefined) {
        injectedCss.add(cleanName);
        return `<style data-file="${cleanName}">\n${css}\n</style>`;
      }
      return match;
    }
  );

  // Replace local <script src="..."></script> with inline <script>
  html = html.replace(
    /<script\b[^>]*src=["']([^"']+)["'][^>]*>\s*<\/script>/gi,
    (match, src: string) => {
      const cleanName = resolvePath(baseDir, src);
      const js = jsMap.get(cleanName);
      if (js !== undefined) {
        injectedJs.add(cleanName);
        return `<script data-file="${cleanName}">\n${js}\n</script>`;
      }
      return match;
    }
  );

  // Inject console bridge into <head> or start of document
  if (/<head[^>]*>/i.test(html)) {
    html = html.replace(/<head[^>]*>/i, (m) => `${m}\n${CONSOLE_BRIDGE_SCRIPT}`);
  } else {
    html = `${CONSOLE_BRIDGE_SCRIPT}\n${html}`;
  }

  return html;
}
