import { useCallback, useEffect, useRef, useState } from 'react';
import type { FishboneSessionData } from '../types/fishbone';
import { getSessionKey, isDraftSession, subscribeUrlChange } from '../utils/session';
import {
  createDefaultSessionData,
  createId,
  hasStoredSession,
  loadSessionData,
  saveSessionData,
} from '../utils/storage';

export function useFishboneStore() {
  const [sessionKey, setSessionKey] = useState<string>(() => getSessionKey());
  const [data, setData] = useState<FishboneSessionData>(() =>
    createDefaultSessionData(getSessionKey()),
  );
  const [isLoaded, setIsLoaded] = useState<boolean>(false);

  const dataRef = useRef<FishboneSessionData>(data);
  dataRef.current = data;

  const prevSessionKeyRef = useRef<string>(sessionKey);

  useEffect(() => {
    return subscribeUrlChange((nextUrl) => {
      const nextKey = getSessionKey(nextUrl);
      setSessionKey((prev) => (prev === nextKey ? prev : nextKey));
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    const previousKey = prevSessionKeyRef.current;
    const previousData = dataRef.current;
    prevSessionKeyRef.current = sessionKey;

    async function syncSession() {
      setIsLoaded(false);

      // If user took notes on a fresh "draft" chat and then sent the first message
      // (causing the SPA to assign a real session ID), carry those draft notes over
      // when the new session has no saved data yet.
      const prevPlatform = previousKey.split(':')[0];
      const nextPlatform = sessionKey.split(':')[0];
      const previousHasNotes = previousData.stages.some((s) => s.items.length > 0);
      const shouldMigrateDraft =
        previousKey !== sessionKey &&
        prevPlatform === nextPlatform &&
        isDraftSession(previousKey) &&
        !isDraftSession(sessionKey) &&
        previousHasNotes;

      if (shouldMigrateDraft) {
        const exists = await hasStoredSession(sessionKey);
        if (!exists && !cancelled) {
          const migrated: FishboneSessionData = {
            ...previousData,
            sessionKey,
            updatedAt: Date.now(),
          };
          await saveSessionData(migrated);
          await saveSessionData(createDefaultSessionData(previousKey));
          setData(migrated);
          setIsLoaded(true);
          return;
        }
      }

      const loaded = await loadSessionData(sessionKey);
      if (!cancelled) {
        setData(loaded);
        setIsLoaded(true);
      }
    }

    void syncSession();

    return () => {
      cancelled = true;
    };
  }, [sessionKey]);

  const commit = useCallback(
    (updater: (prev: FishboneSessionData) => FishboneSessionData) => {
      setData((prev) => {
        const next: FishboneSessionData = {
          ...updater(prev),
          updatedAt: Date.now(),
        };
        void saveSessionData(next);
        return next;
      });
    },
    [],
  );

  const setProjectTitle = useCallback(
    (title: string) => {
      const trimmed = title.trim();
      if (!trimmed) return;
      commit((prev) => ({ ...prev, projectTitle: trimmed }));
    },
    [commit],
  );

  const setActiveStage = useCallback(
    (stageId: string) => {
      commit((prev) => {
        if (!prev.stages.some((s) => s.id === stageId)) return prev;
        return { ...prev, activeStageId: stageId };
      });
    },
    [commit],
  );

  const addStage = useCallback(
    (title: string) => {
      const trimmed = title.trim();
      if (!trimmed) return;
      const newStageId = createId('stage');
      commit((prev) => ({
        ...prev,
        stages: [
          ...prev.stages,
          { id: newStageId, title: trimmed, items: [] },
        ],
        activeStageId: newStageId,
      }));
    },
    [commit],
  );

  const renameStage = useCallback(
    (stageId: string, newTitle: string) => {
      const trimmed = newTitle.trim();
      if (!trimmed) return;
      commit((prev) => ({
        ...prev,
        stages: prev.stages.map((stage) =>
          stage.id === stageId ? { ...stage, title: trimmed } : stage,
        ),
      }));
    },
    [commit],
  );

  const deleteStage = useCallback(
    (stageId: string): boolean => {
      if (dataRef.current.stages.length <= 1) {
        return false;
      }
      commit((prev) => {
        if (prev.stages.length <= 1) return prev;
        const remaining = prev.stages.filter((s) => s.id !== stageId);
        const nextActive =
          prev.activeStageId === stageId ? remaining[0].id : prev.activeStageId;
        return {
          ...prev,
          stages: remaining,
          activeStageId: nextActive,
        };
      });
      return true;
    },
    [commit],
  );

  const addItemToActiveStage = useCallback(
    (text: string): { stageTitle: string } | null => {
      const cleaned = text.trim();
      if (!cleaned) return null;

      const current = dataRef.current;
      const targetStage =
        current.stages.find((s) => s.id === current.activeStageId) ?? current.stages[0];
      if (!targetStage) return null;

      const newItem = {
        id: createId('note'),
        text: cleaned,
        createdAt: Date.now(),
      };

      commit((prev) => ({
        ...prev,
        stages: prev.stages.map((stage) =>
          stage.id === targetStage.id
            ? { ...stage, items: [...stage.items, newItem] }
            : stage,
        ),
      }));

      return { stageTitle: targetStage.title };
    },
    [commit],
  );

  const deleteItem = useCallback(
    (stageId: string, itemId: string) => {
      commit((prev) => ({
        ...prev,
        stages: prev.stages.map((stage) =>
          stage.id === stageId
            ? { ...stage, items: stage.items.filter((item) => item.id !== itemId) }
            : stage,
        ),
      }));
    },
    [commit],
  );

  const moveItem = useCallback(
    (fromStageId: string, toStageId: string, itemId: string) => {
      if (fromStageId === toStageId) return;
      commit((prev) => {
        const sourceStage = prev.stages.find((s) => s.id === fromStageId);
        const targetStage = prev.stages.find((s) => s.id === toStageId);
        if (!sourceStage || !targetStage) return prev;

        const movingItem = sourceStage.items.find((item) => item.id === itemId);
        if (!movingItem) return prev;

        return {
          ...prev,
          stages: prev.stages.map((stage) => {
            if (stage.id === fromStageId) {
              return {
                ...stage,
                items: stage.items.filter((item) => item.id !== itemId),
              };
            }
            if (stage.id === toStageId) {
              return {
                ...stage,
                items: [...stage.items, movingItem],
              };
            }
            return stage;
          }),
        };
      });
    },
    [commit],
  );

  const clearAllItems = useCallback(() => {
    commit((prev) => ({
      ...prev,
      stages: prev.stages.map((stage) => ({ ...stage, items: [] })),
    }));
  }, [commit]);

  return {
    sessionKey,
    data,
    isLoaded,
    setProjectTitle,
    setActiveStage,
    addStage,
    renameStage,
    deleteStage,
    addItemToActiveStage,
    deleteItem,
    moveItem,
    clearAllItems,
  };
}
