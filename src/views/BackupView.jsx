import React, { useState } from 'react';
import {
  Download,
  Upload,
  ShieldCheck,
  RefreshCw,
  Trash2,
  Smartphone,
  FileJson,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { formatDateTimeBR } from '../utils/format';
import { parseAndValidateBackup } from '../utils/storage';

export default function BackupView({
  db,
  onExportJSON,
  onImportMerge,
  onImportReplace,
  onResetSeed,
  onClearAll,
  installPrompt,
  onInstallApp,
  showToast,
}) {
  const [dragOver, setDragOver] = useState(false);
  const [pendingImport, setPendingImport] = useState(null);
  const [importError, setImportError] = useState('');
  const [showPaste, setShowPaste] = useState(false);
  const [pasteText, setPasteText] = useState('');

  const handleText = (text, fileName = 'JSON colado') => {
    setImportError('');
    const result = parseAndValidateBackup(String(text || ''));
    if (!result.valid) {
      setImportError(result.error);
      setPendingImport(null);
      showToast?.(result.error);
    } else {
      setPendingImport({ fileName, ...result });
    }
  };

  const readFileAsText = (file) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (ev) => resolve(String(ev.target?.result || ''));
      reader.onerror = () => reject(new Error('Falha ao ler o arquivo.'));
      reader.readAsText(file, 'utf-8');
    });

  const handleFile = async (inputEl) => {
    const file = inputEl?.files?.[0];
    if (!file) return;
    setImportError('');
    try {
      let text = await readFileAsText(file);
      if (!text && typeof file.text === 'function') {
        text = await file.text();
      }
      handleText(text, file.name);
    } catch {
      const msg = 'Não foi possível ler o arquivo selecionado.';
      setImportError(msg);
      showToast?.(msg);
    } finally {
      if (inputEl) inputEl.value = '';
    }
  };

  return (
    <div className="view-stack">
      <div className="view-header">
        <div>
          <h1>Backup & Dados Locais (JSON)</h1>
          <p className="subtitle">Seus dados ficam salvos apenas neste navegador/dispositivo — sem nuvem ou servidor</p>
        </div>
      </div>

      <div className="privacy-banner">
        <ShieldCheck size={24} />
        <div>
          <strong>Privacidade 100% Local</strong>
          <p>
            Nenhuma informação financeira é enviada para a internet. Faça download do arquivo JSON periodicamente para guardar um backup ou atualizar seus gastos em outro dispositivo.
          </p>
        </div>
      </div>

      <div className="manage-grid">
        {/* Export */}
        <div className="card">
          <div className="card-header">
            <div>
              <h3><Download size={18} /> Exportar Backup JSON</h3>
              <p className="card-sub">Baixa todos os gastos, investimentos, dividendos e categorias</p>
            </div>
          </div>

          <div className="stats-mini">
            <div><span>Gastos:</span> <strong>{db.expenses.length}</strong></div>
            <div><span>Saldos Invest.:</span> <strong>{db.investmentSnapshots.length}</strong></div>
            <div><span>Dividendos:</span> <strong>{db.dividends.length}</strong></div>
            <div><span>Último backup:</span> <strong>{formatDateTimeBR(db.lastBackupAt)}</strong></div>
          </div>

          <button className="btn btn-primary full-width" onClick={onExportJSON}>
            <Download size={16} /> Baixar Arquivo JSON (.json)
          </button>
        </div>

        {/* Import */}
        <div className="card">
          <div className="card-header">
            <div>
              <h3><Upload size={18} /> Importar / Atualizar via JSON</h3>
              <p className="card-sub">Restaure um backup ou mescle novos lançamentos</p>
            </div>
          </div>

          <label
            className={`dropzone ${dragOver ? 'drag-over' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              const file = e.dataTransfer.files?.[0];
              if (file) {
                file.text().then((t) => handleText(t, file.name)).catch(() => setImportError('Erro ao ler arquivo.'));
              }
            }}
          >
            <FileJson size={28} />
            <p><strong>Toque para escolher</strong> ou arraste seu arquivo <code>.json</code> aqui</p>
            <input
              type="file"
              accept=".json,application/json,text/plain,*/*"
              className="file-input-overlay"
              onChange={(e) => handleFile(e.target)}
            />
          </label>

          <button
            type="button"
            className="btn-link"
            style={{ marginTop: 10 }}
            onClick={() => setShowPaste((s) => !s)}
          >
            {showPaste ? 'Ocultar campo de texto' : 'Ou colar o conteúdo JSON manualmente'}
          </button>

          {showPaste && (
            <div className="paste-box">
              <textarea
                rows={4}
                placeholder="Cole aqui o conteúdo do arquivo .json..."
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
              />
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => handleText(pasteText, 'JSON colado')}
              >
                Validar JSON
              </button>
            </div>
          )}

          {importError && (
            <div className="alert error">
              <AlertTriangle size={16} /> {importError}
            </div>
          )}

          {pendingImport && (
            <div className="modal-backdrop" onClick={() => setPendingImport(null)}>
              <div className="modal-card" onClick={(e) => e.stopPropagation()}>
                <div className="modal-header">
                  <h3>Confirmar Importação JSON</h3>
                </div>
                <div className="preview-title">
                  <CheckCircle2 size={18} className="pos" />
                  <strong>{pendingImport.fileName}</strong>
                </div>
                <ul className="preview-list">
                  <li><strong>{pendingImport.summary.expenses}</strong> lançamentos de gastos</li>
                  <li><strong>{pendingImport.summary.investmentSnapshots}</strong> registros de investimentos</li>
                  <li><strong>{pendingImport.summary.dividends}</strong> dividendos</li>
                  <li><strong>{pendingImport.summary.categories}</strong> categorias • <strong>{pendingImport.summary.accounts}</strong> contas</li>
                </ul>
                <div className="stack-buttons">
                  <button
                    className="btn btn-primary full-width"
                    onClick={() => {
                      onImportMerge(pendingImport.data);
                      setPendingImport(null);
                    }}
                  >
                    Mesclar / Atualizar Dados
                  </button>
                  <button
                    className="btn btn-secondary full-width"
                    onClick={() => {
                      onImportReplace(pendingImport.data);
                      setPendingImport(null);
                    }}
                  >
                    Substituir Tudo por Este Backup
                  </button>
                  <button
                    className="btn btn-ghost full-width"
                    onClick={() => setPendingImport(null)}
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* PWA Install & Reset */}
        <div className="card">
          <div className="card-header">
            <div>
              <h3><Smartphone size={18} /> Instalar PWA & Manutenção</h3>
              <p className="card-sub">Use como aplicativo offline no computador ou celular • Versão v5</p>
            </div>
          </div>

          <div className="stack-buttons">
            {installPrompt ? (
              <button className="btn btn-primary" onClick={onInstallApp}>
                <Smartphone size={16} /> Instalar Aplicativo neste Dispositivo
              </button>
            ) : (
              <div className="install-hint">
                No navegador (Chrome/Edge/Safari), use o menu <strong>"Instalar aplicativo"</strong> ou <strong>"Adicionar à tela inicial"</strong> para usar em janela própria e offline.
              </div>
            )}

            <button
              className="btn btn-secondary"
              onClick={() => {
                if (window.confirm('Restaurar categorias e configurações padrão (zerar lançamentos)?')) {
                  onResetSeed();
                }
              }}
            >
              <RefreshCw size={15} /> Restaurar Padrão Inicial
            </button>

            <button
              className="btn btn-danger-outline"
              onClick={() => {
                if (window.confirm('Tem certeza? Isso apagará todos os lançamentos e investimentos locais.')) {
                  onClearAll();
                }
              }}
            >
              <Trash2 size={15} /> Zerar Todos os Lançamentos
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
