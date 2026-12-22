import { formatBRL, snapshotTotal, uid } from './format';

const GEMINI_CFG_KEY = 'financas_pwa_gemini_cfg_v1';
const GEMINI_CHAT_KEY = 'financas_pwa_ai_chat_v1';

export const DEFAULT_GEMINI_MODEL = 'gemini-helium';

export function loadGeminiConfig() {
  try {
    const raw = localStorage.getItem(GEMINI_CFG_KEY);
    if (!raw) {
      return { apiKey: '', model: DEFAULT_GEMINI_MODEL };
    }
    const parsed = JSON.parse(raw);
    return {
      apiKey: parsed.apiKey || '',
      model: parsed.model || DEFAULT_GEMINI_MODEL,
    };
  } catch {
    return { apiKey: '', model: DEFAULT_GEMINI_MODEL };
  }
}

export function saveGeminiConfig(cfg) {
  localStorage.setItem(GEMINI_CFG_KEY, JSON.stringify(cfg));
}

export function loadChatHistory() {
  try {
    const raw = localStorage.getItem(GEMINI_CHAT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : null;
  } catch {
    return null;
  }
}

export function saveChatHistory(messages) {
  // Strip heavy undoDb snapshots before persisting to localStorage
  const compact = messages.slice(-60).map(({ undoDb, ...rest }) => rest);
  localStorage.setItem(GEMINI_CHAT_KEY, JSON.stringify(compact));
}

const TOOLS = [
  {
    functionDeclarations: [
      {
        name: 'add_expense',
        description:
          'Cadastra um novo gasto ou fatura de cartão no aplicativo. Use quando o usuário disser que gastou, pagou ou comprou algo.',
        parameters: {
          type: 'OBJECT',
          properties: {
            description: {
              type: 'STRING',
              description: 'Descrição curta do gasto (ex: "Fatura Nubank", "Mercado", "Aluguel").',
            },
            amount: {
              type: 'NUMBER',
              description: 'Valor em reais (número positivo, ex: 3234.44).',
            },
            date: {
              type: 'STRING',
              description: 'Data no formato YYYY-MM-DD. Se não informada, use a data de hoje.',
            },
            categoryId: {
              type: 'STRING',
              description: 'ID da categoria existente (ex: cartao, moradia, utilidades, alimentacao, mercado, transporte, saude, lazer, assinaturas, educacao, outros).',
            },
            accountId: {
              type: 'STRING',
              description: 'ID da conta/cartão existente (ex: nubank, c6, recargapay, xp, pix).',
            },
            type: {
              type: 'STRING',
              enum: ['card', 'fixed', 'variable'],
              description: 'Tipo: "card" para fatura de cartão, "fixed" para conta fixa recorrente, "variable" para gasto avulso/variável.',
            },
          },
          required: ['description', 'amount', 'date', 'categoryId', 'accountId', 'type'],
        },
      },
      {
        name: 'update_expense',
        description: 'Atualiza um gasto existente pelo ID.',
        parameters: {
          type: 'OBJECT',
          properties: {
            id: { type: 'STRING', description: 'ID exato do gasto a alterar.' },
            description: { type: 'STRING' },
            amount: { type: 'NUMBER' },
            date: { type: 'STRING', description: 'YYYY-MM-DD' },
            categoryId: { type: 'STRING' },
            accountId: { type: 'STRING' },
            type: { type: 'STRING', enum: ['card', 'fixed', 'variable'] },
          },
          required: ['id'],
        },
      },
      {
        name: 'delete_expense',
        description: 'Remove um gasto existente pelo ID.',
        parameters: {
          type: 'OBJECT',
          properties: {
            id: { type: 'STRING', description: 'ID exato do gasto a excluir.' },
          },
          required: ['id'],
        },
      },
      {
        name: 'update_investment_balance',
        description:
          'Atualiza ou cria o registro de saldo de investimentos para uma data/mês. Mantém os saldos das demais corretoras iguais ao último registro caso não sejam informadas.',
        parameters: {
          type: 'OBJECT',
          properties: {
            date: {
              type: 'STRING',
              description: 'Data de referência YYYY-MM-DD (se o usuário falar "esse mês", use a data de hoje).',
            },
            balances: {
              type: 'OBJECT',
              description: 'Mapa com sigla da corretora e novo saldo numérico. Ex: {"C6": 98000} ou {"XP": 42000, "MP": 110000}.',
            },
            note: {
              type: 'STRING',
              description: 'Observação opcional.',
            },
          },
          required: ['date', 'balances'],
        },
      },
      {
        name: 'add_dividend',
        description: 'Registra um recebimento de dividendo/provento em uma corretora.',
        parameters: {
          type: 'OBJECT',
          properties: {
            date: { type: 'STRING', description: 'YYYY-MM-DD' },
            broker: { type: 'STRING', description: 'Sigla da corretora (ex: XP, C6, PB, MP).' },
            amount: { type: 'NUMBER', description: 'Valor em reais.' },
            note: { type: 'STRING', description: 'Observação opcional.' },
          },
          required: ['date', 'broker', 'amount'],
        },
      },
      {
        name: 'add_category',
        description: 'Cria uma nova categoria de gastos caso não exista.',
        parameters: {
          type: 'OBJECT',
          properties: {
            name: { type: 'STRING', description: 'Nome da categoria.' },
            color: { type: 'STRING', description: 'Cor hexadecimal, ex: #10b981.' },
          },
          required: ['name'],
        },
      },
    ],
  },
];

function buildSystemInstruction(db) {
  const today = new Date().toISOString().slice(0, 10);
  const currentMonth = today.slice(0, 7);
  const sortedSnaps = [...db.investmentSnapshots].sort((a, b) => a.date.localeCompare(b.date));
  const latestSnap = sortedSnaps[sortedSnaps.length - 1] || null;

  // Compact annual & monthly totals for accurate Q&A
  const totalsByYear = {};
  const totalsByAccountYear = {};
  for (const e of db.expenses) {
    const y = e.month?.slice(0, 4) || 'outros';
    totalsByYear[y] = (totalsByYear[y] || 0) + Number(e.amount || 0);
    const key = `${y}:${e.accountId}`;
    totalsByAccountYear[key] = (totalsByAccountYear[key] || 0) + Number(e.amount || 0);
  }

  const recentExpenses = [...db.expenses]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 30)
    .map((e) => ({
      id: e.id,
      date: e.date,
      description: e.description,
      amount: e.amount,
      categoryId: e.categoryId,
      accountId: e.accountId,
      type: e.type,
    }));

  return `Você é o assistente financeiro pessoal do aplicativo Finanças & Investimentos.
Responda sempre em português do Brasil, de forma objetiva, amigável e clara.
Data de hoje: ${today} (mês atual: ${currentMonth}).

CATEGORIAS DISPONÍVEIS:
${db.categories.map((c) => `- id: "${c.id}", nome: "${c.name}"`).join('\n')}

CONTAS E CARTÕES DISPONÍVEIS:
${db.accounts.map((a) => `- id: "${a.id}", nome: "${a.name}", tipo: "${a.kind}"`).join('\n')}

CORRETORAS DE INVESTIMENTO:
${db.brokers.map((b) => `- id: "${b.id}", nome: "${b.name}"`).join('\n')}

RESUMO DE GASTOS POR ANO: ${JSON.stringify(totalsByYear)}
RESUMO POR ANO E CONTA/CARTÃO: ${JSON.stringify(totalsByAccountYear)}

ÚLTIMO SALDO DE INVESTIMENTOS (${latestSnap ? latestSnap.date : 'nenhum'}):
${latestSnap ? JSON.stringify(latestSnap.balances) + ` (Total: ${formatBRL(snapshotTotal(latestSnap))})` : 'Sem registros'}
HISTÓRICO DE DIVIDENDOS: ${JSON.stringify(db.dividends)}

ÚLTIMOS 30 LANÇAMENTOS DE GASTOS:
${JSON.stringify(recentExpenses)}

REGRAS:
1. Quando o usuário informar um gasto (ex: "gastei 3234,44 no nubank", "paguei 150 de mercado no c6"), chame \`add_expense\` imediatamente com os melhores \`categoryId\`, \`accountId\` e \`type\`.
   - Se o usuário disser apenas o nome de um cartão (ex: "gastei 3234,44 no nubank") sem especificar outra categoria, use \`categoryId: "cartao"\`, \`type: "card"\` e descrição \`"Fatura Nubank"\` (ou o nome do cartão).
   - Se mencionar uma categoria específica (ex: "gastei 80 no uber com nubank"), use \`categoryId: "transporte"\`, \`accountId: "nubank"\`, \`type: "variable"\`.
2. Quando o usuário informar atualização de saldo de investimento (ex: "tinha 89 mil no c6 esse mês foi pra 98"), chame \`update_investment_balance\` com \`date: "${today}"\` (ou a data/mês informado) e \`balances: {"C6": 98000}\`.
3. Converta valores abreviados como "98 mil" -> 98000, "1,5k" -> 1500.
4. Após executar a ferramenta, confirme exatamente o que foi cadastrado/atualizado em reais (R$).`;
}

