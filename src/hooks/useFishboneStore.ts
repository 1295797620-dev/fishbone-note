import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AiStagesExtractionResult,
  FishboneItem,
  FishboneSessionData,
  FishboneStage,
} from '../types/fishbone';
import { getSessionKey, isDraftSession, subscribeUrlChange } from '../utils/session';
import { matchBestStageForSelection } from '../utils/stageMatcher';
import {
  createDefaultSessionData,
  createId,
  hasStoredSession,
  loadSessionData,
  removeSessionData,
  saveSessionData,
} from '../utils/storage';

interface UseFishboneStoreOptions {
  /** When false (extension UI closed), URL polling is paused and synced immediately upon reopen */
  enabled?: boolean;
}

export function useFishboneStore({ enabled = true }: UseFishboneStoreOptions = {}) {
  const [sessionKey, setSessionKey] = useState<string>(() => getSessionKey());
  const [data, setData] = useState<FishboneSessionData>(() =>
    createDefaultSessionData(getSessionKey()),
  );
  const [isLoaded, setIsLoaded] = useState<boolean>(false);

  const dataRef = useRef<FishboneSessionData>(data);
  dataRef.current = data;

  const prevSessionKeyRef = useRef<string>(sessionKey);
  const draftDirtyRef = useRef<boolean>(false);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    // Immediately sync URL in case user switched chats while the fishbone was closed
    const currentKey = getSessionKey(window.location.href);
    setSessionKey((prev) => (prev === currentKey ? prev : currentKey));

    return subscribeUrlChange((nextUrl) => {
      const nextKey = getSessionKey(nextUrl);
      setSessionKey((prev) => (prev === nextKey ? prev : nextKey));
    });
  }, [enabled]);

  useEffect(() => {
    let cancelled = false;
    const previousKey = prevSessionKeyRef.current;
    const previousData = dataRef.current;
    const wasDraftDirty = draftDirtyRef.current;
    prevSessionKeyRef.current = sessionKey;

    async function syncSession() {
      setIsLoaded(false);

      // Opening a brand-new conversation (no chatId yet) always renders a fresh transient blank fishbone.
      if (isDraftSession(sessionKey)) {
        draftDirtyRef.current = false;
        if (!cancelled) {
          setData(createDefaultSessionData(sessionKey));
          setIsLoaded(true);
        }
        return;
      }

      // Migrate transient draft notes when SPA assigns a real chatId after first message
      const prevPlatform = previousKey.split(':')[0];
      const nextPlatform = sessionKey.split(':')[0];
      const previousHasNotes = previousData.stages.some((s) => s.items.length > 0);
      const shouldMigrateDraft =
        previousKey !== sessionKey &&
        prevPlatform === nextPlatform &&
        isDraftSession(previousKey) &&
        (wasDraftDirty || previousHasNotes);

      if (shouldMigrateDraft) {
        const exists = await hasStoredSession(sessionKey);
        if (!exists && !cancelled) {
          const migrated: FishboneSessionData = {
            ...previousData,
            sessionKey,
            updatedAt: Date.now(),
          };
          draftDirtyRef.current = false;
          await saveSessionData(migrated);
          setData(migrated);
          setIsLoaded(true);
          return;
        }
      }

      draftDirtyRef.current = false;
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
        if (isDraftSession(next.sessionKey)) {
          draftDirtyRef.current = true;
        } else {
          void saveSessionData(next);
        }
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

  const addItemToStage = useCallback(
    (
      stageId: string,
      text: string,
      sourceHeading?: string,
    ): { itemId: string; stageId: string; stageTitle: string } | null => {
      const cleaned = text.trim();
      if (!cleaned) return null;

      const current = dataRef.current;
      const targetStage =
        current.stages.find((s) => s.id === stageId) ??
        current.stages.find((s) => s.id === current.activeStageId) ??
        current.stages[0];
      if (!targetStage) return null;

      const newItem: FishboneItem = {
        id: createId('note'),
        text: cleaned,
        createdAt: Date.now(),
        sourceHeading: sourceHeading?.trim() || undefined,
      };

      commit((prev) => ({
        ...prev,
        activeStageId: targetStage.id,
        stages: prev.stages.map((stage) =>
          stage.id === targetStage.id
            ? { ...stage, items: [...stage.items, newItem] }
            : stage,
        ),
      }));

      return {
        itemId: newItem.id,
        stageId: targetStage.id,
        stageTitle: targetStage.title,
      };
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
    (
      fromStageId: string,
      toStageId: string,
      itemId: string,
      options?: { activateTarget?: boolean },
    ) => {
      if (fromStageId === toStageId) return;
      commit((prev) => {
        const sourceStage = prev.stages.find((s) => s.id === fromStageId);
        const targetStage = prev.stages.find((s) => s.id === toStageId);
        if (!sourceStage || !targetStage) return prev;

        const movingItem = sourceStage.items.find((item) => item.id === itemId);
        if (!movingItem) return prev;

        const pinnedItem: FishboneItem = {
          ...movingItem,
          userAssigned: true,
        };

        return {
          ...prev,
          activeStageId: options?.activateTarget ? targetStage.id : prev.activeStageId,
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
                items: [...stage.items, pinnedItem],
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

  /**
   * Completely removes the current session's stored fishbone data and resets UI to a clean default fishbone.
   */
  const deleteCurrentSession = useCallback(async () => {
    const key = dataRef.current.sessionKey;
    draftDirtyRef.current = false;
    if (!isDraftSession(key)) {
      await removeSessionData(key);
    }
    setData(createDefaultSessionData(key));
  }, []);

  /**
   * Safely merges AI-extracted stages while guaranteeing ZERO loss of user-captured items
   * and smartly placing any unmapped items by semantic/heading similarity instead of blindly dumping into stage[0].
   */
  const applyAiStages = useCallback(
    (result: AiStagesExtractionResult) => {
      const cleanedStages = (result.stages ?? [])
        .map((s) => ({
          title: typeof s.title === 'string' ? s.title.trim() : '',
          itemIds: Array.isArray(s.itemIds)
            ? s.itemIds.filter((id) => typeof id === 'string')
            : [],
        }))
        .filter((s) => s.title.length > 0);

      if (cleanedStages.length === 0) return;

      commit((prev) => {
        const itemMap = new Map<string, { item: FishboneItem; prevStageTitle: string }>();
        const existingTitleToId = new Map<string, string>();

        for (const stage of prev.stages) {
          existingTitleToId.set(stage.title.trim().toLowerCase(), stage.id);
          for (const item of stage.items) {
            itemMap.set(item.id, { item, prevStageTitle: stage.title });
          }
        }

        const assignedIds = new Set<string>();
        const nextStages: FishboneStage[] = cleanedStages.map((extracted) => {
          const normalizedTitle = extracted.title.toLowerCase();
          const reusedId = existingTitleToId.get(normalizedTitle) ?? createId('stage');
          const stageItems: FishboneItem[] = [];

          for (const rawId of extracted.itemIds) {
            if (assignedIds.has(rawId)) continue;
            const found = itemMap.get(rawId);
            if (found) {
              stageItems.push(found.item);
              assignedIds.add(rawId);
            }
          }

          return {
            id: reusedId,
            title: extracted.title,
            items: stageItems,
          };
        });

        // Guarantee zero data loss with smart fallback matching
        for (const [itemId, { item, prevStageTitle }] of itemMap.entries()) {
          if (assignedIds.has(itemId)) continue;
          const exactPrevMatch = nextStages.find(
            (s) => s.title.toLowerCase() === prevStageTitle.toLowerCase(),
          );
          if (exactPrevMatch) {
            exactPrevMatch.items.push(item);
          } else {
            const smart = matchBestStageForSelection(
              nextStages,
              nextStages[0].id,
              item.text,
              {
                heading: item.sourceHeading || prevStageTitle,
                paragraph: '',
              },
            );
            const target =
              nextStages.find((s) => s.id === smart.stageId) ?? nextStages[0];
            target.items.push(item);
          }
          assignedIds.add(itemId);
        }

        const nextActiveStageId = nextStages.some((s) => s.id === prev.activeStageId)
          ? prev.activeStageId
          : nextStages[0].id;

        return {
          ...prev,
          projectTitle:
            typeof result.projectTitle === 'string' && result.projectTitle.trim()
              ? result.projectTitle.trim()
              : prev.projectTitle,
          stages: nextStages,
          activeStageId: nextActiveStageId,
        };
      });
    },
    [commit],
  );

  return {
    sessionKey,
    data,
    isLoaded,
    setProjectTitle,
    setActiveStage,
    addStage,
    renameStage,
    deleteStage,
    addItemToStage,
    deleteItem,
    moveItem,
    clearAllItems,
    deleteCurrentSession,
    applyAiStages,
  };
}
