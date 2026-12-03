import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Bell, Download, Upload } from "lucide-react";
import { useBw } from "@/lib/bw/store";
import {
  CFGS,
  CRED,
  LANGS,
  TEST_PHRASES,
  VPRESETS,
  type BwLang,
  type BwTier,
  type BwVoiceMode,
} from "@/lib/bw/types";
import { credState, uid } from "@/lib/bw/utils";
import { getLangVoices, getPreset, speakText } from "@/lib/bw/voice";
import { createCustomerPortalSession } from "@/utils/payments.functions";
import { getPaddleEnvironment } from "@/lib/paddle";
import { AuthPanel } from "./AuthPanel";

function ToggleRow({
  label,
  desc,
  checked,
  onToggle,
}: {
  label: string;
  desc?: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="bw-tog">
      <div>
        <div>{label}</div>
        {desc && <small className="block text-[13px] text-bw-dim">{desc}</small>}
      </div>
      <button
        type="button"
        className="bw-sw"
        aria-pressed={checked}
        aria-label={label}
        onClick={onToggle}
      />
    </div>
  );
}

export function ConfigView() {
  const {
    cfg,
    setCfg,
    meta,
    updateMeta,
    user,
    micSupported,
    pages,
    rots,
    regs,
    convs,
    notes,
    setModal,
    toast,
    clearUsage,
    exportBackup,
    importBackupJson,
    plan,
    planKey,
    isSubscriptionActive,
    isSubscriptionPastDue,
    isOwner,
    openUpgrade,
  } = useBw();

  const [newMem, setNewMem] = useState("");
  const [alTime, setAlTime] = useState("06:00");
  const [alLabel, setAlLabel] = useState("");
  const [voicesTick, setVoicesTick] = useState(0);
  const [portalLoading, setPortalLoading] = useState(false);
  const importRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const onChange = () => setVoicesTick((x) => x + 1);
    window.speechSynthesis.addEventListener?.("voiceschanged", onChange);
    return () => window.speechSynthesis.removeEventListener?.("voiceschanged", onChange);
  }, []);

  const deviceVoices = (() => {
    void voicesTick;
    return getLangVoices(meta.lang, getPreset(meta.vpreset).g);
  })();

  const notifPerm =
    typeof Notification === "undefined" ? "unavailable" : Notification.permission;

  async function handleTestNotif() {
    if (typeof Notification === "undefined") {
      toast("Este navegador não permite notificações.");
      return;
    }
    try {
      let p = Notification.permission;
      if (p === "default") p = await Notification.requestPermission();
      if (p === "granted") {
        new Notification("Protocolo Bruce Wayne", {
          icon: "/app-icon.png",
          body: "Notificações ativas. Tudo certo.",
        });
        toast("Notificação de teste enviada");
      } else {
        toast(p === "denied" ? "Notificações bloqueadas no navegador." : "Permissão não concedida.");
      }
    } catch {
      toast("Não foi possível enviar a notificação.");
    }
  }

  const cs = credState(meta, plan.monthlyCredits);
  const credPct = isOwner ? 0 : Math.min(100, Math.round((cs.used / cs.limit) * 100));

  async function openBillingPortal() {
    setPortalLoading(true);
    try {
      const res = await createCustomerPortalSession({
        data: { environment: getPaddleEnvironment() },
      });
      if (res.url) {
        window.open(res.url, "_blank", "noopener,noreferrer");
      } else {
        toast(res.error ?? "Nenhuma assinatura paga ativa.");
      }
    } catch {
      toast("Não foi possível abrir o portal da assinatura.");
    } finally {
      setPortalLoading(false);
    }
  }

  return (
    <div className="bw-view bw-gut">
      <div className="bw-wide">
        <h1 className="bw-h1">Configurações</h1>
        <p className="bw-sub">Preferências, conta, memória e privacidade.</p>

        <div className="bw-cfg">
          <div className="bw-cfgnav" role="tablist">
            {CFGS.map(([k, label]) => (
              <button
                key={k}
                type="button"
                className="bw-chip whitespace-nowrap"
                aria-pressed={cfg === k}
                onClick={() => setCfg(k)}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="min-w-0">
            {cfg === "perfil" && (
              <>
                <AuthPanel />
                <div className="bw-panel">
                  <h2>Perfil pessoal</h2>
                  <p className="d">
                    Estas informações ficam salvas na sua conta e o Bruce as usa para personalizar respostas.
                  </p>
                  <div className="grid gap-3">
                    <label className="bw-field">
                      Como o Bruce deve chamar você
                      <input
                        type="text"
                        maxLength={60}
                        className="bw-input"
                        value={meta.name}
                        onChange={(e) => updateMeta((m) => ({ ...m, name: e.target.value.slice(0, 60) }))}
                      />
                    </label>
                    <label className="bw-field">
                      Perfil, rotina e preferências
                      <textarea
                        rows={6}
                        maxLength={4000}
                        className="bw-input"
                        value={meta.profile}
                        onChange={(e) =>
                          updateMeta((m) => ({ ...m, profile: e.target.value.slice(0, 4000) }))
                        }
                        placeholder="Ex.: acordo às 6h, estudo à noite, objetivo do ano, como prefere ser ensinado…"
                      />
                    </label>
                  </div>
                </div>
                <div className="bw-panel">
                  <h2>Baixar para PC e celular</h2>
                  <p className="d">
                    Instale o BRUCE no computador (Windows, Mac e Linux), Android ou iPhone com ícone próprio e janela dedicada.
                  </p>
                  <Link to="/baixar" className="bw-btn sm pri mt-2 inline-flex">
                    <Download className="h-3.5 w-3.5" />
                    <span>Abrir página de instalação</span>
                  </Link>
                </div>
              </>
            )}

            {cfg === "aparencia" && (
              <div className="bw-panel">
                <h2>Aparência</h2>
                <p className="d">Tema escuro único (#080808), monocromático.</p>
                <label className="bw-field">
                  Tamanho do texto
                  <select
                    className="bw-input"
                    value={meta.fs}
                    onChange={(e) =>
                      updateMeta((m) => ({
                        ...m,
                        fs: (e.target.value as "p" | "m" | "g") || "m",
                      }))
                    }
                  >
                    <option value="p">Pequeno</option>
                    <option value="m">Médio</option>
                    <option value="g">Grande</option>
                  </select>
                </label>
              </div>
            )}

            {cfg === "idioma" && (
              <div className="bw-panel">
                <h2>Idioma</h2>
                <p className="d">
                  Define o idioma em que o Bruce responde e fala (10 idiomas). A interface do app está em português.
                </p>
                <label className="bw-field">
                  Idioma do Bruce
                  <select
                    className="bw-input"
                    value={meta.lang}
                    onChange={(e) =>
                      updateMeta((m) => ({ ...m, lang: e.target.value as BwLang, voiceName: "" }))
                    }
                  >
                    {(Object.keys(LANGS) as BwLang[]).map((k) => (
                      <option key={k} value={k}>
                        {LANGS[k]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}

            {cfg === "notif" && (
              <>
                <div className="bw-panel">
                  <h2>Notificações</h2>
                  <p className="d">Lembretes de atividades e alarmes do Bruce.</p>
                  <ToggleRow
                    label="Lembrar das atividades de hoje"
                    desc="Ao abrir o app, avisa quantas atividades estão marcadas para hoje."
                    checked={meta.remind}
                    onToggle={() => updateMeta((m) => ({ ...m, remind: !m.remind }))}
                  />
                  <div className="bw-kv">
                    <span>Permissão do navegador</span>
                    <span>
                      {notifPerm === "granted"
                        ? "Permitidas"
                        : notifPerm === "denied"
                          ? "Bloqueadas"
                          : notifPerm === "default"
                            ? "Não solicitada"
                            : "Indisponível"}
                    </span>
                  </div>
                  <div className="mt-3">
                    <button type="button" className="bw-btn" onClick={() => void handleTestNotif()}>
                      <Bell className="h-[18px] w-[18px]" />
                      <span>
                        {notifPerm === "granted" ? "Enviar notificação de teste" : "Permitir e testar"}
                      </span>
                    </button>
                  </div>
                </div>

                <div className="bw-panel">
                  <h2>Alarmes</h2>
                  <p className="d">Tocam e notificam enquanto o app está aberto.</p>
                  {meta.alarms.length ? (
                    meta.alarms.map((a) => (
                      <div key={a.id} className="bw-tog">
                        <div>
                          <b className="font-[family-name:var(--font-heading)] text-[22px] font-semibold">
                            {a.time}
                          </b>
                          <small className="block text-[13px] text-bw-dim">
                            {a.label || "Alarme"}
                          </small>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            className="bw-sw"
                            aria-pressed={a.on !== false}
                            aria-label={`Ativar alarme das ${a.time}`}
                            onClick={() =>
                              updateMeta((m) => ({
                                ...m,
                                alarms: m.alarms.map((x) =>
                                  x.id === a.id ? { ...x, on: x.on === false } : x,
                                ),
                              }))
                            }
                          />
                          <button
                            type="button"
                            className="bw-btn ghost sm danger"
                            onClick={() =>
                              updateMeta((m) => ({
                                ...m,
                                alarms: m.alarms.filter((x) => x.id !== a.id),
                              }))
                            }
                          >
                            Excluir
                          </button>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="mb-2.5 text-bw-dim">Nenhum alarme criado.</p>
                  )}
                  <form
                    className="mt-3 flex flex-wrap gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!/^\d{2}:\d{2}$/.test(alTime)) {
                        toast("Escolha um horário.");
                        return;
                      }
                      updateMeta((m) => ({
                        ...m,
                        alarms: [
                          ...m.alarms,
                          { id: uid("a"), time: alTime, label: alLabel.trim().slice(0, 60), on: true, last: "" },
                        ].slice(-20),
                      }));
                      setAlLabel("");
                      toast("Alarme criado");
                    }}
                  >
                    <input
                      type="time"
                      value={alTime}
                      onChange={(e) => setAlTime(e.target.value)}
                      aria-label="Horário do alarme"
                      className="bw-input max-w-[130px]"
                    />
                    <input
                      type="text"
                      maxLength={60}
                      value={alLabel}
                      onChange={(e) => setAlLabel(e.target.value)}
                      placeholder="Nome do alarme"
                      aria-label="Nome do alarme"
                      className="bw-input min-w-[140px] flex-1"
                    />
                    <button type="submit" className="bw-btn pri sm">
                      Criar
                    </button>
                  </form>
                </div>
              </>
            )}

            {cfg === "memoria" && (
              <>
                <div className="bw-panel">
                  <h2>Memória do Bruce</h2>
                  <p className="d">Veja, corrija, exclua ou desative o que o Bruce lembra.</p>
                  <ToggleRow
                    label="Memória automática"
                    desc="O Bruce pode guardar fatos duradouros que você contar."
                    checked={meta.autoMem}
                    onToggle={() => updateMeta((m) => ({ ...m, autoMem: !m.autoMem }))}
                  />
                  {(["preferencia", "fato", "contexto"] as const).map((k) => (
                    <ToggleRow
                      key={k}
                      label={`Usar memórias do tipo ${{ preferencia: "preferência", fato: "fato", contexto: "contexto de trabalho" }[k]}`}
                      checked={meta.memOn[k] !== false}
                      onToggle={() =>
                        updateMeta((m) => ({
                          ...m,
                          memOn: { ...m.memOn, [k]: m.memOn[k] === false },
                        }))
                      }
                    />
                  ))}
                </div>
                <div className="bw-panel">
                  <h2>Memórias guardadas ({meta.mems.length})</h2>
                  {meta.mems.length ? (
                    meta.mems.map((x) => (
                      <div
                        key={x.id}
                        className="flex items-start justify-between gap-2.5 border-b border-bw-line py-2.5 text-[14px] last:border-b-0"
                      >
                        <div className="min-w-0 break-words">
                          {x.t}
                          <small className="block text-bw-dim">
                            {{ preferencia: "Preferência", fato: "Fato", contexto: "Contexto" }[x.type || "fato"]}
                            {x.on === false ? " · desativada" : ""}
                          </small>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          <button
                            type="button"
                            className="bw-btn ghost sm"
                            onClick={() => setModal({ kind: "memedit", memId: x.id })}
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            className="bw-btn ghost sm"
                            onClick={() =>
                              updateMeta((m) => ({
                                ...m,
                                mems: m.mems.map((item) =>
                                  item.id === x.id ? { ...item, on: item.on === false } : item,
                                ),
                              }))
                            }
                          >
                            {x.on === false ? "Ativar" : "Desativar"}
                          </button>
                          <button
                            type="button"
                            className="bw-btn ghost sm danger"
                            onClick={() =>
                              updateMeta((m) => ({
                                ...m,
                                mems: m.mems.filter((item) => item.id !== x.id),
                              }))
                            }
                          >
                            Excluir
                          </button>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="m-0 text-bw-dim">Nada guardado ainda.</p>
                  )}
                  <form
                    className="mt-3 flex gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const v = newMem.trim();
                      if (!v) return;
                      updateMeta((m) => ({
                        ...m,
                        mems: [
                          ...m.mems,
                          { id: uid("m"), t: v.slice(0, 300), type: "fato" as const, on: true },
                        ].slice(
                          -150,
                        ),
                      }));
                      setNewMem("");
                    }}
                  >
                    <input
                      type="text"
                      maxLength={300}
                      value={newMem}
                      onChange={(e) => setNewMem(e.target.value)}
                      placeholder="Adicionar uma memória"
                      aria-label="Nova memória"
                      className="bw-input flex-1"
                    />
                    <button type="submit" className="bw-btn sm">
                      Guardar
                    </button>
                  </form>
                </div>
              </>
            )}

            {cfg === "ia" && (
              <div className="bw-panel">
                <h2>Inteligência artificial</h2>
                <p className="d">O Bruce usa Anthropic Claude integrado, sem necessidade de configurar chaves.</p>
                <div className="bw-kv">
                  <span>Provedor</span>
                  <span>Anthropic Claude</span>
                </div>
                <div className="bw-kv">
                  <span>Estado da conexão</span>
                  <span>Conectado</span>
                </div>
                <div className="bw-kv">
                  <span>Ações no app (ferramentas)</span>
                  <span>Disponíveis</span>
                </div>
                <div className="mt-3.5 grid gap-3">
                  <label className="bw-field">
                    Modelo para respostas escritas
                    <select
                      className="bw-input"
                      value={meta.tier}
                      onChange={(e) => updateMeta((m) => ({ ...m, tier: e.target.value as BwTier }))}
                    >
                      <option value="quick">Rápido (Haiku)</option>
                      <option value="default">Padrão (Sonnet)</option>
                      <option value="complex">Profundo (Opus)</option>
                    </select>
                  </label>
                  <label className="bw-field">
                    Resposta por voz
                    <select
                      className="bw-input"
                      value={meta.voiceMode}
                      onChange={(e) =>
                        updateMeta((m) => ({ ...m, voiceMode: e.target.value as BwVoiceMode }))
                      }
                    >
                      <option value="voz">Só quando eu falar</option>
                      <option value="sempre">Sempre</option>
                      <option value="nunca">Nunca</option>
                    </select>
                  </label>
                  <ToggleRow
                    label="Registrar automaticamente"
                    desc="Alarmes ditos na conversa são salvos sem pedir aprovação."
                    checked={meta.autoReg !== false}
                    onToggle={() => updateMeta((m) => ({ ...m, autoReg: m.autoReg === false }))}
                  />
                  <ToggleRow
                    label="Esfera do Bruce"
                    desc="Mostra a esfera 3D animada no topo da área do Bruce."
                    checked={meta.orb === true}
                    onToggle={() => updateMeta((m) => ({ ...m, orb: !m.orb }))}
                  />
                </div>
              </div>
            )}

            {cfg === "voz" && (
              <div className="bw-panel">
                <h2>Voz do Bruce</h2>
                <p className="d">Escolha o timbre, o idioma, o tom e a velocidade da fala.</p>
                <div className="grid gap-3">
                  <label className="bw-field">
                    Idioma do Bruce (resposta e voz)
                    <select
                      className="bw-input"
                      value={meta.lang}
                      onChange={(e) =>
                        updateMeta((m) => ({ ...m, lang: e.target.value as BwLang, voiceName: "" }))
                      }
                    >
                      {(Object.keys(LANGS) as BwLang[]).map((k) => (
                        <option key={k} value={k}>
                          {LANGS[k]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="bw-field">
                    <span>Estilo de voz</span>
                    <div className="grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-2">
                      {VPRESETS.map((p) => (
                        <button
                          key={p.k}
                          type="button"
                          aria-pressed={meta.vpreset === p.k}
                          onClick={() => {
                            const next = { ...meta, vpreset: p.k, voiceName: "" };
                            updateMeta(() => next);
                            speakText(TEST_PHRASES[next.lang] || TEST_PHRASES.pt, next);
                          }}
                          className={`rounded-xl border bg-bw-panel px-3 py-2.5 text-left font-medium ${
                            meta.vpreset === p.k
                              ? "border-bw-ink text-bw-ink"
                              : "border-bw-line2 text-bw-muted hover:bg-bw-soft"
                          }`}
                        >
                          {p.n}
                          <small className="block text-[12px] font-normal text-bw-dim">{p.d}</small>
                        </button>
                      ))}
                    </div>
                  </div>
                  <label className="bw-field">
                    Voz do aparelho
                    <select
                      className="bw-input"
                      value={meta.voiceName}
                      onChange={(e) => updateMeta((m) => ({ ...m, voiceName: e.target.value }))}
                    >
                      <option value="">Automática (a mais natural para o estilo)</option>
                      {deviceVoices.map((v) => (
                        <option key={v.name} value={v.name}>
                          {v.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="bw-field">
                    Tom da voz ({(meta.voicePitch || 1).toFixed(2)})
                    <input
                      type="range"
                      min="0.85"
                      max="1.2"
                      step="0.05"
                      value={meta.voicePitch || 1}
                      onChange={(e) =>
                        updateMeta((m) => ({ ...m, voicePitch: Number(e.target.value) || 1 }))
                      }
                      className="w-full accent-bw-ink"
                    />
                  </label>
                  <label className="bw-field">
                    Velocidade da fala ({(meta.voiceRate || 1).toFixed(2)})
                    <input
                      type="range"
                      min="0.8"
                      max="1.3"
                      step="0.05"
                      value={meta.voiceRate || 1}
                      onChange={(e) =>
                        updateMeta((m) => ({ ...m, voiceRate: Number(e.target.value) || 1 }))
                      }
                      className="w-full accent-bw-ink"
                    />
                  </label>
                  <div>
                    <button
                      type="button"
                      className="bw-btn"
                      onClick={() => speakText(TEST_PHRASES[meta.lang] || TEST_PHRASES.pt, meta)}
                    >
                      Testar voz
                    </button>
                  </div>
                </div>
              </div>
            )}

            {cfg === "cred" && (
              <div className="bw-panel">
                <h2>Créditos e plano</h2>
                <p className="d">
                  {isOwner
                    ? "Sua conta tem acesso proprietário com créditos ilimitados na IA."
                    : "Cada mensagem ao Bruce consome créditos. Renovam todo mês."}
                </p>
                <div className="bw-kv">
                  <span>Plano atual</span>
                  <span>
                    {isOwner ? "Proprietário (Ilimitado)" : plan.name}
                    {isSubscriptionPastDue ? " (pagamento pendente)" : ""}
                  </span>
                </div>
                {isOwner ? (
                  <div className="bw-kv">
                    <span>Créditos mensais</span>
                    <span>Ilimitados</span>
                  </div>
                ) : (
                  <>
                    <div className="bw-kv">
                      <span>Usados neste mês</span>
                      <span>
                        {cs.used} de {cs.limit}
                      </span>
                    </div>
                    <div className="my-2 h-1.5 overflow-hidden rounded-full bg-bw-soft">
                      <i className="block h-full bg-bw-ink" style={{ width: `${credPct}%` }} />
                    </div>
                    <div className="bw-kv">
                      <span>Restantes</span>
                      <span>{cs.left}</span>
                    </div>
                  </>
                )}
                <div className="bw-kv">
                  <span>Custo por mensagem</span>
                  <span>{isOwner ? "Sem consumo (acesso proprietário)" : "Voz e Rápido 1 · Padrão 2 · Profundo 5"}</span>
                </div>
                {!isOwner && (
                  <p className="mt-3 mb-0 text-[13px] text-bw-dim">
                    Limite mensal do plano gratuito: {CRED.user} créditos. Faça upgrade para ampliar sua capacidade.
                  </p>
                )}
                <div className="mt-4 flex flex-wrap gap-2">
                  <button type="button" className={`bw-btn ${!isOwner ? "pri" : ""}`} onClick={() => openUpgrade(!isOwner && cs.left <= 0)}>
                    {isOwner ? "Ver planos" : "Faça upgrade"}
                  </button>
                  {isSubscriptionActive && planKey !== "free" && (
                    <button
                      type="button"
                      className="bw-btn"
                      disabled={portalLoading}
                      onClick={() => void openBillingPortal()}
                    >
                      {portalLoading ? "Abrindo…" : "Gerenciar assinatura"}
                    </button>
                  )}
                </div>
              </div>
            )}

            {cfg === "integr" && (
              <div className="bw-panel">
                <h2>Integrações</h2>
                <p className="d">Serviços usados por este app.</p>
                <div className="bw-kv">
                  <span>Banco de dados na nuvem</span>
                  <span>{user ? "Sincronizado" : "Modo local (entre na conta para sincronizar)"}</span>
                </div>
                <div className="bw-kv">
                  <span>IA do Bruce (Claude)</span>
                  <span>Conectado</span>
                </div>
                <div className="bw-kv">
                  <span>Microfone e voz</span>
                  <span>{micSupported ? "Disponível" : "Indisponível neste navegador"}</span>
                </div>
              </div>
            )}

            {cfg === "priv" && (
              <>
                <div className="bw-panel">
                  <h2>Privacidade e segurança</h2>
                  <p className="d">Controle o que o Bruce pode ler e fazer.</p>
                  <ToggleRow
                    label="Bruce pode ler Estudos"
                    desc="Categorias, páginas e subpáginas."
                    checked={meta.allow.estudos}
                    onToggle={() =>
                      updateMeta((m) => ({
                        ...m,
                        allow: { ...m.allow, estudos: !m.allow.estudos },
                      }))
                    }
                  />
                  <ToggleRow
                    label="Bruce pode ler Minha Rotina"
                    desc="Hábitos, objetivos, blocos de notas e atividades."
                    checked={meta.allow.rotina}
                    onToggle={() =>
                      updateMeta((m) => ({
                        ...m,
                        allow: { ...m.allow, rotina: !m.allow.rotina },
                      }))
                    }
                  />
                  <ToggleRow
                    label="Bruce pode ler Finanças"
                    desc="Pastas e anotações financeiras."
                    checked={meta.allow.fin !== false}
                    onToggle={() =>
                      updateMeta((m) => ({
                        ...m,
                        allow: { ...m.allow, fin: m.allow.fin === false },
                      }))
                    }
                  />
                  <ToggleRow
                    label="Bruce pode usar meus sinais de uso"
                    desc="Horários e áreas mais usadas, só para recomendar ações."
                    checked={meta.allow.uso !== false}
                    onToggle={() =>
                      updateMeta((m) => ({
                        ...m,
                        allow: { ...m.allow, uso: m.allow.uso === false },
                      }))
                    }
                  />
                  <ToggleRow
                    label="Bruce pode ler registros de treino"
                    desc="Os que você pediu para ele guardar."
                    checked={meta.allow.regs}
                    onToggle={() =>
                      updateMeta((m) => ({
                        ...m,
                        allow: { ...m.allow, regs: !m.allow.regs },
                      }))
                    }
                  />
                  <ToggleRow
                    label="Pedir aprovação antes de alterar dados"
                    desc="O Bruce explica e você aprova ou recusa cada criação."
                    checked={meta.approval}
                    onToggle={() => updateMeta((m) => ({ ...m, approval: !m.approval }))}
                  />
                </div>
                <div className="bw-panel">
                  <h2>Sessão e acesso</h2>
                  <div className="bw-kv">
                    <span>Seus dados</span>
                    <span>Privados da sua conta</span>
                  </div>
                  <div className="bw-kv">
                    <span>Exclusão pelo Bruce</span>
                    <span>Nunca</span>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="bw-btn danger sm"
                      onClick={() => setModal({ kind: "clearconvs" })}
                    >
                      Apagar todas as conversas
                    </button>
                    <button type="button" className="bw-btn danger sm" onClick={clearUsage}>
                      Apagar sinais de uso
                    </button>
                  </div>
                </div>
              </>
            )}

            {cfg === "dados" && (
              <div className="bw-panel">
                <h2>Dados e armazenamento</h2>
                <p className="d">
                  Seus dados são salvos neste navegador e sincronizados na nuvem quando você entra na
                  sua conta.
                </p>
                <div className="bw-kv">
                  <span>Páginas de Estudos</span>
                  <span>{pages.filter((p) => p.area === "estudos").length}</span>
                </div>
                <div className="bw-kv">
                  <span>Categorias</span>
                  <span>{meta.cats.length}</span>
                </div>
                <div className="bw-kv">
                  <span>Itens de rotina</span>
                  <span>{rots.length}</span>
                </div>
                <div className="bw-kv">
                  <span>Blocos de notas</span>
                  <span>{notes.length}</span>
                </div>
                <div className="bw-kv">
                  <span>Registros de treino</span>
                  <span>{regs.length}</span>
                </div>
                <div className="bw-kv">
                  <span>Conversas</span>
                  <span>{convs.length}</span>
                </div>
                <div className="bw-kv">
                  <span>Memórias</span>
                  <span>{meta.mems.length}</span>
                </div>
                <div className="bw-kv">
                  <span>Banco de dados</span>
                  <span>{user ? "Conectado (nuvem)" : "Local"}</span>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button type="button" className="bw-btn pri" onClick={exportBackup}>
                    Exportar backup (JSON)
                  </button>
                  <button
                    type="button"
                    className="bw-btn"
                    onClick={() => importRef.current?.click()}
                  >
                    <Upload className="h-4 w-4" />
                    <span>Importar backup (JSON)</span>
                  </button>
                  <input
                    ref={importRef}
                    type="file"
                    accept="application/json,.json"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (!file) return;
                      try {
                        const raw = await file.text();
                        importBackupJson(raw);
                      } catch (err) {
                        toast(err instanceof Error ? err.message : "Erro ao importar backup.");
                      }
                    }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}