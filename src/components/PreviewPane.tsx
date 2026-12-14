import { useMemo } from 'react';
import {
  RefreshCw,
  Monitor,
  Tablet,
  Smartphone,
  ExternalLink,
  Terminal,
  Trash2,
  Eye,
} from 'lucide-react';
import { ConsoleEntry, ProjectFile, ViewportMode } from '../types';
import { buildPreviewHtml } from '../utils/previewBuilder';

interface PreviewPaneProps {
  files: ProjectFile[];
  activeHtmlName?: string;
  previewVersion: number;
  autoRefresh: boolean;
  viewport: ViewportMode;
  showConsole: boolean;
  consoleEntries: ConsoleEntry[];
  onToggleAutoRefresh: () => void;
  onManualRefresh: () => void;
  onChangeViewport: (mode: ViewportMode) => void;
  onToggleConsole: () => void;
  onClearConsole: () => void;
}

export function PreviewPane({
  files,
  activeHtmlName,
  previewVersion,
  autoRefresh,
  viewport,
  showConsole,
  consoleEntries,
  onToggleAutoRefresh,
  onManualRefresh,
  onChangeViewport,
  onToggleConsole,
  onClearConsole,
}: PreviewPaneProps) {
  const srcDoc = useMemo(() => {
    return buildPreviewHtml(files, activeHtmlName);
    // previewVersion fuerza reconstrucción cuando autoRefresh está apagado
  }, [files, activeHtmlName, previewVersion]);

  const handleOpenExternal = () => {
    const blob = new Blob([srcDoc], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank', 'noopener,noreferrer');
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  };

  return (
    <section className="preview-pane">
      <div className="preview-toolbar">
        <div className="preview-title">
          <Eye size={15} />
          <span>Vista Previa</span>
        </div>

        <div className="preview-controls">
          <div className="viewport-group" role="group" aria-label="Tamaño de pantalla">
            <button
              type="button"
              className={viewport === 'desktop' ? 'active' : ''}
              title="Escritorio (100%)"
              onClick={() => onChangeViewport('desktop')}
            >
              <Monitor size={14} />
            </button>
            <button
              type="button"
              className={viewport === 'tablet' ? 'active' : ''}
              title="Tablet (768px)"
              onClick={() => onChangeViewport('tablet')}
            >
              <Tablet size={14} />
            </button>
            <button
              type="button"
              className={viewport === 'mobile' ? 'active' : ''}
              title="Móvil (375px)"
              onClick={() => onChangeViewport('mobile')}
            >
              <Smartphone size={14} />
            </button>
          </div>

          <button
            type="button"
            className={`pill-btn ${autoRefresh ? 'active' : ''}`}
            onClick={onToggleAutoRefresh}
            title="Actualizar automáticamente al escribir"
          >
            Auto
          </button>

          <button
            type="button"
            className="icon-btn"
            onClick={onManualRefresh}
            title="Recargar vista previa"
          >
            <RefreshCw size={14} />
          </button>

          <button
            type="button"
            className={`icon-btn ${showConsole ? 'active' : ''}`}
            onClick={onToggleConsole}
            title="Mostrar/ocultar consola"
          >
            <Terminal size={14} />
            {consoleEntries.length > 0 && (
              <span className="console-badge">{consoleEntries.length}</span>
            )}
          </button>

          <button
            type="button"
            className="icon-btn"
            onClick={handleOpenExternal}
            title="Abrir vista previa en pestaña nueva"
          >
            <ExternalLink size={14} />
          </button>
        </div>
      </div>

      <div className="preview-stage">
        <div className={`preview-frame-wrapper viewport-${viewport}`}>
          <iframe
            key={previewVersion}
            title="Vista previa del código"
            className="preview-iframe"
            srcDoc={srcDoc}
            sandbox="allow-scripts allow-modals allow-forms"
          />
        </div>
      </div>

      {showConsole && (
        <div className="console-drawer">
          <div className="console-header">
            <span>CONSOLA</span>
            <button type="button" onClick={onClearConsole} title="Limpiar consola">
              <Trash2 size={13} />
              <span>Limpiar</span>
            </button>
          </div>
          <div className="console-body">
            {consoleEntries.length === 0 ? (
              <div className="console-empty">Sin mensajes en consola.</div>
            ) : (
              consoleEntries.map((entry) => (
                <div key={entry.id} className={`console-row level-${entry.level}`}>
                  <span className="console-time">{entry.timestamp}</span>
                  <span className="console-level">{entry.level.toUpperCase()}</span>
                  <span className="console-msg">{entry.message}</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </section>
  );
}
