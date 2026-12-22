export const MONTH_SHORT = [
  'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun',
  'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez',
];

export const MONTH_FULL = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

const brlFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

export function formatBRL(value) {
  const num = Number(value || 0);
  return brlFormatter.format(Number.isFinite(num) ? num : 0);
}

export function formatCompactBRL(value) {
  const num = Number(value || 0);
  if (Math.abs(num) >= 1000000) {
    return `R$ ${(num / 1000000).toFixed(1).replace('.', ',')}M`;
  }
  if (Math.abs(num) >= 1000) {
    return `R$ ${(num / 1000).toFixed(1).replace('.', ',')}k`;
  }
  return formatBRL(num);
}

export function formatMonthLabel(monthStr) {
  if (!monthStr || !monthStr.includes('-')) return monthStr || '';
  const [year, m] = monthStr.split('-');
  const idx = parseInt(m, 10) - 1;
  return `${MONTH_SHORT[idx] || m}/${year}`;
}

export function formatDateBR(dateStr) {
  if (!dateStr) return '';
  const parts = dateStr.split('T')[0].split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatDateTimeBR(isoStr) {
  if (!isoStr) return 'Nunca';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return 'Nunca';
  return d.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function uid(prefix = 'id') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function snapshotTotal(snapshot) {
  if (!snapshot || !snapshot.balances) return 0;
  return Object.values(snapshot.balances).reduce((sum, v) => sum + (Number(v) || 0), 0);
}
