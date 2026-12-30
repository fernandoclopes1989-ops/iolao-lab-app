import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  ClipboardCheck,
  Cloud,
  CloudOff,
  Copy,
  Download,
  Flame,
  Lock,
  LogOut,
  RefreshCw,
  RotateCcw,
  Shield,
  Star,
  Upload,
  X,
} from 'lucide-react';
import { StorageState } from '../../types/domain';
import {
  ACHIEVEMENT_DEFS,
  clearPrepopulatedVault,
  getDueSrsQueue,
  getPillarMastery,
  getXpLevelInfo,
  recordPracticeFeedback,
  restoreStarterVault,
} from '../../engine/progressEngine';
import { CURRICULUM_LESSONS } from '../../data/curriculum';
import { parseImportedJson, triggerJsonDownload } from '../../engine/storage';
import { generateAuditLog } from '../../engine/auditLog';
import { summarizeProgressCounts } from '../../engine/supabaseSync';
import { CloudSyncController } from '../../engine/useCloudSync';

interface VaultProgressViewProps {
  state: StorageState;
  onUpdateState: (updater: (prev: StorageState) => StorageState) => void;
  onResetAll: () => void;
  onOpenLesson: (lessonId: string) => void;
  cloudSync: CloudSyncController;
}

export const VaultProgressView: React.FC<VaultProgressViewProps> = ({
  state,
  onUpdateState,
  onResetAll,
  onOpenLesson,
  cloudSync,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [importMsg, setImportMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pendingImport, setPendingImport] = useState<StorageState | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmClearVault, setConfirmClearVault] = useState(false);
  const [auditLogText, setAuditLogText] = useState<string | null>(null);
  const [copiedMsg, setCopiedMsg] = useState(false);
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [vaultFeedback, setVaultFeedback] = useState<{ label: string; messagePt: string } | null>(null);

  const levelInfo = useMemo(() => getXpLevelInfo(state.xp), [state.xp]);
  const dueQueue = useMemo(() => getDueSrsQueue(state), [state]);
  const pillars = useMemo(() => getPillarMastery(state), [state]);
  const localSummary = useMemo(() => summarizeProgressCounts(state), [state]);
  const cloudSummary = useMemo(
    () => (cloudSync.conflict ? summarizeProgressCounts(cloudSync.conflict.cloudState) : null),
    [cloudSync.conflict]
  );

  const vaultPairs = Object.values(state.items).filter((i) => i.category === 'pair');
  const stuckLessons = CURRICULUM_LESSONS.filter((l) => (state.lessons[l.id]?.stuckCount ?? 0) > 0);

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseImportedJson(String(reader.result ?? ''));
      if (parsed.ok && parsed.state) {
        setPendingImport(parsed.state);
        setImportMsg(null);
      } else {
        setPendingImport(null);
        setImportMsg({ ok: false, text: parsed.error ?? 'Erro ao ler o backup JSON.' });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const confirmImportOverwrite = () => {
    if (!pendingImport) return;
    onUpdateState(() => pendingImport);
    setPendingImport(null);
    setImportMsg({ ok: true, text: 'Backup restaurado com sucesso!' });
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-[#F4F1EA]">
          Cofre & Progresso
        </h1>
        <p className="text-xs sm:text-sm text-[#9BA6B2]">
          XP, Nível 1–10, Conquistas técnicas, Revisão Espaçada (1→3→7→14d), Cofre de Gargalos e backup local JSON.
        </p>
      </div>

      {/* XP / Level / Streak / Exam Best Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-[#141B24] border border-[#243040] p-4 space-y-2">
          <div className="text-[11px] font-bold uppercase text-[#9BA6B2]">Nível & XP</div>
          <div className="flex items-baseline justify-between">
            <span className="text-xl font-bold text-[#FF8A00]">Nível {levelInfo.level}</span>
            <span className="font-mono text-sm font-bold text-[#F4F1EA]">{levelInfo.currentXp} XP</span>
          </div>
          <div className="text-xs text-[#9BA6B2]">{levelInfo.title}</div>
          <div className="h-2 rounded-full bg-[#243040] overflow-hidden">
            <div className="h-full bg-[#FF8A00]" style={{ width: `${levelInfo.progressPct}%` }} />
          </div>
        </div>

        <div className="rounded-2xl bg-[#141B24] border border-[#243040] p-4 space-y-1.5">
          <div className="text-[11px] font-bold uppercase text-[#9BA6B2]">Sequência (Streak)</div>
          <div className="flex items-center gap-2 font-mono text-2xl font-bold text-[#F4F1EA]">
            <Flame className="w-5 h-5 text-[#FF8A00]" aria-hidden="true" />
            {state.streak.current} {state.streak.current === 1 ? 'dia' : 'dias'}
          </div>
          <div className="text-xs text-[#38BDF8] flex items-center gap-1">
            <Shield className="w-3.5 h-3.5" aria-hidden="true" />
            Escudo semanal: {state.streak.weeklyShieldAvailable ? 'disponível (1)' : 'já utilizado nesta semana'}
          </div>
          <div className="text-[11px] text-[#9BA6B2]">
            Recorde: {state.streak.best} {state.streak.best === 1 ? 'dia' : 'dias'}
          </div>
        </div>

        <div className="rounded-2xl bg-[#141B24] border border-[#243040] p-4 space-y-1">
          <div className="text-[11px] font-bold uppercase text-[#9BA6B2]">Harmonia I (Melhor)</div>
          <div className="font-mono text-2xl font-bold text-[#F4F1EA]">
            {state.quizScores.harmony1Best100 ?? '—'}
            <span className="text-sm text-[#9BA6B2]">/100</span>
          </div>
          <div className="text-xs text-[#9BA6B2]">
            {state.harmonyExamHistory.length}{' '}
            {state.harmonyExamHistory.length === 1 ? 'tentativa registrada' : 'tentativas registradas'}
          </div>
        </div>

        <div className="rounded-2xl bg-[#141B24] border border-[#243040] p-4 space-y-1">
          <div className="text-[11px] font-bold uppercase text-[#9BA6B2]">Percepção I (Melhor)</div>
          <div className="font-mono text-2xl font-bold text-[#F4F1EA]">
            {state.quizScores.ear1Best100 ?? '—'}
            <span className="text-sm text-[#9BA6B2]">/100</span>
          </div>
          <div className="text-xs text-[#9BA6B2]">
            {state.earExamHistory.length}{' '}
            {state.earExamHistory.length === 1 ? 'tentativa registrada' : 'tentativas registradas'}
          </div>
        </div>
      </div>

      {/* Real Technical Badges */}
      <div className="rounded-2xl bg-[#141B24] border border-[#243040] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-[#F4F1EA] flex items-center gap-1.5">
            <Award className="w-4 h-4 text-[#FBBF24]" aria-hidden="true" />
            Conquistas Técnicas ({Object.keys(state.unlockedAchievements).length}/{ACHIEVEMENT_DEFS.length})
          </h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {ACHIEVEMENT_DEFS.map((b) => {
            const unlockedAt = state.unlockedAchievements[b.id];
            return (
              <div
                key={b.id}
                className={`rounded-xl border p-3 space-y-1 ${
                  unlockedAt
                    ? 'bg-[#FBBF24]/10 border-[#FBBF24]/45'
                    : 'bg-[#10161F] border-[#243040] opacity-75'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-bold text-[#F4F1EA]">{b.title}</span>
                  {unlockedAt ? (
                    <Star className="w-4 h-4 text-[#FBBF24] fill-[#FBBF24] shrink-0" aria-hidden="true" />
                  ) : (
                    <Lock className="w-3.5 h-3.5 text-[#64748B] shrink-0" aria-hidden="true" />
                  )}
                </div>
                <p className="text-[11px] text-[#9BA6B2] leading-snug">{b.description}</p>
                <div className="text-[10px] font-mono text-[#FF8A00]">
                  {unlockedAt ? `Desbloqueado em ${unlockedAt}` : `+${b.xpBonus} XP`}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottleneck Vault & SRS Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-[#141B24] border border-[#243040] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[#F4F1EA]">Cofre de Gargalos (Pares & Aulas Travando)</h2>
            {Object.keys(state.items).length > 0 ? (
              !confirmClearVault ? (
                <button
                  type="button"
                  onClick={() => setConfirmClearVault(true)}
                  className="h-8 px-2.5 rounded-lg bg-[#1B2431] border border-[#243040] hover:border-[#F87171]/60 text-[11px] font-semibold text-[#9BA6B2] hover:text-[#FCA5A5] cursor-pointer"
                >
                  Zerar cofre
                </button>
              ) : (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateState((prev) => clearPrepopulatedVault(prev));
                      setConfirmClearVault(false);
                    }}
                    className="h-8 px-2.5 rounded-lg bg-[#F87171] text-[#0B0F14] text-[11px] font-bold cursor-pointer"
                  >
                    Confirmar
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearVault(false)}
                    className="h-8 px-2 rounded-lg bg-[#1B2431] text-[11px] text-[#9BA6B2] cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>
              )
            ) : (
              <button
                type="button"
                onClick={() => onUpdateState((prev) => restoreStarterVault(prev))}
                className="h-8 px-2.5 rounded-lg bg-[#FF8A00]/15 border border-[#FF8A00]/45 text-[11px] font-semibold text-[#FF8A00] cursor-pointer"
              >
                Carregar base inicial
              </button>
            )}
          </div>
          <div className="space-y-2">
            {vaultPairs.length === 0 && stuckLessons.length === 0 && (
              <div className="rounded-xl bg-[#10161F] border border-dashed border-[#243040] p-4 text-xs text-[#9BA6B2] leading-relaxed">
                Cofre zerado! Aqui só entrarão os pares e aulas onde você marcar{' '}
                <strong className="text-[#F4F1EA]">“Travando”</strong> (mantendo seu XP, sequência e provas intactos).
              </div>
            )}
            {vaultPairs.map((item) => (
              <div
                key={item.id}
                className="rounded-xl bg-[#10161F] border border-[#243040] p-3 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-block w-2.5 h-2.5 rounded-full ${
                        item.locked
                          ? 'bg-[#64748B]'
                          : item.status === 'green'
                            ? 'bg-[#34D399]'
                            : item.status === 'yellow'
                              ? 'bg-[#FBBF24]'
                              : 'bg-[#F87171]'
                      }`}
                    />
                    <span className="text-xs font-bold text-[#F4F1EA]">{item.label}</span>
                    <span className="text-[10px] font-mono text-[#9BA6B2]">{item.currentBpm} BPM</span>
                  </div>
                  <div className="text-[11px] text-[#9BA6B2] truncate mt-0.5">{item.notes}</div>
                </div>
                {!item.locked && (
                  <button
                    type="button"
                    onClick={() => {
                      const preview = recordPracticeFeedback(state, item.id, 'limpo');
                      onUpdateState((prev) => recordPracticeFeedback(prev, item.id, 'limpo').state);
                      setVaultFeedback({ label: item.label, messagePt: preview.messagePt });
                    }}
                    className="shrink-0 h-8 px-2.5 rounded-lg bg-[#34D399]/15 border border-[#34D399]/40 text-[11px] font-bold text-[#6EE7B7] hover:bg-[#34D399]/25 cursor-pointer"
                  >
                    +1 Limpo
                  </button>
                )}
              </div>
            ))}
            {vaultFeedback && (
              <div
                role="status"
                data-testid="vault-inline-feedback"
                className="rounded-xl bg-[#102420] border border-[#34D399]/55 px-3.5 py-2.5 text-xs text-[#A7F3D0] leading-relaxed"
              >
                <strong className="text-[#6EE7B7]">{vaultFeedback.label}:</strong>{' '}
                {vaultFeedback.messagePt}
              </div>
            )}
            {stuckLessons.map((ls) => (
              <button
                key={ls.id}
                type="button"
                onClick={() => onOpenLesson(ls.id)}
                className="w-full rounded-xl bg-[#F87171]/10 border border-[#F87171]/35 p-3 text-left flex items-center justify-between cursor-pointer"
              >
                <span className="text-xs font-bold text-[#FCA5A5]">Aula travando: {ls.title}</span>
                <span className="text-[11px] font-mono text-[#9BA6B2]">Abrir</span>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl bg-[#141B24] border border-[#243040] p-4 space-y-3">
            <h2 className="text-sm font-bold text-[#F4F1EA]">
              Revisão Espaçada (SRS: 1→3→7→14d) · {dueQueue.length}{' '}
              {dueQueue.length === 1 ? 'vencida' : 'vencidas'}
            </h2>
            {dueQueue.length === 0 ? (
              <p className="text-xs text-[#9BA6B2]">Tudo em dia! Conclua aulas na Trilha para agendar revisões.</p>
            ) : (
              <div className="space-y-2">
                {dueQueue.slice(0, 6).map((q) => (
                  <div
                    key={`${q.kind}_${q.id}`}
                    className="rounded-lg bg-[#10161F] border border-[#243040] px-3 py-2 flex items-center justify-between text-xs"
                  >
                    <span className="text-[#F4F1EA] font-medium truncate">{q.label}</span>
                    <span className="font-mono text-[11px] text-[#FF8A00] shrink-0">
                      {q.intervalDays}d
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl bg-[#141B24] border border-[#243040] p-4 space-y-2.5">
            <h2 className="text-sm font-bold text-[#F4F1EA]">Domínio por Pilar</h2>
            {pillars.map((p) => (
              <div key={p.id} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#F4F1EA] font-medium">{p.label}</span>
                  <span className="font-mono text-[#9BA6B2]">{p.percent}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-[#243040] overflow-hidden">
                  <div className="h-full bg-[#38BDF8]" style={{ width: `${p.percent}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Optional Cloud Sync Panel (Supabase hybrid with localStorage) */}
      <div
        id="cloud-sync-panel"
        data-testid="cloud-sync-panel"
        className="rounded-2xl bg-[#141B24] border border-[#243040] p-4 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {cloudSync.isConfigured ? (
              <Cloud className="w-4 h-4 text-[#38BDF8]" aria-hidden="true" />
            ) : (
              <CloudOff className="w-4 h-4 text-[#9BA6B2]" aria-hidden="true" />
            )}
            <h2 className="text-sm font-bold text-[#F4F1EA]">Sincronizar (Nuvem)</h2>
          </div>

          <span
            data-testid="cloud-sync-status-badge"
            className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold ${
              cloudSync.status === 'synced'
                ? 'bg-[#34D399]/15 border-[#34D399]/40 text-[#6EE7B7]'
                : cloudSync.status === 'conflict'
                  ? 'bg-[#FBBF24]/15 border-[#FBBF24]/45 text-[#FDE68A]'
                  : cloudSync.status === 'error'
                    ? 'bg-[#F87171]/15 border-[#F87171]/45 text-[#FCA5A5]'
                    : cloudSync.status === 'syncing'
                      ? 'bg-[#38BDF8]/15 border-[#38BDF8]/45 text-[#BAE6FD]'
                      : 'bg-[#10161F] border-[#243040] text-[#9BA6B2]'
            }`}
          >
            {cloudSync.isConfigured ? cloudSync.statusMessage : 'Modo local (sem nuvem configurada)'}
          </span>
        </div>

        {!cloudSync.isConfigured ? (
          <div className="rounded-xl bg-[#10161F] border border-[#243040] p-3 text-xs text-[#9BA6B2] leading-relaxed space-y-1">
            <p>
              <strong className="text-[#F4F1EA]">Modo local (sem nuvem configurada)</strong>: todo o seu progresso fica salvo automaticamente neste aparelho.
            </p>
            <p className="text-[11px]">
              Para sincronizar PC ↔ celular via Supabase, basta definir <code className="text-[#FF8A00]">VITE_SUPABASE_URL</code> e{' '}
              <code className="text-[#FF8A00]">VITE_SUPABASE_ANON_KEY</code> na Vercel ou no arquivo <code className="text-[#F4F1EA]">.env</code>.
            </p>
          </div>
        ) : !cloudSync.userEmail ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void cloudSync.signIn(emailInput, passwordInput);
            }}
            className="rounded-xl bg-[#10161F] border border-[#243040] p-3.5 space-y-3"
          >
            <p className="text-xs text-[#9BA6B2]">
              Entre ou crie uma conta com e-mail e senha para sincronizar seu progresso entre PC e celular.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="space-y-1 text-xs">
                <span className="text-[#9BA6B2] block">E-mail</span>
                <input
                  type="email"
                  autoComplete="email"
                  value={emailInput}
                  onChange={(e) => {
                    setEmailInput(e.target.value);
                    cloudSync.clearAuthMessages();
                  }}
                  placeholder="seu@email.com"
                  className="w-full h-10 px-3 rounded-lg bg-[#141B24] border border-[#243040] focus:border-[#FF8A00] focus:outline-none text-xs text-[#F4F1EA]"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-[#9BA6B2] block">Senha (mín. 6 caracteres)</span>
                <input
                  type="password"
                  autoComplete="current-password"
                  value={passwordInput}
                  onChange={(e) => {
                    setPasswordInput(e.target.value);
                    cloudSync.clearAuthMessages();
                  }}
                  placeholder="••••••"
                  className="w-full h-10 px-3 rounded-lg bg-[#141B24] border border-[#243040] focus:border-[#FF8A00] focus:outline-none text-xs text-[#F4F1EA]"
                />
              </label>
            </div>

            {cloudSync.authError && (
              <div className="text-xs font-medium text-[#FCA5A5]">{cloudSync.authError}</div>
            )}
            {cloudSync.authInfo && (
              <div className="text-xs font-medium text-[#6EE7B7]">{cloudSync.authInfo}</div>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={cloudSync.authBusy}
                className="h-10 px-4 rounded-xl bg-[#FF8A00] text-[#0B0F14] text-xs font-bold disabled:opacity-60 cursor-pointer"
              >
                {cloudSync.authBusy ? 'Aguarde...' : 'Entrar'}
              </button>
              <button
                type="button"
                disabled={cloudSync.authBusy}
                onClick={() => void cloudSync.signUp(emailInput, passwordInput)}
                className="h-10 px-4 rounded-xl bg-[#1B2431] border border-[#243040] hover:border-[#38BDF8] text-xs font-semibold text-[#F4F1EA] disabled:opacity-60 cursor-pointer"
              >
                Criar conta
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-3">
            <div className="rounded-xl bg-[#10161F] border border-[#243040] p-3 flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5 text-xs">
                <div className="text-[#F4F1EA] font-semibold flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#34D399]" aria-hidden="true" />
                  Conectado como <span className="font-mono text-[#38BDF8]">{cloudSync.userEmail}</span>
                </div>
                <div className="text-[11px] text-[#9BA6B2]">
                  {cloudSync.lastSyncedAt
                    ? `Última sincronização: ${new Date(cloudSync.lastSyncedAt).toLocaleString('pt-BR')}`
                    : 'Sincronização automática ativada ao salvar alterações.'}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={cloudSync.status === 'syncing'}
                  onClick={() => void cloudSync.syncNow()}
                  className="h-9 px-3 rounded-lg bg-[#38BDF8]/15 border border-[#38BDF8]/45 text-xs font-bold text-[#BAE6FD] inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${cloudSync.status === 'syncing' ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  Sincronizar agora
                </button>
                <button
                  type="button"
                  disabled={cloudSync.authBusy}
                  onClick={() => void cloudSync.signOut()}
                  className="h-9 px-3 rounded-lg bg-[#1B2431] border border-[#243040] hover:border-[#F87171]/60 text-xs font-semibold text-[#9BA6B2] hover:text-[#FCA5A5] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  Sair
                </button>
              </div>
            </div>

            {cloudSync.conflict && cloudSummary && (
              <div
                data-testid="cloud-conflict-box"
                className="rounded-xl bg-[#FBBF24]/10 border border-[#FBBF24]/45 p-3.5 space-y-2.5"
              >
                <div className="flex items-start gap-2 text-xs font-bold text-[#FDE68A]">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Este aparelho tem dados diferentes da nuvem. Escolha qual progresso deseja manter para nunca perder nada por engano:
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] font-mono">
                  <div className="rounded-lg bg-[#10161F] border border-[#243040] p-2.5 text-[#9BA6B2]">
                    <div className="text-[#F4F1EA] font-bold">Na nuvem</div>
                    <div>{cloudSummary.xp} XP · {cloudSummary.lessonsDone}/51 aulas · {cloudSummary.examsDone} provas</div>
                    <div>Atualizado: {new Date(cloudSync.conflict.cloudUpdatedAt).toLocaleString('pt-BR')}</div>
                  </div>
                  <div className="rounded-lg bg-[#10161F] border border-[#243040] p-2.5 text-[#9BA6B2]">
                    <div className="text-[#FF8A00] font-bold">Neste aparelho</div>
                    <div>{localSummary.xp} XP · {localSummary.lessonsDone}/51 aulas · {localSummary.examsDone} provas</div>
                    <div>Atualizado: {new Date(cloudSync.conflict.localUpdatedAt).toLocaleString('pt-BR')}</div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void cloudSync.chooseCloudData()}
                    className="h-10 px-3.5 rounded-xl bg-[#38BDF8] text-[#0B0F14] text-xs font-bold cursor-pointer"
                  >
                    Usar dados da nuvem
                  </button>
                  <button
                    type="button"
                    onClick={() => void cloudSync.chooseLocalData()}
                    className="h-10 px-3.5 rounded-xl bg-[#FF8A00] text-[#0B0F14] text-xs font-bold cursor-pointer"
                  >
                    Enviar dados deste aparelho para a nuvem
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Backup JSON Export / Import / Audit Log / Reset */}
      <div className="rounded-2xl bg-[#141B24] border border-[#243040] p-4 space-y-3">
        <h2 className="text-sm font-bold text-[#F4F1EA]">Backup Local & Auditoria (100% Offline)</h2>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => triggerJsonDownload(state)}
            className="h-10 px-3.5 rounded-xl bg-[#1B2431] border border-[#243040] hover:border-[#FF8A00] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#FF8A00]" aria-hidden="true" />
            Exportar progresso (.json)
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="h-10 px-3.5 rounded-xl bg-[#1B2431] border border-[#243040] hover:border-[#38BDF8] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-4 h-4 text-[#38BDF8]" aria-hidden="true" />
            Importar progresso (.json)
          </button>
          <button
            type="button"
            onClick={() => {
              setCopiedMsg(false);
              setAuditLogText(generateAuditLog(state));
            }}
            className="h-10 px-3.5 rounded-xl bg-[#34D399]/15 border border-[#34D399]/45 hover:bg-[#34D399]/25 text-xs font-bold text-[#6EE7B7] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
            Gerar Log de Auditoria
          </button>
          <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={handleImport} />

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="h-10 px-3.5 rounded-xl bg-[#F87171]/10 border border-[#F87171]/35 text-xs font-semibold text-[#FCA5A5] inline-flex items-center gap-1.5 cursor-pointer ml-auto"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Resetar progresso
            </button>
          ) : (
            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={() => {
                  onResetAll();
                  setConfirmReset(false);
                }}
                className="h-10 px-3 rounded-xl bg-[#F87171] text-[#0B0F14] text-xs font-bold cursor-pointer"
              >
                Confirmar reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="h-10 px-3 rounded-xl bg-[#1B2431] text-xs font-semibold cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          )}
        </div>

        {pendingImport && (
          <div
            data-testid="import-confirm-box"
            className="rounded-xl bg-[#38BDF8]/10 border border-[#38BDF8]/45 p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
          >
            <span className="text-[#F4F1EA]">
              Backup válido detectado (<strong>{pendingImport.xp} XP</strong> ·{' '}
              <strong>{Object.keys(pendingImport.lessons).length}/51</strong> aulas). Substituir os dados atuais deste aparelho?
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={confirmImportOverwrite}
                className="h-9 px-3 rounded-lg bg-[#38BDF8] text-[#0B0F14] font-bold cursor-pointer"
              >
                Confirmar importação
              </button>
              <button
                type="button"
                onClick={() => setPendingImport(null)}
                className="h-9 px-3 rounded-lg bg-[#1B2431] text-[#9BA6B2] font-semibold cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          </div>
        )}

        {importMsg && (
          <div className={`text-xs font-medium ${importMsg.ok ? 'text-[#34D399]' : 'text-[#F87171]'}`}>
            {importMsg.text}
          </div>
        )}
      </div>

      {/* Audit Log Modal */}
      {auditLogText !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Log de Auditoria"
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-3xl max-h-[85vh] rounded-2xl bg-[#141B24] border border-[#243040] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-[#243040]">
              <h3 className="text-sm font-bold text-[#F4F1EA]">
                Log de Auditoria (51 aulas · Acordes · Raio-X · Gabarito)
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(auditLogText);
                    setCopiedMsg(true);
                    window.setTimeout(() => setCopiedMsg(false), 2000);
                  }}
                  className="h-8 px-3 rounded-lg bg-[#FF8A00] text-[#0B0F14] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  {copiedMsg ? 'Copiado!' : 'Copiar Log'}
                </button>
                <button
                  type="button"
                  onClick={() => setAuditLogText(null)}
                  className="h-8 w-8 rounded-lg bg-[#1B2431] border border-[#243040] inline-flex items-center justify-center text-[#9BA6B2] hover:text-[#F4F1EA] cursor-pointer"
                  aria-label="Fechar log"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
            <pre className="p-4 overflow-auto text-[11px] leading-relaxed font-mono text-[#CBD5E1] bg-[#0B0F14] whitespace-pre">
              {auditLogText}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
};
