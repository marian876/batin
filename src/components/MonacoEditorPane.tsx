import { useEffect, useRef } from 'react';
import * as monaco from 'monaco-editor';
import editorWorker from 'monaco-editor/esm/vs/editor/editor.worker?worker';
import jsonWorker from 'monaco-editor/esm/vs/language/json/json.worker?worker';
import cssWorker from 'monaco-editor/esm/vs/language/css/css.worker?worker';
import htmlWorker from 'monaco-editor/esm/vs/language/html/html.worker?worker';
import tsWorker from 'monaco-editor/esm/vs/language/typescript/ts.worker?worker';
import { ProjectFile } from '../types';

// Configurar workers de Monaco 100% locales (sin CDN ni extensiones externas)
if (!self.MonacoEnvironment) {
  self.MonacoEnvironment = {
    getWorker(_workerId: string, label: string) {
      if (label === 'json') return new jsonWorker();
      if (label === 'css' || label === 'scss' || label === 'less') return new cssWorker();
      if (label === 'html' || label === 'handlebars' || label === 'razor') return new htmlWorker();
      if (label === 'typescript' || label === 'javascript') return new tsWorker();
      return new editorWorker();
    },
  };
}

const VOID_HTML_TAGS = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input',
  'link', 'meta', 'param', 'source', 'track', 'wbr',
]);

const HTML_TAGS: Array<{ tag: string; snippet?: string; doc?: string }> = [
  { tag: 'h1', doc: 'Encabezado nivel 1' },
  { tag: 'h2', doc: 'Encabezado nivel 2' },
  { tag: 'h3', doc: 'Encabezado nivel 3' },
  { tag: 'h4', doc: 'Encabezado nivel 4' },
  { tag: 'h5', doc: 'Encabezado nivel 5' },
  { tag: 'h6', doc: 'Encabezado nivel 6' },
  { tag: 'p', doc: 'Párrafo' },
  { tag: 'div', doc: 'Contenedor genérico' },
  { tag: 'span', doc: 'Contenedor en línea' },
  { tag: 'a', snippet: '<a href="${1:#}">${0}</a>', doc: 'Enlace' },
  { tag: 'img', snippet: '<img src="${1:imagen.jpg}" alt="${2:descripción}" />', doc: 'Imagen' },
  { tag: 'button', snippet: '<button type="${1:button}">${0}</button>', doc: 'Botón' },
  { tag: 'input', snippet: '<input type="${1:text}" placeholder="${2:}" />', doc: 'Campo de entrada' },
  { tag: 'textarea', snippet: '<textarea rows="${1:4}" cols="${2:30}">${0}</textarea>', doc: 'Área de texto' },
  { tag: 'label', snippet: '<label for="${1:id}">${0}</label>', doc: 'Etiqueta de formulario' },
  { tag: 'form', snippet: '<form action="${1:#}">\n  ${0}\n</form>', doc: 'Formulario' },
  { tag: 'select', snippet: '<select name="${1:nombre}">\n  <option value="${2:1}">${3:Opción 1}</option>\n</select>', doc: 'Lista desplegable' },
  { tag: 'option', snippet: '<option value="${1:valor}">${0}</option>', doc: 'Opción de select' },
  { tag: 'ul', snippet: '<ul>\n  <li>${0}</li>\n</ul>', doc: 'Lista desordenada' },
  { tag: 'ol', snippet: '<ol>\n  <li>${0}</li>\n</ol>', doc: 'Lista ordenada' },
  { tag: 'li', doc: 'Elemento de lista' },
  { tag: 'header', doc: 'Cabecera' },
  { tag: 'nav', doc: 'Navegación' },
  { tag: 'main', doc: 'Contenido principal' },
  { tag: 'section', doc: 'Sección' },
  { tag: 'article', doc: 'Artículo' },
  { tag: 'aside', doc: 'Barra lateral' },
  { tag: 'footer', doc: 'Pie de página' },
  { tag: 'table', snippet: '<table>\n  <tr>\n    <th>${1:Columna}</th>\n  </tr>\n  <tr>\n    <td>${0:Dato}</td>\n  </tr>\n</table>', doc: 'Tabla' },
  { tag: 'thead', doc: 'Cabecera de tabla' },
  { tag: 'tbody', doc: 'Cuerpo de tabla' },
  { tag: 'tr', doc: 'Fila de tabla' },
  { tag: 'th', doc: 'Celda de encabezado' },
  { tag: 'td', doc: 'Celda de tabla' },
  { tag: 'strong', doc: 'Texto en negrita (importante)' },
  { tag: 'em', doc: 'Texto con énfasis' },
  { tag: 'code', doc: 'Código en línea' },
  { tag: 'pre', doc: 'Texto preformateado' },
  { tag: 'br', snippet: '<br />', doc: 'Salto de línea' },
  { tag: 'hr', snippet: '<hr />', doc: 'Línea divisoria' },
  { tag: 'video', snippet: '<video src="${1:}" controls></video>', doc: 'Reproductor de video' },
  { tag: 'audio', snippet: '<audio src="${1:}" controls></audio>', doc: 'Reproductor de audio' },
  { tag: 'iframe', snippet: '<iframe src="${1:}" title="${2:}"></iframe>', doc: 'Marco embebido' },
  { tag: 'canvas', doc: 'Lienzo para gráficos' },
  { tag: 'style', snippet: '<style>\n  ${0}\n</style>', doc: 'Estilos CSS internos' },
  { tag: 'script', snippet: '<script>\n  ${0}\n</script>', doc: 'Script JavaScript interno' },
];