function executeFunctionCall(db, call, accountsMap, categoriesMap) {
  const { name, args = {} } = call;
  let nextDb = { ...db };

  if (name === 'add_expense') {
    const amount = Math.round(Number(args.amount || 0) * 100) / 100;
    const date = (args.date || new Date().toISOString().slice(0, 10)).slice(0, 10);
    const expense = {
      id: uid('exp'),
      date,
      month: date.slice(0, 7),
      description: String(args.description || 'Gasto').trim(),
      amount,
      categoryId: categoriesMap.has(args.categoryId) ? args.categoryId : 'outros',
      accountId: accountsMap.has(args.accountId) ? args.accountId : 'pix',
      type: ['card', 'fixed', 'variable'].includes(args.type) ? args.type : 'variable',
    };
    nextDb = { ...db, expenses: [expense, ...db.expenses] };
    const catName = categoriesMap.get(expense.categoryId)?.name || expense.categoryId;
    const accName = accountsMap.get(expense.accountId)?.name || expense.accountId;
    return {
      nextDb,
      actionSummary: {
        type: 'add_expense',
        label: `Gasto cadastrado: ${expense.description} (${formatBRL(expense.amount)}) • ${catName} • ${accName}`,
        ok: true,
      },
      toolResult: { ok: true, expense },
    };
  }

  if (name === 'update_expense') {
    const existing = db.expenses.find((e) => e.id === args.id);
    if (!existing) {
      return {
        nextDb: db,
        actionSummary: { type: 'update_expense', label: `Gasto ${args.id} não encontrado`, ok: false },
        toolResult: { ok: false, error: 'ID não encontrado' },
      };
    }
    const date = args.date ? String(args.date).slice(0, 10) : existing.date;
    const updated = {
      ...existing,
      description: args.description ?? existing.description,
      amount: args.amount !== undefined ? Math.round(Number(args.amount) * 100) / 100 : existing.amount,
      date,
      month: date.slice(0, 7),
      categoryId: args.categoryId && categoriesMap.has(args.categoryId) ? args.categoryId : existing.categoryId,
      accountId: args.accountId && accountsMap.has(args.accountId) ? args.accountId : existing.accountId,
      type: args.type || existing.type,
    };
    nextDb = {
      ...db,
      expenses: db.expenses.map((e) => (e.id === updated.id ? updated : e)),
    };
    return {
      nextDb,
      actionSummary: {
        type: 'update_expense',
        label: `Gasto atualizado: ${updated.description} (${formatBRL(updated.amount)})`,
        ok: true,
      },
      toolResult: { ok: true, updated },
    };
  }

  if (name === 'delete_expense') {
    const existing = db.expenses.find((e) => e.id === args.id);
    if (!existing) {
      return {
        nextDb: db,
        actionSummary: { type: 'delete_expense', label: `Gasto ${args.id} não encontrado`, ok: false },
        toolResult: { ok: false, error: 'ID não encontrado' },
      };
    }
    nextDb = { ...db, expenses: db.expenses.filter((e) => e.id !== args.id) };
    return {
      nextDb,
      actionSummary: {
        type: 'delete_expense',
        label: `Gasto removido: ${existing.description} (${formatBRL(existing.amount)})`,
        ok: true,
      },
      toolResult: { ok: true, deletedId: args.id },
    };
  }

  if (name === 'update_investment_balance') {
    const date = (args.date || new Date().toISOString().slice(0, 10)).slice(0, 10);
    const monthPrefix = date.slice(0, 7);
    const sorted = [...db.investmentSnapshots].sort((a, b) => a.date.localeCompare(b.date));
    const sameMonthSnap = sorted.find((s) => s.date.startsWith(monthPrefix));
    const latestSnap = sorted[sorted.length - 1];
    const baseBalances = { ...(sameMonthSnap?.balances || latestSnap?.balances || {}) };

    const incoming = args.balances || {};
    const changedLabels = [];
    for (const [brokerKey, rawVal] of Object.entries(incoming)) {
      const normalizedKey =
        db.brokers.find((b) => b.id.toLowerCase() === brokerKey.toLowerCase())?.id || brokerKey.toUpperCase();
      const numVal = Math.round(Number(rawVal) * 100) / 100;
      if (!Number.isNaN(numVal)) {
        baseBalances[normalizedKey] = numVal;
        changedLabels.push(`${normalizedKey}: ${formatBRL(numVal)}`);
      }
    }

    const targetDate = sameMonthSnap ? sameMonthSnap.date : date;
    const newSnap = {
      id: sameMonthSnap?.id || `inv-${targetDate}`,
      date: targetDate,
      balances: baseBalances,
      note: args.note || sameMonthSnap?.note || '',
    };

    const exists = db.investmentSnapshots.some((s) => s.id === newSnap.id || s.date === newSnap.date);
    const investmentSnapshots = exists
      ? db.investmentSnapshots.map((s) => (s.id === newSnap.id || s.date === newSnap.date ? newSnap : s))
      : [...db.investmentSnapshots, newSnap];

    nextDb = { ...db, investmentSnapshots };
    return {
      nextDb,
      actionSummary: {
        type: 'update_investment_balance',
        label: `Investimento atualizado (${targetDate}): ${changedLabels.join(', ')} • Total: ${formatBRL(snapshotTotal(newSnap))}`,
        ok: true,
      },
      toolResult: { ok: true, snapshot: newSnap, total: snapshotTotal(newSnap) },
    };
  }

  if (name === 'add_dividend') {
    const date = (args.date || new Date().toISOString().slice(0, 10)).slice(0, 10);
    const amount = Math.round(Number(args.amount || 0) * 100) / 100;
    const broker = String(args.broker || 'XP').toUpperCase();
    const div = {
      id: uid('div'),
      date,
      broker,
      amount,
      note: args.note || `Dividendos ${broker}`,
    };
    nextDb = { ...db, dividends: [...db.dividends, div] };
    return {
      nextDb,
      actionSummary: {
        type: 'add_dividend',
        label: `Dividendo registrado: ${broker} • ${formatBRL(amount)}`,
        ok: true,
      },
      toolResult: { ok: true, dividend: div },
    };
  }

  if (name === 'add_category') {
    const cat = {
      id: uid('cat'),
      name: String(args.name || 'Nova Categoria').trim(),
      color: args.color || '#10b981',
      icon: 'Tag',
    };
    nextDb = { ...db, categories: [...db.categories, cat] };
    return {
      nextDb,
      actionSummary: {
        type: 'add_category',
        label: `Categoria criada: ${cat.name}`,
        ok: true,
      },
      toolResult: { ok: true, category: cat },
    };
  }

  return {
    nextDb: db,
    actionSummary: { type: name, label: `Ação desconhecida: ${name}`, ok: false },
    toolResult: { ok: false, error: 'Função desconhecida' },
  };
}

