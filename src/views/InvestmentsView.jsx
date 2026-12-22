import React, { useMemo, useState } from 'react';
import { Plus, Trash2, TrendingUp, TrendingDown, Coins, X } from 'lucide-react';
import { formatBRL, formatDateBR, snapshotTotal, uid } from '../utils/format';
import { PatrimonyLineChart, CategoryDonutChart } from '../components/Charts';

export default function InvestmentsView({
  db,
  onSaveSnapshot,
  onDeleteSnapshot,
  onSaveDividend,
  onDeleteDividend,
}) {
  const [snapModal, setSnapModal] = useState(false);
  const [divModal, setDivModal] = useState(false);

  const sortedSnapshots = useMemo(
    () => [...db.investmentSnapshots].sort((a, b) => a.date.localeCompare(b.date)),
    [db.investmentSnapshots]
  );

  const latest = sortedSnapshots[sortedSnapshots.length - 1] || null;
  const previous = sortedSnapshots.length > 1 ? sortedSnapshots[sortedSnapshots.length - 2] : null;
  const first = sortedSnapshots[0] || null;

  const latestTotal = snapshotTotal(latest);
  const prevTotal = snapshotTotal(previous);
  const lastDiff = previous ? latestTotal - prevTotal : 0;
  const totalGrowth = first && latest ? latestTotal - snapshotTotal(first) : 0;

  const totalDividends = useMemo(
    () => db.dividends.reduce((s, d) => s + Number(d.amount || 0), 0),
    [db.dividends]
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

  const brokerBreakdown = useMemo(() => {
    if (!latest) return [];
    return db.brokers
      .map((b) => ({
        id: b.id,
        name: b.name,
        color: b.color,
        amount: Number(latest.balances?.[b.id] || 0),
      }))
      .filter((b) => b.amount > 0)
      .sort((a, b) => b.amount - a.amount);
  }, [latest, db.brokers]);

  const [snapDate, setSnapDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [snapBalances, setSnapBalances] = useState(() => {
    const init = {};
    db.brokers.forEach((b) => {
      init[b.id] = latest?.balances?.[b.id] ?? 0;
    });
    return init;
  });

  const openSnapModal = () => {
    const init = {};
    db.brokers.forEach((b) => {
      init[b.id] = latest?.balances?.[b.id] ?? 0;
    });
    setSnapBalances(init);
    setSnapDate(new Date().toISOString().slice(0, 10));
    setSnapModal(true);
  };

  const handleSaveSnap = (e) => {
    e.preventDefault();
    const cleaned = {};
    for (const b of db.brokers) {
      const v = parseFloat(String(snapBalances[b.id] || 0).replace(',', '.'));
      cleaned[b.id] = Number.isNaN(v) ? 0 : Math.round(v * 100) / 100;
    }
    onSaveSnapshot({
      id: `inv-${snapDate}`,
      date: snapDate,
      balances: cleaned,
      note: '',
    });
    setSnapModal(false);
  };

  const [divForm, setDivForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    broker: db.brokers[0]?.id || 'XP',
    amount: '',
    note: '',
  });

  const handleSaveDiv = (e) => {
    e.preventDefault();
    const amt = parseFloat(String(divForm.amount).replace(',', '.'));
    if (Number.isNaN(amt) || amt <= 0) return;
    onSaveDividend({
      id: uid('div'),
      date: divForm.date,
      broker: divForm.broker,
      amount: Math.round(amt * 100) / 100,
      note: divForm.note.trim() || `Dividendos ${divForm.broker}`,
    });
    setDivForm({ ...divForm, amount: '', note: '' });
    setDivModal(false);
  };

  return (
    <div className="view-stack">
      <div className="view-header">
        <div>
          <h1>Investimentos & Patrimônio</h1>
          <p className="subtitle">Acompanhe saldos por corretora, variação mensal e dividendos</p>
        </div>
        <div className="header-actions">
          <button className="btn btn-secondary" onClick={() => setDivModal(true)}>
            <Coins size={16} /> Registrar Dividendo
          </button>
          <button className="btn btn-primary" onClick={openSnapModal}>
            <Plus size={16} /> Atualizar Saldos
          </button>
        </div>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-top">
            <span>Patrimônio Total</span>
            <TrendingUp size={18} className="kpi-icon green" />
          </div>
          <strong className="kpi-value sensitive">{formatBRL(latestTotal)}</strong>
          <small className="kpi-sub">{latest ? `Atualizado em ${formatDateBR(latest.date)}` : 'Sem dados'}</small>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span>Última Variação</span>
            {lastDiff >= 0 ? <TrendingUp size={18} className="kpi-icon green" /> : <TrendingDown size={18} className="kpi-icon red" />}
          </div>
          <strong className={`kpi-value sensitive ${lastDiff >= 0 ? 'pos' : 'neg'}`}>
            {lastDiff >= 0 ? '+' : ''}{formatBRL(lastDiff)}
          </strong>
          <small className="kpi-sub">Diferença vs registro anterior</small>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span>Crescimento Acumulado</span>
            <TrendingUp size={18} className="kpi-icon blue" />
          </div>
          <strong className="kpi-value pos sensitive">+{formatBRL(totalGrowth)}</strong>
          <small className="kpi-sub">{first ? `Desde ${formatDateBR(first.date)}` : ''}</small>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span>Total de Dividendos</span>
            <Coins size={18} className="kpi-icon amber" />
          </div>
          <strong className="kpi-value sensitive">{formatBRL(totalDividends)}</strong>
          <small className="kpi-sub">{db.dividends.length} recebimentos registrados</small>
        </div>
      </div>

      <div className="charts-grid">
        <div className="card">
          <div className="card-header">
            <div>
              <h3>Evolução Patrimonial</h3>
              <p className="card-sub">Histórico completo de saldos</p>
            </div>
          </div>
          <PatrimonyLineChart points={patrimonyPoints} />
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3>Distribuição Atual por Corretora</h3>
              <p className="card-sub">{latest ? formatDateBR(latest.date) : 'Sem registro'}</p>
            </div>
          </div>
          <CategoryDonutChart items={brokerBreakdown} />
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div>
            <h3>Histórico de Saldos</h3>
            <p className="card-sub">Mesma estrutura da sua planilha (XP, C6, PB, MP, Total e Diferença)</p>
          </div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Data</th>
                {db.brokers.map((b) => (
                  <th key={b.id} className="num">{b.id}</th>
                ))}
                <th className="num">Total</th>
                <th className="num">Diferença</th>
                <th className="actions-col">Ações</th>
              </tr>
            </thead>
            <tbody>
              {[...patrimonyPoints].reverse().map((pt) => {
                const snap = sortedSnapshots.find((s) => s.date === pt.date);
                return (
                  <tr key={pt.date}>
                    <td className="mono"><strong>{formatDateBR(pt.date)}</strong></td>
                    {db.brokers.map((b) => (
                      <td key={b.id} className="num mono sensitive">
                        {formatBRL(snap?.balances?.[b.id] || 0)}
                      </td>
                    ))}
                    <td className="num mono sensitive"><strong>{formatBRL(pt.total)}</strong></td>
                    <td className={`num mono sensitive ${pt.diff === null ? '' : pt.diff >= 0 ? 'pos' : 'neg'}`}>
                      {pt.diff === null ? '—' : `${pt.diff >= 0 ? '+' : ''}${formatBRL(pt.diff)}`}
                    </td>
                    <td className="actions-col">
                      <button
                        className="icon-btn danger"
                        title="Excluir registro"
                        onClick={() => snap && onDeleteSnapshot(snap.id)}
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
      </div>

      <div className="card">
        <div className="card-header">
          <div>
            <h3>Dividendos Recebidos</h3>
            <p className="card-sub">Proventos lançados por corretora</p>
          </div>
        </div>
        {db.dividends.length === 0 ? (
          <div className="empty-state">Nenhum dividendo registrado.</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Corretora</th>
                  <th>Observação</th>
                  <th className="num">Valor</th>
                  <th className="actions-col">Ações</th>
                </tr>
              </thead>
              <tbody>
                {[...db.dividends]
                  .sort((a, b) => b.date.localeCompare(a.date))
                  .map((d) => (
                    <tr key={d.id}>
                      <td className="mono">{formatDateBR(d.date)}</td>
                      <td><strong>{d.broker}</strong></td>
                      <td>{d.note}</td>
                      <td className="num mono pos sensitive"><strong>+{formatBRL(d.amount)}</strong></td>
                      <td className="actions-col">
                        <button
                          className="icon-btn danger"
                          onClick={() => onDeleteDividend(d.id)}
                          title="Excluir"
                        >
                          <Trash2 size={15} />
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {snapModal && (
        <div className="modal-backdrop" onClick={() => setSnapModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Atualizar Saldos de Investimentos</h3>
              <button className="icon-btn" onClick={() => setSnapModal(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveSnap} className="modal-form">
              <label className="field">
                <span>Data de Referência</span>
                <input
                  type="date"
                  required
                  value={snapDate}
                  onChange={(e) => setSnapDate(e.target.value)}
                />
              </label>

              <div className="form-row-2">
                {db.brokers.map((b) => (
                  <label key={b.id} className="field">
                    <span>{b.name} ({b.id})</span>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={snapBalances[b.id] ?? ''}
                      onChange={(e) =>
                        setSnapBalances({ ...snapBalances, [b.id]: e.target.value })
                      }
                    />
                  </label>
                ))}
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-ghost" onClick={() => setSnapModal(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary">
                  Salvar Saldos
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {divModal && (
        <div className="modal-backdrop" onClick={() => setDivModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Registrar Dividendo</h3>
              <button className="icon-btn" onClick={() => setDivModal(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveDiv} className="modal-form">
              <div className="form-row-2">
                <label className="field">
                  <span>Valor (R$)</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    autoFocus
                    value={divForm.amount}
                    onChange={(e) => setDivForm({ ...divForm, amount: e.target.value })}
                  />
                </label>
                <label className="field">
                  <span>Data</span>
                  <input
                    type="date"
                    required
                    value={divForm.date}
                    onChange={(e) => setDivForm({ ...divForm, date: e.target.value })}
                  />
                </label>
              </div>

              <label className="field">
                <span>Corretora</span>
                <select
                  value={divForm.broker}
                  onChange={(e) => setDivForm({ ...divForm, broker: e.target.value })}
                >
                  {db.brokers.map((b) => (
                    <option key={b.id} value={b.id}>{b.name} ({b.id})</option>
                  ))}
                </select>
              </label>

              <label className="field">
                <span>Observação (opcional)</span>
                <input
                  type="text"
                  placeholder="Ex: FIIs, Ações..."
                  value={divForm.note}
                  onChange={(e) => setDivForm({ ...divForm, note: e.target.value })}
                />
              </label>

              <div className="modal-footer">
                <button type="button" className="btn btn-ghost" onClick={() => setDivModal(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary">
                  Salvar Dividendo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