let snippetsRegistered = false;

function registerLocalSnippets() {
  if (snippetsRegistered) return;
  snippetsRegistered = true;

  // Snippets y etiquetas tipo Emmet para HTML
  monaco.languages.registerCompletionItemProvider('html', {
    triggerCharacters: ['.', '#'],
    provideCompletionItems: (model, position) => {
      const lineContent = model.getLineContent(position.lineNumber);
      const textUntilPos = lineContent.slice(0, position.column - 1);

      // No duplicar si el usuario ya escribió '<' justo antes (ej: <h1)
      const emmetMatch = textUntilPos.match(/(?:^|[\s>])([a-zA-Z][a-zA-Z0-9-]*)([.#][a-zA-Z0-9_-]+)*$/);
      const word = model.getWordUntilPosition(position);

      const defaultRange = {
        startLineNumber: position.lineNumber,
        endLineNumber: position.lineNumber,
        startColumn: word.startColumn,
        endColumn: word.endColumn,
      };

      const suggestions: monaco.languages.CompletionItem[] = [
        {
          label: '!',
          kind: monaco.languages.CompletionItemKind.Snippet,
          documentation: 'Plantilla básica HTML5',
          insertText: [
            '<!DOCTYPE html>',
            '<html lang="es">',
            '<head>',
            '  <meta charset="UTF-8" />',
            '  <meta name="viewport" content="width=device-width, initial-scale=1.0" />',
            '  <title>${1:Documento}</title>',
            '</head>',
            '<body>',
            '  ${0}',
            '</body>',
            '</html>',
          ].join('\n'),
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          range: defaultRange,
        },
        {
          label: 'html5',
          kind: monaco.languages.CompletionItemKind.Snippet,
          documentation: 'Plantilla básica HTML5',
          insertText: [
            '<!DOCTYPE html>',
            '<html lang="es">',
            '<head>',
            '  <meta charset="UTF-8" />',
            '  <meta name="viewport" content="width=device-width, initial-scale=1.0" />',
            '  <title>${1:Documento}</title>',
            '</head>',
            '<body>',
            '  ${0}',
            '</body>',
            '</html>',
          ].join('\n'),
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          range: defaultRange,
        },
        {
          label: 'link:css',
          kind: monaco.languages.CompletionItemKind.Snippet,
          documentation: 'Enlazar hoja de estilos CSS',
          insertText: '<link rel="stylesheet" href="${1:styles.css}" />',
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          range: defaultRange,
        },
        {
          label: 'script:src',
          kind: monaco.languages.CompletionItemKind.Snippet,
          documentation: 'Enlazar archivo JavaScript',
          insertText: '<script src="${1:app.js}"></script>',
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          range: defaultRange,
        },
      ];

      // Soporte para abreviaciones Emmet simples como div.card o h1#titulo
      if (emmetMatch && (textUntilPos.includes('.') || textUntilPos.includes('#'))) {
        const fullExpr = emmetMatch[0].trimStart().replace(/^>/, '');
        const tagPartMatch = fullExpr.match(/^([a-zA-Z][a-zA-Z0-9-]*)/);
        if (tagPartMatch) {
          const tagName = tagPartMatch[1];
          const rest = fullExpr.slice(tagName.length);
          const classes: string[] = [];
          let idAttr = '';
          const tokens = rest.match(/[.#][a-zA-Z0-9_-]+/g) || [];
          for (const tok of tokens) {
            if (tok.startsWith('.')) classes.push(tok.slice(1));
            else if (tok.startsWith('#')) idAttr = tok.slice(1);
          }
          if (classes.length > 0 || idAttr) {
            const attrs = [
              idAttr ? ` id="${idAttr}"` : '',
              classes.length > 0 ? ` class="${classes.join(' ')}"` : '',
            ].join('');
            const emmetRange = {
              startLineNumber: position.lineNumber,
              endLineNumber: position.lineNumber,
              startColumn: position.column - fullExpr.length,
              endColumn: position.column,
            };
            const expanded = VOID_HTML_TAGS.has(tagName.toLowerCase())
              ? `<${tagName}${attrs} />`
              : `<${tagName}${attrs}>\${0}</${tagName}>`;
            suggestions.unshift({
              label: fullExpr,
              kind: monaco.languages.CompletionItemKind.Snippet,
              documentation: `Emmet: ${expanded.replace('${0}', '')}`,
              insertText: expanded,
              insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
              range: emmetRange,
            });
          }
        }
      }

      // Etiquetas HTML estándar (h1, h2, p, div, span, etc.) cuando no hay '<' antes
      const charBeforeWord = lineContent[word.startColumn - 2];
      if (charBeforeWord !== '<' && charBeforeWord !== '/') {
        for (const item of HTML_TAGS) {
          const insertText = item.snippet ?? `<${item.tag}>\${0}</${item.tag}>`;
          suggestions.push({
            label: item.tag,
            kind: monaco.languages.CompletionItemKind.Snippet,
            documentation: `${item.doc ?? 'Etiqueta HTML'} — <${item.tag}>...</${item.tag}>`,
            insertText,
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            range: defaultRange,
          });
        }
      }

      return { suggestions };
    },
  });

  // Snippets para CSS
  monaco.languages.registerCompletionItemProvider('css', {
    provideCompletionItems: (model, position) => {
      const word = model.getWordUntilPosition(position);
      const range = {
        startLineNumber: position.lineNumber,
        endLineNumber: position.lineNumber,
        startColumn: word.startColumn,
        endColumn: word.endColumn,
      };
      const suggestions: monaco.languages.CompletionItem[] = [
        {
          label: 'flex-center',
          kind: monaco.languages.CompletionItemKind.Snippet,
          documentation: 'Centrar contenido con Flexbox',
          insertText: [
            'display: flex;',
            'align-items: center;',
            'justify-content: center;',
          ].join('\n'),
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          range,
        },
        {
          label: 'grid-center',
          kind: monaco.languages.CompletionItemKind.Snippet,
          documentation: 'Centrar contenido con CSS Grid',
          insertText: ['display: grid;', 'place-items: center;'].join('\n'),
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          range,
        },
        {
          label: 'reset-box',
          kind: monaco.languages.CompletionItemKind.Snippet,
          documentation: 'Reset básico de box-sizing',
          insertText: ['* {', '  box-sizing: border-box;', '  margin: 0;', '  padding: 0;', '}'].join('\n'),
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          range,
        },
      ];
      return { suggestions };
    },
  });

  // Snippets para JavaScript
  monaco.languages.registerCompletionItemProvider('javascript', {
    provideCompletionItems: (model, position) => {
      const word = model.getWordUntilPosition(position);
      const range = {
        startLineNumber: position.lineNumber,
        endLineNumber: position.lineNumber,
        startColumn: word.startColumn,
        endColumn: word.endColumn,
      };
      const suggestions: monaco.languages.CompletionItem[] = [
        {
          label: 'clg',
          kind: monaco.languages.CompletionItemKind.Snippet,
          documentation: 'console.log(...)',
          insertText: 'console.log(${1:valor});',
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          range,
        },
        {
          label: 'qs',
          kind: monaco.languages.CompletionItemKind.Snippet,
          documentation: 'document.querySelector(...)',
          insertText: "document.querySelector('${1:.clase}')",
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          range,
        },
        {
          label: 'gebi',
          kind: monaco.languages.CompletionItemKind.Snippet,
          documentation: 'document.getElementById(...)',
          insertText: "document.getElementById('${1:id}')",
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          range,
        },
        {
          label: 'ael',
          kind: monaco.languages.CompletionItemKind.Snippet,
          documentation: 'addEventListener',
          insertText: [
            "${1:elemento}.addEventListener('${2:click}', (event) => {",
            '  ${0}',
            '});',
          ].join('\n'),
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          range,
        },
        {
          label: 'fn',
          kind: monaco.languages.CompletionItemKind.Snippet,
          documentation: 'Declarar función',
          insertText: ['function ${1:nombre}(${2:params}) {', '  ${0}', '}'].join('\n'),
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          range,
        },
      ];
      return { suggestions };
    },
  });
}

interface MonacoEditorPaneProps {
  file: ProjectFile | undefined;
  autocompleteEnabled: boolean;
  onChange: (fileId: string, newContent: string) => void;
  onCursorChange: (line: number, column: number) => void;
}

export function MonacoEditorPane({
  file,
  autocompleteEnabled,
  onChange,
  onCursorChange,
}: MonacoEditorPaneProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const editorRef = useRef<monaco.editor.IStandaloneCodeEditor | null>(null);
  const activeFileIdRef = useRef<string | undefined>(file?.id);
  const autocompleteRef = useRef(autocompleteEnabled);
  const isAutoClosingTagRef = useRef(false);
  const onChangeRef = useRef(onChange);
  const onCursorRef = useRef(onCursorChange);

  onChangeRef.current = onChange;
  onCursorRef.current = onCursorChange;
  autocompleteRef.current = autocompleteEnabled;

  useEffect(() => {
    if (!containerRef.current) return;

    registerLocalSnippets();

    const editor = monaco.editor.create(containerRef.current, {
      value: file?.content ?? '',
      language: file?.language ?? 'html',
      theme: 'vs-dark',
      automaticLayout: true,
      fontSize: 14,
      fontFamily: "'Cascadia Code', 'Fira Code', Consolas, 'Courier New', monospace",
      tabSize: 2,
      minimap: { enabled: true },
      scrollBeyondLastLine: false,
      wordWrap: 'on',
      // Sin IA generativa (sin texto fantasma inline), pero con IntelliSense y snippets locales
      inlineSuggest: { enabled: false },
      suggestOnTriggerCharacters: autocompleteEnabled,
      quickSuggestions: autocompleteEnabled
        ? { other: true, comments: false, strings: true }
        : false,
      suggest: {
        showWords: true,
        showSnippets: autocompleteEnabled,
        showProperties: true,
        showKeywords: true,
        showFunctions: true,
        showVariables: true,
      },
      snippetSuggestions: autocompleteEnabled ? 'top' : 'none',
      tabCompletion: autocompleteEnabled ? 'on' : 'off',
      autoClosingBrackets: 'always',
      autoClosingQuotes: 'always',
      autoClosingOvertype: 'always',
      autoIndent: 'full',
      formatOnPaste: true,
      contextmenu: true,
      smoothScrolling: true,
      padding: { top: 10 },
    });

    editorRef.current = editor;

    const contentSub = editor.onDidChangeModelContent((event) => {
      const model = editor.getModel();
      if (
        !isAutoClosingTagRef.current &&
        autocompleteRef.current &&
        model &&
        model.getLanguageId() === 'html' &&
        event.changes.length === 1 &&
        event.changes[0].text === '>'
      ) {
        const change = event.changes[0];
        const line = model.getLineContent(change.range.startLineNumber);
        const beforeClose = line.slice(0, change.range.startColumn);
        const afterClose = line.slice(change.range.startColumn);
        const openTagMatch = beforeClose.match(/<([a-zA-Z][a-zA-Z0-9-]*)(?:\s[^>]*)?>$/);
        if (openTagMatch && !beforeClose.endsWith('/>')) {
          const tagName = openTagMatch[1];
          if (!VOID_HTML_TAGS.has(tagName.toLowerCase()) && !afterClose.startsWith(`</${tagName}>`)) {
            const insertPos = new monaco.Position(
              change.range.startLineNumber,
              change.range.startColumn + 1
            );
            isAutoClosingTagRef.current = true;
            editor.executeEdits('auto-close-tag', [
              {
                range: new monaco.Range(
                  insertPos.lineNumber,
                  insertPos.column,
                  insertPos.lineNumber,
                  insertPos.column
                ),
                text: `</${tagName}>`,
                forceMoveMarkers: false,
              },
            ]);
            editor.setPosition(insertPos);
            isAutoClosingTagRef.current = false;
          }
        }
      }

      const currentId = activeFileIdRef.current;
      if (currentId) {
        onChangeRef.current(currentId, editor.getValue());
      }
    });

    const cursorSub = editor.onDidChangeCursorPosition((e) => {
      onCursorRef.current(e.position.lineNumber, e.position.column);
    });

    return () => {
      contentSub.dispose();
      cursorSub.dispose();
      editor.dispose();
      editorRef.current = null;
    };
  }, []);

  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;
    editor.updateOptions({
      suggestOnTriggerCharacters: autocompleteEnabled,
      quickSuggestions: autocompleteEnabled
        ? { other: true, comments: false, strings: true }
        : false,
      suggest: {
        showSnippets: autocompleteEnabled,
      },
      snippetSuggestions: autocompleteEnabled ? 'top' : 'none',
      tabCompletion: autocompleteEnabled ? 'on' : 'off',
    });
  }, [autocompleteEnabled]);

  useEffect(() => {
    const editor = editorRef.current;
    if (!editor || !file) return;

    const prevId = activeFileIdRef.current;
    activeFileIdRef.current = file.id;

    const model = editor.getModel();
    if (!model) return;

    if (prevId !== file.id) {
      monaco.editor.setModelLanguage(model, file.language);
      if (editor.getValue() !== file.content) {
        editor.setValue(file.content);
      }
    } else if (editor.getValue() !== file.content) {
      editor.setValue(file.content);
    }
  }, [file?.id, file?.language, file?.content]);

  if (!file) {
    return (
      <div className="editor-empty">
        <div className="editor-empty-card">
          <h2>PureCode Studio</h2>
          <p>Selecciona o crea un archivo en el explorador para empezar a programar.</p>
          <p className="muted">Modo estricto: Sin IA · Sin Plugins · 100% Local</p>
        </div>
      </div>
    );
  }

  return <div ref={containerRef} className="monaco-container" />;
}
