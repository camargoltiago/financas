import React, { useMemo, useState } from 'react';
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  CreditCard,
  Coins,
  Calendar,
  ArrowUpRight,
  Plus,
} from 'lucide-react';
import {
  formatBRL,
  formatDateBR,
  MONTH_SHORT,
  snapshotTotal,
} from '../utils/format';
import {
  MonthlyBarChart,
  CategoryDonutChart,
  PatrimonyLineChart,
} from '../components/Charts';

export default function DashboardView({ db, onNavigate, onQuickAdd }) {
  const availableYears = useMemo(() => {
    const years = new Set(db.expenses.map((e) => e.month?.slice(0, 4)).filter(Boolean));
    db.investmentSnapshots.forEach((s) => years.add(s.date.slice(0, 4)));
    return Array.from(years).sort().reverse();
  }, [db.expenses, db.investmentSnapshots]);

  const [selectedYear, setSelectedYear] = useState(() => availableYears[0] || '2026');

  const yearExpenses = useMemo(
    () =>
      selectedYear === 'all'
        ? db.expenses
        : db.expenses.filter((e) => e.month?.startsWith(selectedYear)),
    [db.expenses, selectedYear]
  );

  const totalSpent = useMemo(
    () => yearExpenses.reduce((sum, e) => sum + Number(e.amount || 0), 0),
    [yearExpenses]
  );

  const monthlySeries = useMemo(() => {
    if (selectedYear === 'all') {
      const byMonth = new Map();
      for (const e of db.expenses) {
        if (!e.month) continue;
        const cur = byMonth.get(e.month) || { label: e.month, fullLabel: e.month, total: 0, cards: 0, other: 0 };
        const amt = Number(e.amount || 0);
        cur.total += amt;
        if (e.type === 'card' || e.categoryId === 'cartao') cur.cards += amt;
        else cur.other += amt;
        byMonth.set(e.month, cur);
      }
      return Array.from(byMonth.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .slice(-12)
        .map(([, v]) => ({ ...v, label: v.label.slice(2).replace('-', '/') }));
    }

    return MONTH_SHORT.map((mName, idx) => {
      const mKey = `${selectedYear}-${String(idx + 1).padStart(2, '0')}`;
      const items = yearExpenses.filter((e) => e.month === mKey);
      const cards = items
        .filter((e) => e.type === 'card' || e.categoryId === 'cartao')
        .reduce((s, e) => s + Number(e.amount || 0), 0);
      const total = items.reduce((s, e) => s + Number(e.amount || 0), 0);
      return {
        label: mName,
        fullLabel: `${mName}/${selectedYear}`,
        total,
        cards,
        other: Math.max(0, total - cards),
      };
    });
  }, [db.expenses, yearExpenses, selectedYear]);

  const activeMonthsCount = useMemo(() => {
    const monthsWithSpend = new Set(yearExpenses.filter((e) => e.amount > 0).map((e) => e.month));
    return Math.max(1, monthsWithSpend.size);
  }, [yearExpenses]);

  const monthlyAverage = totalSpent / activeMonthsCount;

  const categoryBreakdown = useMemo(() => {
    const catMap = new Map(db.categories.map((c) => [c.id, c]));
    const totals = new Map();
    for (const e of yearExpenses) {
      const cur = totals.get(e.categoryId) || 0;
      totals.set(e.categoryId, cur + Number(e.amount || 0));
    }
    return Array.from(totals.entries())
      .map(([id, amount]) => {
        const cat = catMap.get(id) || { id, name: 'Outros', color: '#64748b' };
        return { id, name: cat.name, color: cat.color, amount };
      })
      .filter((x) => x.amount > 0)
      .sort((a, b) => b.amount - a.amount);
  }, [yearExpenses, db.categories]);

  const sortedSnapshots = useMemo(
    () => [...db.investmentSnapshots].sort((a, b) => a.date.localeCompare(b.date)),
    [db.investmentSnapshots]
  );

  const patrimonyPoints = useMemo(() => {
    return sortedSnapshots.map((snap, idx) => {
      const total = snapshotTotal(snap);
      const prev = idx > 0 ? snapshotTotal(sortedSnapshots[idx - 1]) : null;
      return {
        date: snap.date,
        total,
        diff: prev !== null ? total - prev : null,
      };
    });
  }, [sortedSnapshots]);

  const latestPatrimony = patrimonyPoints[patrimonyPoints.length - 1] || null;
  const yearDividends = useMemo(() => {
    const list =
      selectedYear === 'all'
        ? db.dividends
        : db.dividends.filter((d) => d.date.startsWith(selectedYear));
    return list.reduce((s, d) => s + Number(d.amount || 0), 0);
  }, [db.dividends, selectedYear]);

  const cards = useMemo(() => db.accounts.filter((a) => a.kind === 'card'), [db.accounts]);

  return (
    <div className="view-stack">
      <div className="view-header">
        <div>
          <h1>Visão Geral</h1>
          <p className="subtitle">Resumo dos seus gastos, cartões e evolução patrimonial (100% local)</p>
        </div>
        <div className="header-actions">
          <div className="pill-group">
            {availableYears.map((y) => (
              <button
                key={y}
                className={`pill-btn ${selectedYear === y ? 'active' : ''}`}
                onClick={() => setSelectedYear(y)}
              >
                {y}
              </button>
            ))}
            <button
              className={`pill-btn ${selectedYear === 'all' ? 'active' : ''}`}
              onClick={() => setSelectedYear('all')}
            >
              Todos
            </button>
          </div>
          <button className="btn btn-primary" onClick={onQuickAdd}>
            <Plus size={16} /> Novo Gasto
          </button>
        </div>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-top">
            <span>Total Gasto ({selectedYear === 'all' ? 'Geral' : selectedYear})</span>
            <Wallet size={18} className="kpi-icon blue" />
          </div>
          <strong className="kpi-value sensitive">{formatBRL(totalSpent)}</strong>
          <small className="kpi-sub">{yearExpenses.length} lançamentos no período</small>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span>Média Mensal</span>
            <CreditCard size={18} className="kpi-icon purple" />
          </div>
          <strong className="kpi-value sensitive">{formatBRL(monthlyAverage)}</strong>
          <small className="kpi-sub">Base: {activeMonthsCount} {activeMonthsCount === 1 ? 'mês' : 'meses'} com gasto</small>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span>Patrimônio Atual</span>
            {latestPatrimony?.diff >= 0 ? (
              <TrendingUp size={18} className="kpi-icon green" />
            ) : (
              <TrendingDown size={18} className="kpi-icon red" />
            )}
          </div>
          <strong className="kpi-value sensitive">{formatBRL(latestPatrimony?.total || 0)}</strong>
          <small className={`kpi-sub sensitive ${latestPatrimony?.diff >= 0 ? 'pos' : 'neg'}`}>
            {latestPatrimony?.diff !== null && latestPatrimony?.diff !== undefined
              ? `${latestPatrimony.diff >= 0 ? '+' : ''}${formatBRL(latestPatrimony.diff)} vs registro anterior`
              : 'Sem variação anterior'}
          </small>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span>Dividendos ({selectedYear === 'all' ? 'Total' : selectedYear})</span>
            <Coins size={18} className="kpi-icon amber" />
          </div>
          <strong className="kpi-value sensitive">{formatBRL(yearDividends)}</strong>
          <small className="kpi-sub">
            {latestPatrimony ? `Último saldo: ${formatDateBR(latestPatrimony.date)}` : 'Sem snapshots'}
          </small>
        </div>
      </div>

      <div className="charts-grid">
        <div className="card">
          <div className="card-header">
            <div>
              <h3>Evolução Mensal de Gastos</h3>
              <p className="card-sub">Cartões (verde) vs Contas Fixas & Outros (azul)</p>
            </div>
            <button className="btn-link" onClick={() => onNavigate('expenses')}>
              Ver detalhes <ArrowUpRight size={14} />
            </button>
          </div>
          <MonthlyBarChart data={monthlySeries} />
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3>Gastos por Categoria</h3>
              <p className="card-sub">Distribuição no período selecionado</p>
            </div>
            <button className="btn-link" onClick={() => onNavigate('categories')}>
              Gerenciar <ArrowUpRight size={14} />
            </button>
          </div>
          <CategoryDonutChart items={categoryBreakdown} />
        </div>
      </div>

      <div className="charts-grid">
        <div className="card">
          <div className="card-header">
            <div>
              <h3>Evolução do Patrimônio</h3>
              <p className="card-sub">Soma de todas as corretoras e contas</p>
            </div>
            <button className="btn-link" onClick={() => onNavigate('investments')}>
              Investimentos <ArrowUpRight size={14} />
            </button>
          </div>
          <PatrimonyLineChart points={patrimonyPoints} />
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3>Datas dos Cartões</h3>
              <p className="card-sub">Fechamento e vencimento cadastrados</p>
            </div>
            <Calendar size={18} className="text-muted" />
          </div>
          <div className="cards-schedule">
            {cards.map((c) => (
              <div key={c.id} className="schedule-row">
                <div className="schedule-left">
                  <span className="color-dot" style={{ background: c.color }} />
                  <strong>{c.name}</strong>
                </div>
                <div className="schedule-dates">
                  <span>Fecha dia <b>{c.closingDay || '—'}</b></span>
                  <span>Paga dia <b>{c.dueDay || '—'}</b></span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
