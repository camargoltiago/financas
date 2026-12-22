import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Receipt,
  TrendingUp,
  Tags,
  HardDriveDownload,
  Sun,
  Moon,
  WifiOff,
  Download,
  Plus,
  Sparkles,
  Eye,
  EyeOff,
} from 'lucide-react';
import {
  loadDatabase,
  saveDatabase,
  exportDatabaseJSON,
  mergeDatabase,
  replaceDatabase,
  resetToSeedData,
  clearAllData,
  loadTheme,
  saveTheme,
  loadPrivacyMode,
  savePrivacyMode,
} from './utils/storage';
import DashboardView from './views/DashboardView';
import ExpensesView, { ExpenseModal } from './views/ExpensesView';
import InvestmentsView from './views/InvestmentsView';
import CategoriesView from './views/CategoriesView';
import BackupView from './views/BackupView';
import AssistantView from './views/AssistantView';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Visão Geral', icon: LayoutDashboard },
  { id: 'expenses', label: 'Gastos', icon: Receipt },
  { id: 'investments', label: 'Investimentos', icon: TrendingUp },
  { id: 'assistant', label: 'Assistente IA', icon: Sparkles },
  { id: 'categories', label: 'Categorias', icon: Tags },
  { id: 'backup', label: 'Backup JSON', icon: HardDriveDownload },
];

