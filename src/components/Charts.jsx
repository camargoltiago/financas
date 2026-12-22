import React, { useState } from 'react';
import { formatBRL, formatCompactBRL, formatDateBR } from '../utils/format';

export function MonthlyBarChart({ data, height = 220 }) {
  const [hovered, setHovered] = useState(null);

  if (!data || data.length === 0) {
    return <div className="empty-chart">Sem dados para exibir no período.</div>;
  }

  const maxVal = Math.max(...data.map((d) => d.total), 100);
  const w = 680;
  const h = height;
  const pad = { top: 20, right: 16, bottom: 32, left: 56 };
  const innerW = w - pad.left - pad.right;
  const innerH = h - pad.top - pad.bottom;
  const barStep = innerW / data.length;
  const barW = Math.min(34, Math.max(12, barStep * 0.58));

  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => ({
    val: maxVal * t,
    y: pad.top + innerH * (1 - t),
  }));

  return (
    <div className="chart-wrap">
      <svg viewBox={`0 0 ${w} ${h}`} className="svg-chart" role="img" aria-label="Evolução mensal de gastos">
        {ticks.map((t, i) => (
          <g key={i}>
            <line
              x1={pad.left}
              x2={w - pad.right}
              y1={t.y}
              y2={t.y}
              stroke="var(--border-subtle)"
              strokeDasharray="3 3"
            />
            <text
              x={pad.left - 8}
              y={t.y + 4}
              textAnchor="end"
              fontSize="10"
              fill="var(--text-muted)"
              className="sensitive"
            >
              {formatCompactBRL(t.val)}
            </text>
          </g>
        ))}

        {data.map((d, i) => {
          const cx = pad.left + barStep * i + barStep / 2;
          const x = cx - barW / 2;
          const totalH = (d.total / maxVal) * innerH;
          const cardH = (d.cards / maxVal) * innerH;
          const fixedH = Math.max(0, totalH - cardH);
          const yCard = pad.top + innerH - cardH;
          const yFixed = yCard - fixedH;
          const isHover = hovered === i;

          return (
            <g
              key={d.label}
              onMouseEnter={() => setHovered(i)}
              onMouseLeave={() => setHovered(null)}
              style={{ cursor: 'pointer' }}
            >
              <rect
                x={x}
                y={yFixed}
                width={barW}
                height={Math.max(0, fixedH)}
                rx={fixedH > 3 ? 4 : 0}
                fill="#3b82f6"
                opacity={isHover ? 1 : 0.85}
              />
              <rect
                x={x}
                y={yCard}
                width={barW}
                height={Math.max(0, cardH)}
                rx={fixedH <= 0 && cardH > 3 ? 4 : 2}
                fill="#10b981"
                opacity={isHover ? 1 : 0.9}
              />
              <text
                x={cx}
                y={h - 10}
                textAnchor="middle"
                fontSize="10.5"
                fill={isHover ? 'var(--text-primary)' : 'var(--text-muted)'}
                fontWeight={isHover ? '600' : '400'}
              >
                {d.label}
              </text>
            </g>
          );
        })}
      </svg>

      {hovered !== null && data[hovered] && (
        <div className="chart-tooltip">
          <strong>{data[hovered].fullLabel || data[hovered].label}</strong>
          <span className="sensitive">Total: {formatBRL(data[hovered].total)}</span>
          <span className="dot-row sensitive"><i style={{ background: '#10b981' }} />Cartões: {formatBRL(data[hovered].cards)}</span>
          <span className="dot-row sensitive"><i style={{ background: '#3b82f6' }} />Fixos/Outros: {formatBRL(data[hovered].other)}</span>
        </div>
      )}
    </div>
  );
}

