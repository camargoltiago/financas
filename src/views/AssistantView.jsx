import React, { useEffect, useRef, useState } from 'react';
import {
  Sparkles,
  Mic,
  MicOff,
  Send,
  KeyRound,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Undo2,
  Trash2,
  Settings2,
  X,
} from 'lucide-react';
import {
  DEFAULT_GEMINI_MODEL,
  loadChatHistory,
  loadGeminiConfig,
  saveChatHistory,
  saveGeminiConfig,
  sendGeminiChat,
} from '../utils/gemini';

const WELCOME_MSG = {
  id: 'welcome',
  role: 'assistant',
  text: 'Olá! Posso cadastrar seus gastos, atualizar saldos de investimentos, lançar dividendos e responder dúvidas sobre suas finanças por texto ou voz.',
  actions: [],
};

const QUICK_PROMPTS = [
  'Gastei 3234,44 no Nubank',
  'Eu tinha investido 89 mil no C6 esse mês foi pra 98',
  'Quanto gastei no Nubank em 2026?',
  'Qual meu patrimônio total atual?',
];

export default function AssistantView({ db, onApplyDb, showToast }) {
  const [cfg, setCfg] = useState(() => loadGeminiConfig());
  const [draftCfg, setDraftCfg] = useState(() => loadGeminiConfig());
  const [showKey, setShowKey] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [messages, setMessages] = useState(() => loadChatHistory() || [WELCOME_MSG]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [speechSupported] = useState(
    () => Boolean(window.SpeechRecognition || window.webkitSpeechRecognition)
  );

  const recognitionRef = useRef(null);
  const chatEndRef = useRef(null);

  useEffect(() => {
    saveChatHistory(messages);
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (loading) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [loading]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const openSettings = () => {
    setDraftCfg(cfg);
    setShowKey(false);
    setSettingsOpen(true);
  };

  const handleSaveConfig = (e) => {
    e.preventDefault();
    const cleaned = {
      apiKey: draftCfg.apiKey.trim(),
      model: draftCfg.model.trim() || DEFAULT_GEMINI_MODEL,
    };
    saveGeminiConfig(cleaned);
    setCfg(cleaned);
    setSettingsOpen(false);
    showToast('Configuração da IA salva localmente!');
  };

  const toggleVoice = () => {
    if (!speechSupported) {
      showToast('Seu navegador não suporta transcrição de voz.');
      return;
    }

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const rec = new SpeechRecognition();
    rec.lang = 'pt-BR';
    rec.interimResults = true;
    rec.continuous = false;

    const baseText = input ? `${input.trim()} ` : '';

    rec.onstart = () => setListening(true);
    rec.onresult = (event) => {
      let transcript = '';
      for (let i = 0; i < event.results.length; i += 1) {
        transcript += event.results[i][0].transcript;
      }
      setInput(baseText + transcript);
    };
    rec.onerror = () => {
      setListening(false);
      showToast('Não foi possível capturar áudio. Verifique a permissão do microfone.');
    };
    rec.onend = () => {
      setListening(false);
    };

    recognitionRef.current = rec;
    rec.start();
  };

  const handleSend = async (overrideText) => {
    const text = (overrideText ?? input).trim();
    if (!text || loading) return;

    if (!cfg.apiKey.trim()) {
      openSettings();
      showToast('Cadastre sua API Key nas configurações da IA.');
      return;
    }

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
    }

    const userMsg = { id: `u-${Date.now()}`, role: 'user', text };
    const historyForApi = messages.filter((m) => m.id !== 'welcome' && !m.isError);
    setMessages((prev) => [...prev, userMsg]);
    if (!overrideText) setInput('');
    setLoading(true);

    const dbBefore = db;

    try {
      const result = await sendGeminiChat({
        apiKey: cfg.apiKey,
        model: cfg.model || DEFAULT_GEMINI_MODEL,
        history: historyForApi,
        userMessage: text,
        db,
      });

      if (result.nextDb) {
        onApplyDb(result.nextDb);
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: result.replyText,
          actions: result.executedActions || [],
          undoDb: result.nextDb ? dbBefore : null,
          undone: false,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          isError: true,
          text: `Erro ao consultar ${cfg.model}: ${err.message}`,
          actions: [],
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleUndo = (msgId) => {
    const target = messages.find((m) => m.id === msgId);
    if (!target?.undoDb || target.undone) return;
    onApplyDb(target.undoDb);
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, undone: true } : m))
    );
    showToast('Alteração desfeita!');
  };

  const handleNewChat = () => {
    setMessages([WELCOME_MSG]);
    showToast('Nova conversa iniciada.');
  };

  return (
    <div className="view-stack assistant-view">
      <div className="view-header">
        <div>
          <h1>Conversa com IA</h1>
          <p className="subtitle">
            Converse por texto ou voz para cadastrar gastos, atualizar investimentos e tirar dúvidas
          </p>
        </div>
        <div className="header-actions">
          <button className="btn btn-secondary" onClick={openSettings}>
            <Settings2 size={16} />
            {cfg.apiKey ? 'Configurar IA' : 'Cadastrar API Key'}
          </button>
          <button className="btn btn-ghost" onClick={handleNewChat} title="Iniciar nova conversa">
            <Trash2 size={15} /> Nova Conversa
          </button>
        </div>
      </div>

      {!cfg.apiKey && (
        <div className="alert-config-banner" onClick={openSettings}>
          <KeyRound size={18} />
          <span>
            Nenhuma API Key configurada. <strong>Clique aqui</strong> para cadastrar sua chave do Gemini ({cfg.model}).
          </span>
        </div>
      )}

      <div className="card chat-shell full-chat">
        <div className="chat-messages">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`chat-bubble-row ${msg.role === 'user' ? 'user' : 'assistant'}`}
            >
              <div className={`chat-bubble ${msg.role} ${msg.isError ? 'error' : ''}`}>
                {msg.role === 'assistant' && (
                  <div className="bubble-head">
                    <Sparkles size={14} />
                    <span>{cfg.model}</span>
                  </div>
                )}
                <p className="bubble-text">{msg.text}</p>

                {msg.actions && msg.actions.length > 0 && (
                  <div className="action-chips">
                    {msg.actions.map((act, idx) => (
                      <div key={idx} className={`action-chip ${act.ok ? 'ok' : 'fail'}`}>
                        {act.ok ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}
                        <span>{act.label}</span>
                      </div>
                    ))}
                  </div>
                )}

                {msg.undoDb && !msg.undone && (
                  <button className="undo-btn" onClick={() => handleUndo(msg.id)}>
                    <Undo2 size={13} /> Desfazer alteração
                  </button>
                )}
                {msg.undone && <span className="undone-tag">Alteração desfeita</span>}
              </div>
            </div>
          ))}

          {loading && (
            <div className="chat-bubble-row assistant">
              <div className="chat-bubble assistant typing">
                <span>Digitando...</span>
              </div>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        <div className="quick-prompts">
          {QUICK_PROMPTS.map((q) => (
            <button
              key={q}
              type="button"
              className="prompt-chip"
              onClick={() => handleSend(q)}
              disabled={loading}
            >
              {q}
            </button>
          ))}
        </div>

        <form
          className="chat-input-bar"
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
        >
          <button
            type="button"
            className={`mic-btn ${listening ? 'listening' : ''}`}
            onClick={toggleVoice}
            title={
              speechSupported
                ? listening
                  ? 'Parar gravação'
                  : 'Falar e transcrever (pt-BR)'
                : 'Transcrição de voz não suportada neste navegador'
            }
          >
            {listening ? <MicOff size={19} /> : <Mic size={19} />}
          </button>

          <input
            type="text"
            placeholder={
              listening
                ? 'Ouvindo... fale agora (ex: gastei 3234,44 no nubank)'
                : 'Digite ou fale para cadastrar ou perguntar...'
            }
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={loading}
          />

          <button
            type="submit"
            className="btn btn-primary"
            disabled={loading || !input.trim()}
          >
            <Send size={16} /> Enviar
          </button>
        </form>
      </div>

      {settingsOpen && (
        <div className="modal-backdrop" onClick={() => setSettingsOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3><KeyRound size={17} /> Configurações da IA</h3>
              <button className="icon-btn" onClick={() => setSettingsOpen(false)}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveConfig} className="modal-form">
              <p className="card-sub">
                Sua chave fica salva apenas neste navegador e é enviada diretamente para a API do Google Gemini.
              </p>

              <label className="field">
                <span>Gemini API Key</span>
                <div className="key-input-wrap">
                  <input
                    type={showKey ? 'text' : 'password'}
                    placeholder="AIzaSy..."
                    autoFocus
                    value={draftCfg.apiKey}
                    onChange={(e) => setDraftCfg({ ...draftCfg, apiKey: e.target.value })}
                  />
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => setShowKey((s) => !s)}
                    title={showKey ? 'Ocultar' : 'Mostrar'}
                  >
                    {showKey ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </label>

              <label className="field">
                <span>Modelo Gemini</span>
                <input
                  type="text"
                  placeholder="gemini-helium"
                  value={draftCfg.model}
                  onChange={(e) => setDraftCfg({ ...draftCfg, model: e.target.value })}
                />
              </label>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setSettingsOpen(false)}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary">
                  Salvar Configuração
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
