import { useCallback, useEffect, useRef, useState } from 'react';
import { StorageState } from '../types/domain';
import {
  CloudConflictInfo,
  CloudSyncStatus,
  SupabaseSession,
  applyMergedCloudExtensions,
  fetchCloudState,
  getSupabaseClient,
  isSupabaseConfigured,
  mapAuthErrorPt,
  readLocalCloudExtensions,
  resolveInitialCloudSync,
  upsertCloudState,
} from './supabaseSync';
import { CloudExtensions } from './professorEngine';

export interface CloudSyncController {
  isConfigured: boolean;
  status: CloudSyncStatus;
  statusMessage: string;
  userEmail: string | null;
  lastSyncedAt: string | null;
  conflict: CloudConflictInfo | null;
  authBusy: boolean;
  authError: string | null;
  authInfo: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  syncNow: () => Promise<void>;
  chooseCloudData: () => Promise<void>;
  chooseLocalData: () => Promise<void>;
  clearAuthMessages: () => void;
}

export interface CloudSyncOptions {
  extensionSyncKey?: string;
  onExtensionsMerged?: (merged: CloudExtensions) => void;
}

export function useCloudSync(
  state: StorageState,
  onReplaceState: (nextState: StorageState) => void,
  options?: CloudSyncOptions
): CloudSyncController {
  const configured = isSupabaseConfigured();
  const [session, setSession] = useState<SupabaseSession | null>(null);
  const [status, setStatus] = useState<CloudSyncStatus>(configured ? 'logged_out' : 'local_only');
  const [statusMessage, setStatusMessage] = useState<string>(
    configured
      ? 'Nuvem configurada — entre com e-mail e senha para sincronizar.'
      : 'Modo local (sem nuvem configurada)'
  );
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [conflict, setConflict] = useState<CloudConflictInfo | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authInfo, setAuthInfo] = useState<string | null>(null);

  const latestStateRef = useRef<StorageState>(state);
  latestStateRef.current = state;
  const onExtensionsMergedRef = useRef(options?.onExtensionsMerged);
  onExtensionsMergedRef.current = options?.onExtensionsMerged;
  const extensionSyncKey = options?.extensionSyncKey ?? '';
  const initialSyncReadyRef = useRef(false);
  const suppressNextDebounceRef = useRef(false);
  const activeHandshakeUserRef = useRef<string | null>(null);
  const debounceTimerRef = useRef<number | null>(null);

  const runHandshake = useCallback(
    async (userId: string) => {
      const client = getSupabaseClient();
      if (!client) return;
      if (activeHandshakeUserRef.current === userId) return;
      activeHandshakeUserRef.current = userId;
      initialSyncReadyRef.current = false;
      setStatus('syncing');
      setStatusMessage('Verificando progresso na nuvem...');

      try {
        const { row, error } = await fetchCloudState(client, userId);
        if (error) {
          setStatus('error');
          setStatusMessage(`Não foi possível consultar a nuvem (${error}). Seus dados locais estão salvos.`);
          return;
        }
        const localExtensions = readLocalCloudExtensions();
        const res = resolveInitialCloudSync(latestStateRef.current, row, localExtensions);
        if (res.action === 'push_local') {
          const mergedExt = res.cloudExtensions
            ? applyMergedCloudExtensions(res.cloudExtensions)
            : localExtensions;
          onExtensionsMergedRef.current?.(mergedExt);
          const up = await upsertCloudState(client, userId, latestStateRef.current, mergedExt);
          if (!up.ok) {
            setStatus('error');
            setStatusMessage(`Falha ao enviar para a nuvem (${up.error}).`);
            return;
          }
          initialSyncReadyRef.current = true;
          setConflict(null);
          setLastSyncedAt(up.updatedAt ?? new Date().toISOString());
          setStatus('synced');
          setStatusMessage('Sincronizado com a nuvem');
        } else if (res.action === 'already_synced') {
          if (res.cloudExtensions) {
            const mergedExt = applyMergedCloudExtensions(res.cloudExtensions);
            onExtensionsMergedRef.current?.(mergedExt);
          }
          initialSyncReadyRef.current = true;
          setConflict(null);
          setLastSyncedAt(res.cloudUpdatedAt);
          setStatus('synced');
          setStatusMessage('Sincronizado com a nuvem');
        } else if (res.action === 'pull_cloud') {
          suppressNextDebounceRef.current = true;
          if (res.cloudExtensions) {
            const mergedExt = applyMergedCloudExtensions(res.cloudExtensions);
            onExtensionsMergedRef.current?.(mergedExt);
          }
          onReplaceState(res.cloudState);
          initialSyncReadyRef.current = true;
          setConflict(null);
          setLastSyncedAt(res.cloudUpdatedAt);
          setStatus('synced');
          setStatusMessage('Progresso da nuvem carregado neste aparelho');
        } else {
          setConflict(res.conflict);
          setStatus('conflict');
          setStatusMessage('Conflito detectado: escolha qual progresso manter.');
        }
      } catch {
        setStatus('error');
        setStatusMessage('Sem conexão com a nuvem — mantendo backup local normalmente.');
      } finally {
        activeHandshakeUserRef.current = null;
      }
    },
    [onReplaceState]
  );

  // Initialize Supabase auth listener ONLY when env vars exist
  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) {
      setStatus('local_only');
      setStatusMessage('Modo local (sem nuvem configurada)');
      return;
    }

    let mounted = true;
    client.auth
      .getSession()
      .then(({ data }) => {
        if (!mounted) return;
        const s = data.session ?? null;
        setSession(s);
        if (s?.user?.id) {
          void runHandshake(s.user.id);
        } else {
          setStatus('logged_out');
          setStatusMessage('Nuvem disponível — entre para sincronizar PC ↔ celular.');
        }
      })
      .catch(() => {
        if (!mounted) return;
        setStatus('error');
        setStatusMessage('Falha ao inicializar sessão na nuvem (modo local ativo).');
      });

    const { data: sub } = client.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      if (nextSession?.user?.id) {
        void runHandshake(nextSession.user.id);
      } else {
        initialSyncReadyRef.current = false;
        setConflict(null);
        setLastSyncedAt(null);
        setStatus('logged_out');
        setStatusMessage('Desconectado da nuvem (modo local ativo).');
      }
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [runHandshake]);

  // Auto-sync with 1.5s debounce on state updates when logged in and conflict-free
  useEffect(() => {
    const client = getSupabaseClient();
    const userId = session?.user?.id;
    if (!client || !userId || !initialSyncReadyRef.current || conflict !== null) {
      return;
    }
    if (suppressNextDebounceRef.current) {
      suppressNextDebounceRef.current = false;
      return;
    }

    if (debounceTimerRef.current) {
      window.clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = window.setTimeout(async () => {
      setStatus('syncing');
      setStatusMessage('Salvando alterações na nuvem...');
      const up = await upsertCloudState(client, userId, latestStateRef.current, readLocalCloudExtensions());
      if (up.ok) {
        setLastSyncedAt(up.updatedAt ?? new Date().toISOString());
        setStatus('synced');
        setStatusMessage('Sincronizado com a nuvem');
      } else {
        setStatus('error');
        setStatusMessage(`Erro ao sincronizar (${up.error}). Progresso mantido localmente.`);
      }
    }, 1500);

    return () => {
      if (debounceTimerRef.current) {
        window.clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
    };
  }, [state, extensionSyncKey, session, conflict]);

  const clearAuthMessages = useCallback(() => {
    setAuthError(null);
    setAuthInfo(null);
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const client = getSupabaseClient();
    if (!client) return;
    setAuthError(null);
    setAuthInfo(null);
    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes('@') || password.length < 6) {
      setAuthError('Informe um e-mail válido e senha com pelo menos 6 caracteres.');
      return;
    }
    setAuthBusy(true);
    try {
      const { error } = await client.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });
      if (error) {
        setAuthError(mapAuthErrorPt(error.message));
      }
    } catch {
      setAuthError('Erro de conexão ao tentar entrar.');
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const signUp = useCallback(async (email: string, password: string) => {
    const client = getSupabaseClient();
    if (!client) return;
    setAuthError(null);
    setAuthInfo(null);
    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes('@') || password.length < 6) {
      setAuthError('Informe um e-mail válido e senha com pelo menos 6 caracteres.');
      return;
    }
    setAuthBusy(true);
    try {
      const { data, error } = await client.auth.signUp({
        email: cleanEmail,
        password,
      });
      if (error) {
        setAuthError(mapAuthErrorPt(error.message));
      } else if (!data.session) {
        setAuthInfo('Conta criada! Verifique sua caixa de entrada para confirmar o e-mail e depois clique em Entrar.');
      } else {
        setAuthInfo('Conta criada e conectada com sucesso!');
      }
    } catch {
      setAuthError('Erro de conexão ao criar conta.');
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    const client = getSupabaseClient();
    if (!client) return;
    if (debounceTimerRef.current) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    setAuthBusy(true);
    setAuthError(null);
    setAuthInfo(null);
    try {
      await client.auth.signOut();
    } finally {
      initialSyncReadyRef.current = false;
      setSession(null);
      setConflict(null);
      setLastSyncedAt(null);
      setStatus('logged_out');
      setStatusMessage('Saiu da nuvem — seu progresso segue salvo neste aparelho.');
      setAuthBusy(false);
    }
  }, []);

  const syncNow = useCallback(async () => {
    const client = getSupabaseClient();
    const userId = session?.user?.id;
    if (!client || !userId) return;
    if (debounceTimerRef.current) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    setStatus('syncing');
    setStatusMessage('Sincronizando agora...');
    const { row, error } = await fetchCloudState(client, userId);
    if (error) {
      setStatus('error');
      setStatusMessage(`Erro ao consultar nuvem (${error}).`);
      return;
    }
    const localExtensions = readLocalCloudExtensions();
    const res = resolveInitialCloudSync(latestStateRef.current, row, localExtensions);
    if (res.action === 'already_synced') {
      if (res.cloudExtensions) {
        const mergedExt = applyMergedCloudExtensions(res.cloudExtensions);
        onExtensionsMergedRef.current?.(mergedExt);
      }
      initialSyncReadyRef.current = true;
      setConflict(null);
      setLastSyncedAt(res.cloudUpdatedAt);
      setStatus('synced');
      setStatusMessage('Tudo atualizado com a nuvem');
      return;
    }
    if (res.action === 'pull_cloud') {
      suppressNextDebounceRef.current = true;
      if (res.cloudExtensions) {
        const mergedExt = applyMergedCloudExtensions(res.cloudExtensions);
        onExtensionsMergedRef.current?.(mergedExt);
      }
      onReplaceState(res.cloudState);
      initialSyncReadyRef.current = true;
      setConflict(null);
      setLastSyncedAt(res.cloudUpdatedAt);
      setStatus('synced');
      setStatusMessage('Dados da nuvem baixados com sucesso');
      return;
    }
    if (res.action === 'conflict' && !initialSyncReadyRef.current) {
      setConflict(res.conflict);
      setStatus('conflict');
      setStatusMessage('Conflito detectado: escolha qual progresso manter.');
      return;
    }
    // Otherwise push current device state + merged extensions
    const candidateExt =
      res.action === 'conflict' ? res.conflict.cloudExtensions : res.cloudExtensions;
    const mergedExt = candidateExt
      ? applyMergedCloudExtensions(candidateExt)
      : localExtensions;
    onExtensionsMergedRef.current?.(mergedExt);
    const up = await upsertCloudState(client, userId, latestStateRef.current, mergedExt);
    if (up.ok) {
      initialSyncReadyRef.current = true;
      setConflict(null);
      setLastSyncedAt(up.updatedAt ?? new Date().toISOString());
      setStatus('synced');
      setStatusMessage('Progresso enviado para a nuvem');
    } else {
      setStatus('error');
      setStatusMessage(`Erro ao enviar dados (${up.error}).`);
    }
  }, [session, onReplaceState]);

  const chooseCloudData = useCallback(async () => {
    if (!conflict) return;
    suppressNextDebounceRef.current = true;
    if (conflict.cloudExtensions) {
      const mergedExt = applyMergedCloudExtensions(conflict.cloudExtensions);
      onExtensionsMergedRef.current?.(mergedExt);
    }
    onReplaceState(conflict.cloudState);
    initialSyncReadyRef.current = true;
    setLastSyncedAt(conflict.cloudUpdatedAt);
    setConflict(null);
    setStatus('synced');
    setStatusMessage('Dados da nuvem aplicados neste aparelho');
  }, [conflict, onReplaceState]);

  const chooseLocalData = useCallback(async () => {
    const client = getSupabaseClient();
    const userId = session?.user?.id;
    if (!client || !userId) return;
    setStatus('syncing');
    setStatusMessage('Enviando dados deste aparelho para a nuvem...');
    const up = await upsertCloudState(client, userId, latestStateRef.current, readLocalCloudExtensions());
    if (up.ok) {
      initialSyncReadyRef.current = true;
      setConflict(null);
      setLastSyncedAt(up.updatedAt ?? new Date().toISOString());
      setStatus('synced');
      setStatusMessage('Dados deste aparelho enviados para a nuvem');
    } else {
      setStatus('error');
      setStatusMessage(`Falha ao enviar (${up.error}).`);
    }
  }, [session]);

  return {
    isConfigured: configured,
    status,
    statusMessage,
    userEmail: session?.user?.email ?? null,
    lastSyncedAt,
    conflict,
    authBusy,
    authError,
    authInfo,
    signIn,
    signUp,
    signOut,
    syncNow,
    chooseCloudData,
    chooseLocalData,
    clearAuthMessages,
  };
}