export function CategoryDonutChart({ items }) {
  const [hovered, setHovered] = useState(null);
  const total = items.reduce((s, x) => s + x.amount, 0);

  if (!items || items.length === 0 || total <= 0) {
    return <div className="empty-chart">Sem gastos categorizados neste filtro.</div>;
  }

  const size = 180;
  const cx = size / 2;
  const cy = size / 2;
  const r = 64;
  const strokeW = 24;
  const circumference = 2 * Math.PI * r;

  let cumulative = 0;
  const segments = items.map((item) => {
    const pct = item.amount / total;
    const len = pct * circumference;
    const offset = -cumulative * circumference;
    cumulative += pct;
    return { ...item, pct, len, offset };
  });

  const active = hovered !== null ? segments[hovered] : null;

  return (
    <div className="donut-layout">
      <div className="donut-svg-wrap">
        <svg viewBox={`0 0 ${size} ${size}`} width={170} height={170}>
          <circle
            cx={cx}
            cy={cy}
            r={r}
            fill="none"
            stroke="var(--border-subtle)"
            strokeWidth={strokeW}
          />
          {segments.map((seg, i) => (
            <circle
              key={seg.id}
              cx={cx}
              cy={cy}
              r={r}
              fill="none"
              stroke={seg.color}
              strokeWidth={hovered === i ? strokeW + 4 : strokeW}
              strokeDasharray={`${seg.len} ${circumference}`}
              strokeDashoffset={seg.offset}
              transform={`rotate(-90 ${cx} ${cy})`}
              onMouseEnter={() => setHovered(i)}
              onMouseLeave={() => setHovered(null)}
              style={{ transition: 'stroke-width 0.15s ease', cursor: 'pointer' }}
            />
          ))}
        </svg>
        <div className="donut-center">
          <small>{active ? active.name : 'Total'}</small>
          <strong className="sensitive">{formatCompactBRL(active ? active.amount : total)}</strong>
          {active && <span>{(active.pct * 100).toFixed(1)}%</span>}
        </div>
      </div>

      <div className="donut-legend">
        {segments.map((seg, i) => (
          <div
            key={seg.id}
            className={`legend-item ${hovered === i ? 'active' : ''}`}
            onMouseEnter={() => setHovered(i)}
            onMouseLeave={() => setHovered(null)}
          >
            <span className="legend-dot" style={{ background: seg.color }} />
            <span className="legend-name">{seg.name}</span>
            <span className="legend-pct">{(seg.pct * 100).toFixed(0)}%</span>
            <span className="legend-val sensitive">{formatBRL(seg.amount)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function PatrimonyLineChart({ points, height = 220 }) {
  const [hovered, setHovered] = useState(null);

  if (!points || points.length === 0) {
    return <div className="empty-chart">Sem registros de patrimônio.</div>;
  }

  const values = points.map((p) => p.total);
  const minVal = Math.min(...values) * 0.96;
  const maxVal = Math.max(...values) * 1.02;
  const range = Math.max(maxVal - minVal, 1);

  const w = 680;
  const h = height;
  const pad = { top: 20, right: 18, bottom: 32, left: 62 };
  const innerW = w - pad.left - pad.right;
  const innerH = h - pad.top - pad.bottom;

  const coords = points.map((p, i) => {
    const x = points.length === 1 ? pad.left + innerW / 2 : pad.left + (i / (points.length - 1)) * innerW;
    const y = pad.top + innerH - ((p.total - minVal) / range) * innerH;
    return { ...p, x, y };
  });

  const linePath = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x} ${c.y}`).join(' ');
  const areaPath = `${linePath} L ${coords[coords.length - 1].x} ${pad.top + innerH} L ${coords[0].x} ${pad.top + innerH} Z`;

  const ticks = [0, 0.33, 0.66, 1].map((t) => ({
    val: minVal + range * t,
    y: pad.top + innerH * (1 - t),
  }));

  const labelStep = Math.max(1, Math.ceil(coords.length / 7));

  return (
    <div className="chart-wrap">
      <svg viewBox={`0 0 ${w} ${h}`} className="svg-chart" role="img" aria-label="Evolução patrimonial">
        <defs>
          <linearGradient id="patrimonyGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#10b981" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#10b981" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {ticks.map((t, i) => (
          <g key={i}>
            <line
              x1={pad.left}
              x2={w - pad.right}
              y1={t.y}
              y2={t.y}
              stroke="var(--border-subtle)"
              strokeDasharray="3 3"
            />
            <text x={pad.left - 8} y={t.y + 4} textAnchor="end" fontSize="10" fill="var(--text-muted)" className="sensitive">
              {formatCompactBRL(t.val)}
            </text>
          </g>
        ))}

        {coords.length > 1 && <path d={areaPath} fill="url(#patrimonyGrad)" />}
        {coords.length > 1 && (
          <path d={linePath} fill="none" stroke="#10b981" strokeWidth="2.5" strokeLinejoin="round" />
        )}

        {coords.map((c, i) => (
          <g
            key={c.date}
            onMouseEnter={() => setHovered(i)}
            onMouseLeave={() => setHovered(null)}
            style={{ cursor: 'pointer' }}
          >
            <circle cx={c.x} cy={c.y} r={hovered === i ? 6 : 3.5} fill="#10b981" stroke="var(--bg-card)" strokeWidth="2" />
            <circle cx={c.x} cy={c.y} r={14} fill="transparent" />
            {i % labelStep === 0 && (
              <text x={c.x} y={h - 10} textAnchor="middle" fontSize="10" fill="var(--text-muted)">
                {c.date.slice(2, 7).replace('-', '/')}
              </text>
            )}
          </g>
        ))}
      </svg>

      {hovered !== null && coords[hovered] && (
        <div className="chart-tooltip">
          <strong>{formatDateBR(coords[hovered].date)}</strong>
          <span className="sensitive">Patrimônio: {formatBRL(coords[hovered].total)}</span>
          {coords[hovered].diff !== null && (
            <span className="sensitive" style={{ color: coords[hovered].diff >= 0 ? '#34d399' : '#f87171' }}>
              Variação: {coords[hovered].diff >= 0 ? '+' : ''}{formatBRL(coords[hovered].diff)}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
