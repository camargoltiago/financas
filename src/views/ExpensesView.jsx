import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Filter,
  Table,
  List,
  Trash2,
  Edit3,
  Copy,
  X,
  RotateCcw,
} from 'lucide-react';
import {
  formatBRL,
  formatDateBR,
  formatMonthLabel,
  MONTH_SHORT,
  uid,
} from '../utils/format';

export function ExpenseModal({ isOpen, onClose, onSave, categories, accounts, initialExpense }) {
  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState(() =>
    initialExpense || {
      description: '',
      amount: '',
      date: today,
      categoryId: categories[0]?.id || 'outros',
      accountId: accounts[0]?.id || 'pix',
      type: 'variable',
    }
  );

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    const num = parseFloat(String(form.amount).replace(',', '.'));
    if (!form.description.trim() || Number.isNaN(num) || num <= 0) return;
    const month = form.date.slice(0, 7);
    onSave({
      ...form,
      id: initialExpense?.id || uid('exp'),
      description: form.description.trim(),
      amount: Math.round(num * 100) / 100,
      month,
    });
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>{initialExpense ? 'Editar Lançamento' : 'Novo Lançamento'}</h3>
          <button className="icon-btn" onClick={onClose} aria-label="Fechar">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-form">
          <div className="form-row-2">
            <label className="field">
              <span>Valor (R$)</span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                autoFocus
                placeholder="0,00"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
              />
            </label>
            <label className="field">
              <span>Data</span>
              <input
                type="date"
                required
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
              />
            </label>
          </div>

          <label className="field">
            <span>Descrição</span>
            <input
              type="text"
              required
              placeholder="Ex: Supermercado, Fatura Nubank, Aluguel..."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </label>

          <div className="field">
            <span>Categoria</span>
            <div className="chip-select">
              {categories.map((cat) => (
                <button
                  type="button"
                  key={cat.id}
                  className={`chip-opt ${form.categoryId === cat.id ? 'active' : ''}`}
                  style={{ '--chip-color': cat.color }}
                  onClick={() => setForm({ ...form, categoryId: cat.id })}
                >
                  <span className="color-dot" style={{ background: cat.color }} />
                  {cat.name}
                </button>
              ))}
            </div>
          </div>

          <div className="form-row-2">
            <label className="field">
              <span>Conta / Cartão</span>
              <select
                value={form.accountId}
                onChange={(e) => setForm({ ...form, accountId: e.target.value })}
              >
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span>Tipo</span>
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
              >
                <option value="variable">Variável</option>
                <option value="fixed">Fixo / Recorrente</option>
                <option value="card">Fatura de Cartão</option>
              </select>
            </label>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary">
              Salvar Lançamento
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function ExpensesView({ db, onSaveExpense, onDeleteExpense, onBulkAddExpenses }) {
  const [viewMode, setViewMode] = useState('list'); // 'list' | 'sheet'
  const [yearFilter, setYearFilter] = useState('2026');
  const [monthFilter, setMonthFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [accountFilter, setAccountFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [modalState, setModalState] = useState({ open: false, item: null });
  const [editingCell, setEditingCell] = useState(null);
  const [cellValue, setCellValue] = useState('');

  const availableYears = useMemo(() => {
    const years = new Set(db.expenses.map((e) => e.month?.slice(0, 4)).filter(Boolean));
    years.add(String(new Date().getFullYear()));
    return Array.from(years).sort().reverse();
  }, [db.expenses]);

  const catMap = useMemo(() => new Map(db.categories.map((c) => [c.id, c])), [db.categories]);
  const accMap = useMemo(() => new Map(db.accounts.map((a) => [a.id, a])), [db.accounts]);

  const filteredExpenses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.expenses
      .filter((e) => {
        if (yearFilter !== 'all' && !e.month?.startsWith(yearFilter)) return false;
        if (monthFilter !== 'all' && e.month?.slice(5, 7) !== monthFilter) return false;
        if (categoryFilter !== 'all' && e.categoryId !== categoryFilter) return false;
        if (accountFilter !== 'all' && e.accountId !== accountFilter) return false;
        if (typeFilter !== 'all' && e.type !== typeFilter) return false;
        if (q && !e.description.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.amount - a.amount);
  }, [db.expenses, yearFilter, monthFilter, categoryFilter, accountFilter, typeFilter, search]);

  const filteredTotal = useMemo(
    () => filteredExpenses.reduce((s, e) => s + Number(e.amount || 0), 0),
    [filteredExpenses]
  );

  const resetFilters = () => {
    setMonthFilter('all');
    setCategoryFilter('all');
    setAccountFilter('all');
    setTypeFilter('all');
    setSearch('');
  };

  const handleCopyFixedFromPrevious = () => {
    const targetYear = yearFilter === 'all' ? '2026' : yearFilter;
    const targetMonthNum = monthFilter === 'all'
      ? String(new Date().getMonth() + 1).padStart(2, '0')
      : monthFilter;
    const targetMonth = `${targetYear}-${targetMonthNum}`;

    // Find most recent month before targetMonth that has fixed expenses
    const prevMonths = Array.from(
      new Set(db.expenses.filter((e) => e.type === 'fixed' && e.month < targetMonth).map((e) => e.month))
    ).sort();
    const sourceMonth = prevMonths[prevMonths.length - 1];
    if (!sourceMonth) {
      alert('Nenhum gasto fixo encontrado em meses anteriores para copiar.');
      return;
    }

    const existingDescs = new Set(
      db.expenses.filter((e) => e.month === targetMonth).map((e) => e.description.toLowerCase())
    );
    const toCopy = db.expenses
      .filter((e) => e.month === sourceMonth && e.type === 'fixed')
      .filter((e) => !existingDescs.has(e.description.toLowerCase()))
      .map((e) => ({
        ...e,
        id: uid('exp'),
        month: targetMonth,
        date: `${targetMonth}-01`,
      }));

    if (toCopy.length === 0) {
      alert(`Os gastos fixos de ${formatMonthLabel(sourceMonth)} já existem em ${formatMonthLabel(targetMonth)}.`);
      return;
    }
    onBulkAddExpenses(toCopy);
  };

  // Spreadsheet matrix data (mirrors Excel Página1 for selected year)
  const sheetYear = yearFilter === 'all' ? (availableYears[0] || '2026') : yearFilter;
  const sheetColumns = useMemo(() => {
    const cardAccs = db.accounts.filter((a) => a.kind === 'card');
    return cardAccs;
  }, [db.accounts]);

  const sheetRows = useMemo(() => {
    return MONTH_SHORT.map((mLabel, idx) => {
      const mNum = String(idx + 1).padStart(2, '0');
      const monthKey = `${sheetYear}-${mNum}`;
      const items = db.expenses.filter((e) => e.month === monthKey);

      const cardValues = {};
      let cardsTotal = 0;
      for (const acc of sheetColumns) {
        const sum = items
          .filter((e) => e.accountId === acc.id && (e.type === 'card' || e.categoryId === 'cartao'))
          .reduce((s, e) => s + Number(e.amount || 0), 0);
        cardValues[acc.id] = sum;
        cardsTotal += sum;
      }

      const otherTotal = items
        .filter((e) => !(e.type === 'card' || e.categoryId === 'cartao'))
        .reduce((s, e) => s + Number(e.amount || 0), 0);

      return {
        monthKey,
        mLabel,
        cardValues,
        cardsTotal,
        otherTotal,
        total: cardsTotal + otherTotal,
      };
    });
  }, [db.expenses, sheetYear, sheetColumns]);

  const handleSaveSheetCell = (monthKey, acc) => {
    const num = parseFloat(String(cellValue).replace(',', '.'));
    setEditingCell(null);
    if (Number.isNaN(num) || num < 0) return;

    const existing = db.expenses.find(
      (e) => e.month === monthKey && e.accountId === acc.id && (e.type === 'card' || e.categoryId === 'cartao')
    );
    if (num === 0 && existing) {
      onDeleteExpense(existing.id);
      return;
    }
    if (num > 0) {
      onSaveExpense({
        id: existing?.id || uid('exp'),
        date: existing?.date || `${monthKey}-01`,
        month: monthKey,
        description: existing?.description || `Fatura ${acc.name}`,
        amount: Math.round(num * 100) / 100,
        categoryId: 'cartao',
        accountId: acc.id,
        type: 'card',
      });
    }
  };

  return (
    <div className="view-stack">
      <div className="view-header">
        <div>
          <h1>Gastos & Lançamentos</h1>
          <p className="subtitle">Cadastre por categoria, filtre rapidamente ou edite no modo planilha</p>
        </div>
        <div className="header-actions">
          <div className="pill-group">
            <button
              className={`pill-btn ${viewMode === 'list' ? 'active' : ''}`}
              onClick={() => setViewMode('list')}
            >
              <List size={15} /> Lista & Filtros
            </button>
            <button
              className={`pill-btn ${viewMode === 'sheet' ? 'active' : ''}`}
              onClick={() => setViewMode('sheet')}
            >
              <Table size={15} /> Modo Planilha
            </button>
          </div>
          <button className="btn btn-secondary" onClick={handleCopyFixedFromPrevious} title="Copiar contas fixas do mês anterior">
            <Copy size={15} /> Copiar Fixos
          </button>
          <button className="btn btn-primary" onClick={() => setModalState({ open: true, item: null })}>
            <Plus size={16} /> Novo Gasto
          </button>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="card filter-card">
        <div className="filter-top">
          <div className="search-box">
            <Search size={16} />
            <input
              type="text"
              placeholder="Buscar descrição (ex: Nubank, Aluguel, Mercado...)"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="filter-selects">
            <select value={yearFilter} onChange={(e) => setYearFilter(e.target.value)}>
              {availableYears.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
              <option value="all">Todos os anos</option>
            </select>

            {viewMode === 'list' && (
              <>
                <select value={monthFilter} onChange={(e) => setMonthFilter(e.target.value)}>
                  <option value="all">Todos os meses</option>
                  {MONTH_SHORT.map((m, i) => (
                    <option key={m} value={String(i + 1).padStart(2, '0')}>{m}</option>
                  ))}
                </select>

                <select value={accountFilter} onChange={(e) => setAccountFilter(e.target.value)}>
                  <option value="all">Todas contas/cartões</option>
                  {db.accounts.map((a) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>

                <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
                  <option value="all">Todos os tipos</option>
                  <option value="card">Fatura de Cartão</option>
                  <option value="fixed">Fixo</option>
                  <option value="variable">Variável</option>
                </select>

                <button className="btn btn-ghost btn-sm" onClick={resetFilters} title="Limpar filtros">
                  <RotateCcw size={14} /> Limpar
                </button>
              </>
            )}
          </div>
        </div>

        {viewMode === 'list' && (
          <div className="category-filter-pills">
            <span className="filter-label"><Filter size={13} /> Categorias:</span>
            <button
              className={`cat-pill ${categoryFilter === 'all' ? 'active' : ''}`}
              onClick={() => setCategoryFilter('all')}
            >
              Todas
            </button>
            {db.categories.map((cat) => (
              <button
                key={cat.id}
                className={`cat-pill ${categoryFilter === cat.id ? 'active' : ''}`}
                onClick={() => setCategoryFilter(categoryFilter === cat.id ? 'all' : cat.id)}
              >
                <span className="color-dot" style={{ background: cat.color }} />
                {cat.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {viewMode === 'list' ? (
        <div className="card">
          <div className="summary-strip">
            <span><strong>{filteredExpenses.length}</strong> lançamentos encontrados</span>
            <span>Total filtrado: <strong className="text-accent sensitive">{formatBRL(filteredTotal)}</strong></span>
          </div>

          {filteredExpenses.length === 0 ? (
            <div className="empty-state">
              Nenhum gasto encontrado com esses filtros. Clique em <b>Novo Gasto</b> para adicionar.
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Data</th>
                    <th>Descrição</th>
                    <th>Categoria</th>
                    <th>Conta / Cartão</th>
                    <th>Tipo</th>
                    <th className="num">Valor</th>
                    <th className="actions-col">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredExpenses.map((item) => {
                    const cat = catMap.get(item.categoryId);
                    const acc = accMap.get(item.accountId);
                    return (
                      <tr key={item.id}>
                        <td className="mono">{formatDateBR(item.date)}</td>
                        <td>
                          <strong>{item.description}</strong>
                        </td>
                        <td>
                          <span className="badge-cat">
                            <span className="color-dot" style={{ background: cat?.color || '#64748b' }} />
                            {cat?.name || 'Outros'}
                          </span>
                        </td>
                        <td>{acc?.name || item.accountId}</td>
                        <td>
                          <span className={`type-pill ${item.type}`}>
                            {item.type === 'card' ? 'Cartão' : item.type === 'fixed' ? 'Fixo' : 'Variável'}
                          </span>
                        </td>
                        <td className="num mono sensitive"><strong>{formatBRL(item.amount)}</strong></td>
                        <td className="actions-col">
                          <button
                            className="icon-btn"
                            title="Editar"
                            onClick={() => setModalState({ open: true, item })}
                          >
                            <Edit3 size={15} />
                          </button>
                          <button
                            className="icon-btn danger"
                            title="Excluir"
                            onClick={() => onDeleteExpense(item.id)}
                          >
                            <Trash2 size={15} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="card">
          <div className="summary-strip">
            <span>Visão Planilha — <strong>{sheetYear}</strong> (clique em qualquer valor de cartão para editar inline)</span>
            <span>Total Anual: <strong className="text-accent sensitive">{formatBRL(sheetRows.reduce((s, r) => s + r.total, 0))}</strong></span>
          </div>
          <div className="table-wrap">
            <table className="data-table sheet-table">
              <thead>
                <tr>
                  <th>Mês</th>
                  {sheetColumns.map((acc) => (
                    <th key={acc.id} className="num">{acc.name}</th>
                  ))}
                  <th className="num">Cartões</th>
                  <th className="num">Fixos/Outros</th>
                  <th className="num">Total Mês</th>
                </tr>
              </thead>
              <tbody>
                {sheetRows.map((row) => (
                  <tr key={row.monthKey}>
                    <td><strong>{row.mLabel}</strong></td>
                    {sheetColumns.map((acc) => {
                      const isEditing = editingCell === `${row.monthKey}:${acc.id}`;
                      const val = row.cardValues[acc.id] || 0;
                      return (
                        <td
                          key={acc.id}
                          className="num mono editable-cell"
                          onClick={() => {
                            if (!isEditing) {
                              setEditingCell(`${row.monthKey}:${acc.id}`);
                              setCellValue(val ? String(val) : '');
                            }
                          }}
                        >
                          {isEditing ? (
                            <input
                              type="number"
                              step="0.01"
                              autoFocus
                              className="inline-input"
                              value={cellValue}
                              onChange={(e) => setCellValue(e.target.value)}
                              onBlur={() => handleSaveSheetCell(row.monthKey, acc)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleSaveSheetCell(row.monthKey, acc);
                                if (e.key === 'Escape') setEditingCell(null);
                              }}
                            />
                          ) : val > 0 ? (
                            <span className="sensitive">{formatBRL(val)}</span>
                          ) : (
                            <span className="muted-dash">—</span>
                          )}
                        </td>
                      );
                    })}
                    <td className="num mono sensitive">{formatBRL(row.cardsTotal)}</td>
                    <td className="num mono sensitive">{formatBRL(row.otherTotal)}</td>
                    <td className="num mono sensitive"><strong>{formatBRL(row.total)}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {modalState.open && (
        <ExpenseModal
          isOpen={modalState.open}
          initialExpense={modalState.item}
          onClose={() => setModalState({ open: false, item: null })}
          onSave={onSaveExpense}
          categories={db.categories}
          accounts={db.accounts}
        />
      )}
    </div>
  );
}
