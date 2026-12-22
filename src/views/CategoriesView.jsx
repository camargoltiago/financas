import React, { useState } from 'react';
import { Plus, Trash2, Tag, CreditCard, Landmark } from 'lucide-react';
import { uid } from '../utils/format';

const COLOR_PRESETS = [
  '#10b981', '#3b82f6', '#8b5cf6', '#ef4444',
  '#f59e0b', '#06b6d4', '#ec4899', '#f97316',
  '#6366f1', '#14b8a6', '#64748b',
];

export default function CategoriesView({
  db,
  onSaveCategory,
  onDeleteCategory,
  onSaveAccount,
  onDeleteAccount,
  onSaveBroker,
  onDeleteBroker,
}) {
  const [catName, setCatName] = useState('');
  const [catColor, setCatColor] = useState(COLOR_PRESETS[0]);

  const [accName, setAccName] = useState('');
  const [accKind, setAccKind] = useState('card');
  const [accClosing, setAccClosing] = useState('');
  const [accDue, setAccDue] = useState('');
  const [accColor, setAccColor] = useState('#8b5cf6');

  const [brokerCode, setBrokerCode] = useState('');
  const [brokerName, setBrokerName] = useState('');
  const [brokerColor, setBrokerColor] = useState('#10b981');

  const handleAddCat = (e) => {
    e.preventDefault();
    if (!catName.trim()) return;
    onSaveCategory({
      id: uid('cat'),
      name: catName.trim(),
      color: catColor,
      icon: 'Tag',
    });
    setCatName('');
  };

  const handleAddAcc = (e) => {
    e.preventDefault();
    if (!accName.trim()) return;
    onSaveAccount({
      id: uid('acc'),
      name: accName.trim(),
      kind: accKind,
      closingDay: accKind === 'card' && accClosing ? Number(accClosing) : null,
      dueDay: accKind === 'card' && accDue ? Number(accDue) : null,
      color: accColor,
    });
    setAccName('');
    setAccClosing('');
    setAccDue('');
  };

  const handleAddBroker = (e) => {
    e.preventDefault();
    if (!brokerCode.trim()) return;
    const code = brokerCode.trim().toUpperCase();
    onSaveBroker({
      id: code,
      name: brokerName.trim() || code,
      color: brokerColor,
    });
    setBrokerCode('');
    setBrokerName('');
  };

  return (
    <div className="view-stack">
      <div className="view-header">
        <div>
          <h1>Categorias, Cartões & Corretoras</h1>
          <p className="subtitle">Personalize como seus gastos e investimentos são organizados e filtrados</p>
        </div>
      </div>

      <div className="manage-grid">
        {/* Categories */}
        <div className="card">
          <div className="card-header">
            <div>
              <h3><Tag size={17} /> Categorias de Gastos</h3>
              <p className="card-sub">Use para agrupar e filtrar lançamentos</p>
            </div>
          </div>

          <form onSubmit={handleAddCat} className="inline-add-form">
            <input
              type="text"
              placeholder="Nova categoria..."
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
            />
            <input
              type="color"
              value={catColor}
              onChange={(e) => setCatColor(e.target.value)}
              title="Cor da categoria"
            />
            <button type="submit" className="btn btn-primary btn-sm">
              <Plus size={15} /> Adicionar
            </button>
          </form>

          <div className="manage-list">
            {db.categories.map((cat) => (
              <div key={cat.id} className="manage-item">
                <div className="manage-left">
                  <span className="color-dot lg" style={{ background: cat.color }} />
                  <strong>{cat.name}</strong>
                </div>
                <button
                  className="icon-btn danger"
                  onClick={() => onDeleteCategory(cat.id)}
                  title="Excluir categoria"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Cards & Accounts */}
        <div className="card">
          <div className="card-header">
            <div>
              <h3><CreditCard size={17} /> Cartões & Contas</h3>
              <p className="card-sub">Meios de pagamento e datas de fechamento</p>
            </div>
          </div>

          <form onSubmit={handleAddAcc} className="stack-add-form">
            <div className="form-row-2">
              <input
                type="text"
                placeholder="Nome (ex: Itaú, Inter...)"
                value={accName}
                onChange={(e) => setAccName(e.target.value)}
              />
              <select value={accKind} onChange={(e) => setAccKind(e.target.value)}>
                <option value="card">Cartão de Crédito</option>
                <option value="bank">Conta / Pix / Dinheiro</option>
              </select>
            </div>
            {accKind === 'card' && (
              <div className="form-row-3">
                <input
                  type="number"
                  min="1"
                  max="31"
                  placeholder="Fecha dia"
                  value={accClosing}
                  onChange={(e) => setAccClosing(e.target.value)}
                />
                <input
                  type="number"
                  min="1"
                  max="31"
                  placeholder="Paga dia"
                  value={accDue}
                  onChange={(e) => setAccDue(e.target.value)}
                />
                <input
                  type="color"
                  value={accColor}
                  onChange={(e) => setAccColor(e.target.value)}
                />
              </div>
            )}
            <button type="submit" className="btn btn-primary btn-sm">
              <Plus size={15} /> Adicionar Conta/Cartão
            </button>
          </form>

          <div className="manage-list">
            {db.accounts.map((acc) => (
              <div key={acc.id} className="manage-item">
                <div className="manage-left">
                  <span className="color-dot lg" style={{ background: acc.color }} />
                  <div>
                    <strong>{acc.name}</strong>
                    {acc.kind === 'card' && (
                      <small className="block-sub">
                        Fecha {acc.closingDay || '—'} • Paga {acc.dueDay || '—'}
                      </small>
                    )}
                  </div>
                </div>
                <button
                  className="icon-btn danger"
                  onClick={() => onDeleteAccount(acc.id)}
                  title="Excluir conta"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Brokers */}
        <div className="card">
          <div className="card-header">
            <div>
              <h3><Landmark size={17} /> Corretoras / Contas de Investimento</h3>
              <p className="card-sub">Colunas usadas nos saldos de investimentos</p>
            </div>
          </div>

          <form onSubmit={handleAddBroker} className="inline-add-form">
            <input
              type="text"
              placeholder="Sigla (ex: BTG)"
              maxLength={8}
              style={{ maxWidth: 100 }}
              value={brokerCode}
              onChange={(e) => setBrokerCode(e.target.value)}
            />
            <input
              type="text"
              placeholder="Nome completo"
              value={brokerName}
              onChange={(e) => setBrokerName(e.target.value)}
            />
            <input
              type="color"
              value={brokerColor}
              onChange={(e) => setBrokerColor(e.target.value)}
            />
            <button type="submit" className="btn btn-primary btn-sm">
              <Plus size={15} /> Adicionar
            </button>
          </form>

          <div className="manage-list">
            {db.brokers.map((b) => (
              <div key={b.id} className="manage-item">
                <div className="manage-left">
                  <span className="color-dot lg" style={{ background: b.color }} />
                  <div>
                    <strong>{b.id}</strong>
                    <small className="block-sub">{b.name}</small>
                  </div>
                </div>
                <button
                  className="icon-btn danger"
                  onClick={() => onDeleteBroker(b.id)}
                  title="Excluir corretora"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