export default function App() {
  const [db, setDb] = useState(() => loadDatabase());
  const [tab, setTab] = useState('dashboard');
  const [theme, setTheme] = useState(() => loadTheme());
  const [privacyMode, setPrivacyMode] = useState(() => loadPrivacyMode());
  const [isOffline, setIsOffline] = useState(() => !navigator.onLine);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [toast, setToast] = useState('');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    saveTheme(theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#111827' : '#ffffff');
    }
  }, [theme]);

  useEffect(() => {
    savePrivacyMode(privacyMode);
  }, [privacyMode]);

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    const onBeforeInstall = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
    };
  }, []);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const updateDb = (updater, msg) => {
    setDb((prev) => {
      const next = saveDatabase(updater(prev));
      return next;
    });
    if (msg) showToast(msg);
  };

  const handleSaveExpense = (item) => {
    updateDb((prev) => {
      const exists = prev.expenses.some((e) => e.id === item.id);
      const expenses = exists
        ? prev.expenses.map((e) => (e.id === item.id ? item : e))
        : [item, ...prev.expenses];
      return { ...prev, expenses };
    }, 'Lançamento salvo!');
  };

  const handleBulkAddExpenses = (items) => {
    updateDb(
      (prev) => ({ ...prev, expenses: [...items, ...prev.expenses] }),
      `${items.length} gastos fixos copiados!`
    );
  };

  const handleDeleteExpense = (id) => {
    updateDb(
      (prev) => ({ ...prev, expenses: prev.expenses.filter((e) => e.id !== id) }),
      'Lançamento excluído'
    );
  };

  const handleSaveSnapshot = (snap) => {
    updateDb((prev) => {
      const exists = prev.investmentSnapshots.some((s) => s.date === snap.date);
      const investmentSnapshots = exists
        ? prev.investmentSnapshots.map((s) => (s.date === snap.date ? snap : s))
        : [...prev.investmentSnapshots, snap];
      return { ...prev, investmentSnapshots };
    }, 'Saldos atualizados!');
  };

  const handleDeleteSnapshot = (id) => {
    updateDb(
      (prev) => ({
        ...prev,
        investmentSnapshots: prev.investmentSnapshots.filter((s) => s.id !== id),
      }),
      'Registro removido'
    );
  };

  const handleSaveDividend = (div) => {
    updateDb(
      (prev) => ({ ...prev, dividends: [...prev.dividends, div] }),
      'Dividendo registrado!'
    );
  };

  const handleDeleteDividend = (id) => {
    updateDb(
      (prev) => ({ ...prev, dividends: prev.dividends.filter((d) => d.id !== id) }),
      'Dividendo removido'
    );
  };

  const handleSaveCategory = (cat) => {
    updateDb(
      (prev) => ({ ...prev, categories: [...prev.categories, cat] }),
      'Categoria adicionada!'
    );
  };

  const handleDeleteCategory = (id) => {
    updateDb(
      (prev) => ({ ...prev, categories: prev.categories.filter((c) => c.id !== id) }),
      'Categoria removida'
    );
  };

  const handleSaveAccount = (acc) => {
    updateDb(
      (prev) => ({ ...prev, accounts: [...prev.accounts, acc] }),
      'Conta/Cartão adicionado!'
    );
  };

  const handleDeleteAccount = (id) => {
    updateDb(
      (prev) => ({ ...prev, accounts: prev.accounts.filter((a) => a.id !== id) }),
      'Conta/Cartão removido'
    );
  };

  const handleSaveBroker = (broker) => {
    updateDb((prev) => {
      const exists = prev.brokers.some((b) => b.id === broker.id);
      const brokers = exists
        ? prev.brokers.map((b) => (b.id === broker.id ? broker : b))
        : [...prev.brokers, broker];
      return { ...prev, brokers };
    }, 'Corretora salva!');
  };

  const handleDeleteBroker = (id) => {
    updateDb(
      (prev) => ({ ...prev, brokers: prev.brokers.filter((b) => b.id !== id) }),
      'Corretora removida'
    );
  };

  const handleExportJSON = () => {
    const next = exportDatabaseJSON(db);
    setDb(next);
    showToast('Backup JSON baixado!');
  };

  const handleImportMerge = (data) => {
    const next = mergeDatabase(db, data);
    setDb(next);
    setTab('dashboard');
    showToast(`Importado! ${next.expenses.length} gastos e ${next.investmentSnapshots.length} investimentos.`);
  };

  const handleImportReplace = (data) => {
    const next = replaceDatabase(db, data);
    setDb(next);
    setTab('dashboard');
    showToast(`Backup restaurado! ${next.expenses.length} gastos e ${next.investmentSnapshots.length} investimentos.`);
  };

  const handleResetSeed = () => {
    const next = resetToSeedData();
    setDb(next);
    showToast('Configuração padrão restaurada!');
  };

  const handleClearAll = () => {
    const next = clearAllData(db);
    setDb(next);
    showToast('Lançamentos zerados.');
  };

  const handleInstallApp = async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  };

  return (
    <div className={`app-shell ${privacyMode ? 'privacy-on' : ''}`}>
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-logo">F$</div>
          <div>
            <strong>Finanças</strong>
            <span>100% Local • PWA</span>
          </div>
        </div>

        <nav className="side-nav">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                className={`nav-item ${tab === item.id ? 'active' : ''}`}
                onClick={() => setTab(item.id)}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <button className="btn btn-primary full-width" onClick={() => setQuickAddOpen(true)}>
            <Plus size={16} /> Novo Gasto
          </button>

          <button className="btn btn-secondary full-width" onClick={handleExportJSON}>
            <Download size={15} /> Backup JSON
          </button>

          <div className="footer-row">
            <div className="footer-icons">
              <button
                className={`icon-btn ${privacyMode ? 'active-privacy' : ''}`}
                onClick={() => setPrivacyMode((p) => !p)}
                title={privacyMode ? 'Mostrar valores' : 'Ocultar valores (Privacidade)'}
                aria-label={privacyMode ? 'Mostrar valores' : 'Ocultar valores'}
              >
                {privacyMode ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
              <button
                className="icon-btn"
                onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                title={theme === 'dark' ? 'Modo Claro' : 'Modo Escuro'}
              >
                {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
              </button>
            </div>
            <span className="status-badge">
              {isOffline ? <><WifiOff size={13} /> Offline</> : 'Local & Pronto'}
            </span>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="mobile-header">
          <div className="brand-mini">
            <div className="brand-logo sm">F$</div>
            <strong>Finanças</strong>
          </div>
          <div className="mobile-header-actions">
            <button
              className={`icon-btn ${privacyMode ? 'active-privacy' : ''}`}
              onClick={() => setPrivacyMode((p) => !p)}
              title={privacyMode ? 'Mostrar valores' : 'Ocultar valores'}
            >
              {privacyMode ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
            <button
              className="icon-btn"
              onClick={handleExportJSON}
              title="Baixar Backup JSON"
            >
              <Download size={18} />
            </button>
            <button
              className="icon-btn"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              title="Alternar tema"
            >
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>
        </header>

        <div className="content-inner">
          {tab === 'dashboard' && (
            <DashboardView
              db={db}
              onNavigate={setTab}
              onQuickAdd={() => setQuickAddOpen(true)}
            />
          )}
          {tab === 'expenses' && (
            <ExpensesView
              db={db}
              onSaveExpense={handleSaveExpense}
              onDeleteExpense={handleDeleteExpense}
              onBulkAddExpenses={handleBulkAddExpenses}
            />
          )}
          {tab === 'investments' && (
            <InvestmentsView
              db={db}
              onSaveSnapshot={handleSaveSnapshot}
              onDeleteSnapshot={handleDeleteSnapshot}
              onSaveDividend={handleSaveDividend}
              onDeleteDividend={handleDeleteDividend}
            />
          )}
          {tab === 'assistant' && (
            <AssistantView
              db={db}
              onApplyDb={(nextDb) => setDb(saveDatabase(nextDb))}
              showToast={showToast}
            />
          )}
          {tab === 'categories' && (
            <CategoriesView
              db={db}
              onSaveCategory={handleSaveCategory}
              onDeleteCategory={handleDeleteCategory}
              onSaveAccount={handleSaveAccount}
              onDeleteAccount={handleDeleteAccount}
              onSaveBroker={handleSaveBroker}
              onDeleteBroker={handleDeleteBroker}
            />
          )}
          {tab === 'backup' && (
            <BackupView
              db={db}
              onExportJSON={handleExportJSON}
              onImportMerge={handleImportMerge}
              onImportReplace={handleImportReplace}
              onResetSeed={handleResetSeed}
              onClearAll={handleClearAll}
              installPrompt={installPrompt}
              onInstallApp={handleInstallApp}
              showToast={showToast}
            />
          )}
        </div>
      </main>

      <nav className="bottom-nav">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              className={`bottom-item ${tab === item.id ? 'active' : ''}`}
              onClick={() => setTab(item.id)}
            >
              <Icon size={19} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {quickAddOpen && (
        <ExpenseModal
          isOpen={quickAddOpen}
          onClose={() => setQuickAddOpen(false)}
          onSave={handleSaveExpense}
          categories={db.categories}
          accounts={db.accounts}
        />
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
