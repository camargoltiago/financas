import seedData from '../data/seedData.json';

const STORAGE_KEY = 'financas_pwa_db_v1';
const THEME_KEY = 'financas_pwa_theme_v1';
const PRIVACY_KEY = 'financas_pwa_privacy_v1';

export function getSeedDatabase() {
  return JSON.parse(JSON.stringify({
    version: seedData.version || 1,
    lastUpdatedAt: new Date().toISOString(),
    lastBackupAt: null,
    categories: seedData.categories || [],
    accounts: seedData.accounts || [],
    brokers: seedData.brokers || [],
    expenses: seedData.expenses || [],
    investmentSnapshots: seedData.investmentSnapshots || [],
    dividends: seedData.dividends || [],
  }));
}

export function loadDatabase() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = getSeedDatabase();
      saveDatabase(initial);
      return initial;
    }
    const parsed = JSON.parse(raw);
    return {
      version: parsed.version || 1,
      lastUpdatedAt: parsed.lastUpdatedAt || new Date().toISOString(),
      lastBackupAt: parsed.lastBackupAt || null,
      categories: Array.isArray(parsed.categories) ? parsed.categories : seedData.categories,
      accounts: Array.isArray(parsed.accounts) ? parsed.accounts : seedData.accounts,
      brokers: Array.isArray(parsed.brokers) ? parsed.brokers : seedData.brokers,
      expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
      investmentSnapshots: Array.isArray(parsed.investmentSnapshots) ? parsed.investmentSnapshots : [],
      dividends: Array.isArray(parsed.dividends) ? parsed.dividends : [],
    };
  } catch {
    const initial = getSeedDatabase();
    saveDatabase(initial);
    return initial;
  }
}

export function saveDatabase(db) {
  const payload = {
    ...db,
    lastUpdatedAt: new Date().toISOString(),
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  return payload;
}

export function exportDatabaseJSON(db) {
  const now = new Date();
  const stamp = now.toISOString().slice(0, 10);
  const exportPayload = {
    version: 1,
    exportedAt: now.toISOString(),
    app: 'Finanças & Investimentos PWA',
    categories: db.categories,
    accounts: db.accounts,
    brokers: db.brokers,
    expenses: db.expenses,
    investmentSnapshots: db.investmentSnapshots,
    dividends: db.dividends,
  };

  const blob = new Blob([JSON.stringify(exportPayload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `financas-backup-${stamp}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  return saveDatabase({
    ...db,
    lastBackupAt: now.toISOString(),
  });
}

export function parseAndValidateBackup(jsonText) {
  let data;
  try {
    data = JSON.parse(jsonText);
  } catch {
    return { valid: false, error: 'O arquivo não é um JSON válido.' };
  }

  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return { valid: false, error: 'Estrutura JSON inválida. Esperado um objeto.' };
  }

  const hasAnySection =
    Array.isArray(data.expenses) ||
    Array.isArray(data.investmentSnapshots) ||
    Array.isArray(data.dividends) ||
    Array.isArray(data.categories) ||
    Array.isArray(data.accounts) ||
    Array.isArray(data.brokers);

  if (!hasAnySection) {
    return {
      valid: false,
      error: 'O JSON não contém seções reconhecidas (expenses, investmentSnapshots, dividends, etc.).',
    };
  }

  return {
    valid: true,
    data,
    summary: {
      expenses: Array.isArray(data.expenses) ? data.expenses.length : 0,
      investmentSnapshots: Array.isArray(data.investmentSnapshots) ? data.investmentSnapshots.length : 0,
      dividends: Array.isArray(data.dividends) ? data.dividends.length : 0,
      categories: Array.isArray(data.categories) ? data.categories.length : 0,
      accounts: Array.isArray(data.accounts) ? data.accounts.length : 0,
      brokers: Array.isArray(data.brokers) ? data.brokers.length : 0,
      exportedAt: data.exportedAt || null,
    },
  };
}

function mergeById(existing = [], incoming = []) {
  const map = new Map();
  for (const item of existing) {
    if (item && item.id) map.set(item.id, item);
  }
  for (const item of incoming) {
    if (item && item.id) map.set(item.id, item);
  }
  return Array.from(map.values());
}

export function mergeDatabase(currentDb, imported) {
  const next = {
    ...currentDb,
    categories: Array.isArray(imported.categories)
      ? mergeById(currentDb.categories, imported.categories)
      : currentDb.categories,
    accounts: Array.isArray(imported.accounts)
      ? mergeById(currentDb.accounts, imported.accounts)
      : currentDb.accounts,
    brokers: Array.isArray(imported.brokers)
      ? mergeById(currentDb.brokers, imported.brokers)
      : currentDb.brokers,
    expenses: Array.isArray(imported.expenses)
      ? mergeById(currentDb.expenses, imported.expenses)
      : currentDb.expenses,
    investmentSnapshots: Array.isArray(imported.investmentSnapshots)
      ? mergeById(currentDb.investmentSnapshots, imported.investmentSnapshots)
      : currentDb.investmentSnapshots,
    dividends: Array.isArray(imported.dividends)
      ? mergeById(currentDb.dividends, imported.dividends)
      : currentDb.dividends,
  };
  return saveDatabase(next);
}

export function replaceDatabase(currentDb, imported) {
  const next = {
    version: imported.version || 1,
    lastUpdatedAt: new Date().toISOString(),
    lastBackupAt: currentDb.lastBackupAt || null,
    categories: Array.isArray(imported.categories) && imported.categories.length > 0
      ? imported.categories
      : currentDb.categories,
    accounts: Array.isArray(imported.accounts) && imported.accounts.length > 0
      ? imported.accounts
      : currentDb.accounts,
    brokers: Array.isArray(imported.brokers) && imported.brokers.length > 0
      ? imported.brokers
      : currentDb.brokers,
    expenses: Array.isArray(imported.expenses) ? imported.expenses : [],
    investmentSnapshots: Array.isArray(imported.investmentSnapshots) ? imported.investmentSnapshots : [],
    dividends: Array.isArray(imported.dividends) ? imported.dividends : [],
  };
  return saveDatabase(next);
}

export function resetToSeedData() {
  const seed = getSeedDatabase();
  return saveDatabase(seed);
}

export function clearAllData(currentDb) {
  return saveDatabase({
    ...currentDb,
    expenses: [],
    investmentSnapshots: [],
    dividends: [],
  });
}

export function loadTheme() {
  return localStorage.getItem(THEME_KEY) || 'dark';
}

export function saveTheme(theme) {
  localStorage.setItem(THEME_KEY, theme);
}

export function loadPrivacyMode() {
  return localStorage.getItem(PRIVACY_KEY) === 'true';
}

export function savePrivacyMode(enabled) {
  localStorage.setItem(PRIVACY_KEY, enabled ? 'true' : 'false');
}