async function callGeminiAPI({ apiKey, model, contents, systemInstruction }) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model.trim()
  )}:generateContent?key=${encodeURIComponent(apiKey.trim())}`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemInstruction }] },
      contents,
      tools: TOOLS,
      generationConfig: {
        temperature: 0.2,
      },
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    const msg = data?.error?.message || `Erro HTTP ${res.status} na API Gemini`;
    throw new Error(msg);
  }
  return data;
}

export async function sendGeminiChat({ apiKey, model, history, userMessage, db }) {
  const systemInstruction = buildSystemInstruction(db);
  const contents = [
    ...history.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.text }],
    })),
    { role: 'user', parts: [{ text: userMessage }] },
  ];

  const firstResponse = await callGeminiAPI({ apiKey, model, contents, systemInstruction });
  const candidate = firstResponse?.candidates?.[0];
  const parts = candidate?.content?.parts || [];

  const functionCalls = parts.filter((p) => p.functionCall).map((p) => p.functionCall);
  const textParts = parts.filter((p) => p.text).map((p) => p.text);

  if (functionCalls.length === 0) {
    return {
      replyText: textParts.join('\n').trim() || 'Não entendi o comando. Pode reformular?',
      executedActions: [],
      nextDb: null,
    };
  }

  let workingDb = db;
  const accountsMap = new Map(db.accounts.map((a) => [a.id, a]));
  const categoriesMap = new Map(db.categories.map((c) => [c.id, c]));
  const executedActions = [];
  const functionResponseParts = [];

  for (const call of functionCalls) {
    const { nextDb, actionSummary, toolResult } = executeFunctionCall(
      workingDb,
      call,
      accountsMap,
      categoriesMap
    );
    workingDb = nextDb;
    executedActions.push(actionSummary);
    functionResponseParts.push({
      functionResponse: {
        name: call.name,
        response: toolResult,
      },
    });
  }

  // Send function results back to Gemini for a natural confirmation message
  let replyText = '';
  try {
    const followUpContents = [
      ...contents,
      { role: 'model', parts },
      { role: 'user', parts: functionResponseParts },
    ];
    const secondResponse = await callGeminiAPI({
      apiKey,
      model,
      contents: followUpContents,
      systemInstruction,
    });
    const secondParts = secondResponse?.candidates?.[0]?.content?.parts || [];
    replyText = secondParts
      .filter((p) => p.text)
      .map((p) => p.text)
      .join('\n')
      .trim();
  } catch {
    // Fallback if follow-up fails
  }

  if (!replyText) {
    replyText = executedActions.map((a) => a.label).join('\n');
  }

  return {
    replyText,
    executedActions,
    nextDb: workingDb,
  };
}
