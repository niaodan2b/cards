import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, Download, X } from 'lucide-react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { Update } from '@tauri-apps/plugin-updater'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { CollectionList } from '@/components/CollectionList'
import { CardList } from '@/components/CardList'
import { CardDetail } from '@/components/CardDetail'
import { CreateCardDialog } from '@/components/CreateCardDialog'
import { AuthDialog } from '@/components/AuthDialog'
import { useCardList, useCollectionList, useUpdateCardCollection } from '@/hooks/useCards'
import { useCardDrag } from '@/hooks/useCardDrag'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { cn } from '@/lib/utils'
import { ShortcutsProvider, useShortcutListener } from '@/hooks/useShortcuts'
import {
  checkAppUpdate,
  getAppVersion,
  installAppUpdate,
  isTauri,
  updateProgressLabel,
  updateProgressValue,
  type UpdateProgress,
} from '@/lib/updater'

const queryClient = new QueryClient()

const COLLECTION_STORAGE_KEY = 'cards.collection'
// 「已归档」不是真实合集，用 0 作为列表标识（真实合集 id 从 1 开始）
const ARCHIVED_VIEW_ID = 0

type DetailHistoryState = { cardDetail: number; collection: number }
type CardListHistoryState = { collection: number; cardSearch?: true }
type MobilePage = 'collections' | 'cards' | 'detail'

function isDetailState(state: unknown): state is DetailHistoryState {
  return (
    typeof state === 'object' &&
    state !== null &&
    'cardDetail' in state &&
    typeof (state as DetailHistoryState).cardDetail === 'number' &&
    'collection' in state &&
    typeof (state as DetailHistoryState).collection === 'number'
  )
}

function isCardListState(state: unknown): state is CardListHistoryState {
  return (
    typeof state === 'object' &&
    state !== null &&
    'collection' in state &&
    typeof (state as CardListHistoryState).collection === 'number'
  )
}

function isSearchState(state: unknown): state is CardListHistoryState {
  return isCardListState(state) && state.cardSearch === true
}

function loadStoredCollectionId(): number | null {
  try {
    const raw = localStorage.getItem(COLLECTION_STORAGE_KEY)
    if (!raw) return null
    const id = Number(raw)
    return Number.isInteger(id) && id >= ARCHIVED_VIEW_ID ? id : null
  } catch {
    return null
  }
}

function saveStoredCollectionId(id: number) {
  try {
    localStorage.setItem(COLLECTION_STORAGE_KEY, String(id))
  } catch {}
}

function clearStoredCollectionId() {
  try {
    localStorage.removeItem(COLLECTION_STORAGE_KEY)
  } catch {}
}

function CardsPage() {
  const isDesktop = useMediaQuery('(min-width: 1024px)')
  const [keyword, setKeyword] = useState('')
  const { data: collections = [], isFetching: collectionsFetching } = useCollectionList()
  const { data: allCards = [] } = useCardList({ archived: 'all' })
  const [selectedCollectionId, setSelectedCollectionId] = useState<number | null>(null)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [mobilePage, setMobilePage] = useState<MobilePage>('collections')
  const [autoFocusId, setAutoFocusId] = useState<number | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [pendingUpdate, setPendingUpdate] = useState<Update | null>(null)
  const [updating, setUpdating] = useState(false)
  const [updateProgress, setUpdateProgress] = useState<UpdateProgress | null>(null)
  const [appVersion, setAppVersion] = useState('')
  const [checkingUpdate, setCheckingUpdate] = useState(isTauri)
  const [dropError, setDropError] = useState<string | null>(null)
  const moveCard = useUpdateCardCollection()
  const dragGhostRef = useRef<HTMLDivElement>(null)

  const archivedView = selectedCollectionId === ARCHIVED_VIEW_ID
  const searching = keyword.trim().length > 0
  const { data: cards = [] } = useCardList({
    q: keyword,
    collectionId: searching || archivedView ? undefined : (selectedCollectionId ?? undefined),
    // 已归档视图只看已归档卡片；搜索与合集视图只看未归档卡片
    archived: archivedView,
    enabled: searching || selectedCollectionId !== null,
  })

  // 合集计数只算未归档卡片；totalCounts 用于删除合集时的转移提示
  const { counts, totalCounts, archivedCount } = useMemo(() => {
    const active: Record<number, number> = {}
    const total: Record<number, number> = {}
    let archived = 0
    for (const card of allCards) {
      total[card.collection_id] = (total[card.collection_id] ?? 0) + 1
      if (card.archived) {
        archived += 1
        continue
      }
      active[card.collection_id] = (active[card.collection_id] ?? 0) + 1
    }
    return { counts: active, totalCounts: total, archivedCount: archived }
  }, [allCards])

  const activeCollection = archivedView
    ? null
    : (collections.find((collection) => collection.id === selectedCollectionId) ?? null)
  const selected = allCards.find((card) => card.id === selectedId) ?? null

  useEffect(() => {
    let cancelled = false
    void (async () => {
      const version = await getAppVersion()
      if (!cancelled) setAppVersion(version)
      try {
        const update = await checkAppUpdate()
        if (!cancelled && update) setPendingUpdate(update)
      } finally {
        if (!cancelled) setCheckingUpdate(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  // 恢复上次选中的合集或「已归档」；列表变化（如被删除）时回落到默认合集，再回落到第一项
  useEffect(() => {
    if (collections.length === 0) return
    if (
      selectedCollectionId !== null &&
      (selectedCollectionId === ARCHIVED_VIEW_ID ||
        collections.some((collection) => collection.id === selectedCollectionId))
    ) {
      return
    }
    // 新建/删除合集后列表仍在重拉取，等最新数据回来再决定，避免把刚选中的新合集覆盖掉
    if (collectionsFetching) return
    const stored = loadStoredCollectionId()
    if (stored === ARCHIVED_VIEW_ID) {
      setSelectedCollectionId(ARCHIVED_VIEW_ID)
      return
    }
    const next =
      collections.find((collection) => collection.id === stored) ??
      collections.find((collection) => collection.is_default) ??
      collections[0]
    if (!next) return
    setSelectedCollectionId(next.id)
    saveStoredCollectionId(next.id)
  }, [collections, collectionsFetching, selectedCollectionId])

  // 移动端刷新后按历史状态恢复到对应页面
  useEffect(() => {
    const state: unknown = history.state
    if (isDetailState(state)) {
      setSelectedCollectionId(state.collection)
      setSelectedId(state.cardDetail)
      setMobilePage('detail')
      saveStoredCollectionId(state.collection)
      return
    }
    if (isCardListState(state)) {
      setSelectedCollectionId(state.collection)
      setSelectedId(null)
      setMobilePage('cards')
      saveStoredCollectionId(state.collection)
    }
  }, [])

  useEffect(() => {
    const onPop = () => {
      const state: unknown = history.state
      if (isDetailState(state)) {
        setSelectedCollectionId(state.collection)
        setSelectedId(state.cardDetail)
        setMobilePage('detail')
        return
      }
      if (isCardListState(state)) {
        setSelectedCollectionId(state.collection)
        setSelectedId(null)
        setMobilePage('cards')
        if (!isSearchState(state)) setKeyword('')
        return
      }
      setSelectedId(null)
      setKeyword('')
      setMobilePage('collections')
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  const handleInstallUpdate = async () => {
    if (!pendingUpdate) return
    setUpdating(true)
    setUpdateProgress({ downloaded: 0, status: 'downloading' })
    try {
      await installAppUpdate(pendingUpdate, setUpdateProgress)
    } catch {
      setUpdating(false)
      setUpdateProgress(null)
    }
  }

  const selectCollection = (id: number) => {
    setSelectedCollectionId(id)
    saveStoredCollectionId(id)
    setSelectedId(null)
    setKeyword('')
    if (isDesktop) return
    setMobilePage('cards')
    history.pushState({ collection: id }, '')
  }

  const selectArchived = () => {
    setSelectedCollectionId(ARCHIVED_VIEW_ID)
    saveStoredCollectionId(ARCHIVED_VIEW_ID)
    setSelectedId(null)
    setKeyword('')
    if (isDesktop) return
    setMobilePage('cards')
    history.pushState({ collection: ARCHIVED_VIEW_ID }, '')
  }

  const handleSelect = (id: number) => {
    const card = allCards.find((item) => item.id === id) ?? null
    // 在「已归档」里点开卡片时保持归档上下文，不跟随卡片所属合集切换
    const collectionId = archivedView ? ARCHIVED_VIEW_ID : (card?.collection_id ?? selectedCollectionId)
    if (collectionId === null) return
    if (!archivedView && collectionId !== selectedCollectionId) {
      setSelectedCollectionId(collectionId)
      saveStoredCollectionId(collectionId)
    }
    setSelectedId(id)
    setAutoFocusId(null)
    if (isDesktop) return
    setMobilePage('detail')
    const state: unknown = history.state
    if (isCardListState(state) && state.collection !== collectionId) {
      // 全局搜索跨合集点选时，先让当前卡片列表的历史状态跟随目标合集，返回时保持上下文一致
      history.replaceState({ ...state, collection: collectionId }, '')
    }
    const nextState: DetailHistoryState = { cardDetail: id, collection: collectionId }
    if (isDetailState(history.state)) {
      history.replaceState(nextState, '')
    } else {
      history.pushState(nextState, '')
    }
  }

  const handleCreated = (id: number) => {
    if (!isDesktop) {
      if (mobilePage === 'collections' && selectedCollectionId !== null) {
        history.pushState({ collection: selectedCollectionId }, '')
        setMobilePage('cards')
      }
      return
    }
    setSelectedId(id)
    setAutoFocusId(id)
  }

  const handleDeleted = () => {
    setSelectedId(null)
    if (isDetailState(history.state)) {
      history.back()
    } else {
      setMobilePage('cards')
    }
  }

  const handleDetailBack = () => {
    if (isDetailState(history.state)) {
      history.back()
    } else {
      setSelectedId(null)
      setMobilePage('cards')
    }
  }

  const handleCardListBack = () => {
    if (isCardListState(history.state)) {
      history.back()
    } else {
      setMobilePage('collections')
    }
  }

  const handleCollectionCreated = (id: number) => {
    setSelectedCollectionId(id)
    saveStoredCollectionId(id)
    setSelectedId(null)
    setKeyword('')
  }

  const handleCollectionDeleted = (id: number) => {
    if (id !== selectedCollectionId) return
    clearStoredCollectionId()
    setSelectedCollectionId(null)
    setSelectedId(null)
    setKeyword('')
  }

  const handleMoved = (_cardId: number, collectionId: number) => {
    setSelectedCollectionId(collectionId)
    saveStoredCollectionId(collectionId)
    if (isDesktop) return
    const state: unknown = history.state
    if (isDetailState(state)) {
      history.replaceState({ cardDetail: state.cardDetail, collection: collectionId }, '')
    } else if (isCardListState(state)) {
      history.replaceState({ ...state, collection: collectionId }, '')
    }
  }

  const moveCardToCollection = useCallback(
    async (cardId: number, collectionId: number) => {
      setDropError(null)
      try {
        await moveCard.mutateAsync({ id: cardId, collection_id: collectionId })
      } catch (err) {
        setDropError((err as Error).message)
      }
    },
    [moveCard],
  )

  const { drag, startDrag } = useCardDrag({
    ghostRef: dragGhostRef,
    onDrop: (cardId, collectionId) => void moveCardToCollection(cardId, collectionId),
  })

  const handleDragStart = useCallback(
    (...args: Parameters<typeof startDrag>) => {
      setDropError(null)
      startDrag(...args)
    },
    [startDrag],
  )

  const handleSearch = (q: string) => {
    const next = q.trim()
    setKeyword(next)
    if (isDesktop || mobilePage !== 'cards') return
    if (next) {
      if (
        !isSearchState(history.state) &&
        !isDetailState(history.state) &&
        selectedCollectionId !== null
      ) {
        history.pushState({ collection: selectedCollectionId, cardSearch: true }, '')
      }
    } else if (isSearchState(history.state)) {
      history.back()
    }
  }

  const handleCreate = useCallback(() => {
    // 「已归档」里没有可新增的合集
    if (selectedCollectionId === null || selectedCollectionId === ARCHIVED_VIEW_ID) return
    setCreateOpen(true)
  }, [selectedCollectionId])

  const handleFocusSearch = useCallback(() => {
    const el = document.getElementById('cards-search') as HTMLInputElement | null
    el?.focus()
    el?.select()
  }, [])

  useShortcutListener({
    onCreateCard: handleCreate,
    onSearch: handleFocusSearch,
  })

  const collectionList = (
    <CollectionList
      collections={collections}
      counts={counts}
      totalCounts={totalCounts}
      archivedCount={archivedCount}
      archivedSelected={archivedView}
      selectedId={selectedCollectionId}
      appVersion={appVersion}
      checkingUpdate={checkingUpdate}
      showFooter={isDesktop}
      totalCards={allCards.length}
      dropTargetId={drag?.collectionId ?? null}
      onSelect={selectCollection}
      onSelectArchived={selectArchived}
      onCreated={handleCollectionCreated}
      onDeleted={handleCollectionDeleted}
    />
  )

  const cardList = (
    <CardList
      cards={cards}
      collections={collections}
      collectionName={activeCollection?.name}
      archived={archivedView}
      keyword={keyword}
      selectedId={selectedId}
      showCollectionNames={searching || archivedView}
      draggingId={drag?.card.id ?? null}
      dropError={dropError}
      onSelect={handleSelect}
      onCreate={handleCreate}
      onSearch={handleSearch}
      onMoved={handleMoved}
      onDragStart={isDesktop ? handleDragStart : undefined}
      onBack={isDesktop ? undefined : handleCardListBack}
    />
  )

  const detail = selected ? (
    <CardDetail
      key={selected.id}
      card={selected}
      keyword={keyword}
      autoFocus={selected.id === autoFocusId}
      onBack={isDesktop ? undefined : handleDetailBack}
      onDeleted={handleDeleted}
      onMoved={(collectionId) => handleMoved(selected.id, collectionId)}
    />
  ) : (
    <div className="flex h-full flex-col items-center justify-center gap-2 text-sm text-muted-foreground/60">
      <span>{selectedCollectionId === null ? '未选中合集' : '未选中卡片'}</span>
      {isDesktop ? null : (
        <Button variant="outline" size="sm" onClick={handleDetailBack}>
          <ChevronLeft />
          返回
        </Button>
      )}
    </div>
  )

  return (
    <div className="flex h-dvh min-h-0 w-full overflow-hidden pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]">
      {isDesktop ? (
        <>
          <aside className="w-56 shrink-0 border-r">{collectionList}</aside>
          <aside className="w-72 shrink-0 border-r">{cardList}</aside>
          <main className="min-w-0 flex-1">{detail}</main>
        </>
      ) : (
        <main className="grid min-h-0 min-w-0 flex-1 grid-cols-1 grid-rows-[minmax(0,1fr)]">
          <div
            className={cn(
              'col-start-1 row-start-1 h-full min-h-0 overflow-hidden',
              mobilePage !== 'collections' && 'pointer-events-none invisible',
            )}
            inert={mobilePage !== 'collections'}
          >
            {collectionList}
          </div>
          <div
            className={cn(
              'col-start-1 row-start-1 h-full min-h-0 overflow-hidden',
              mobilePage !== 'cards' && 'pointer-events-none invisible',
            )}
            inert={mobilePage !== 'cards'}
          >
            {cardList}
          </div>
          {mobilePage === 'detail' ? (
            <div className="col-start-1 row-start-1 h-full min-h-0 overflow-hidden">{detail}</div>
          ) : null}
        </main>
      )}
      <CreateCardDialog
        open={createOpen}
        collectionId={archivedView ? null : selectedCollectionId}
        onOpenChange={setCreateOpen}
        onCreated={handleCreated}
      />
      <AuthDialog />

      <AlertDialog
        open={!!pendingUpdate}
        onOpenChange={(open) => {
          if (!open && !updating) {
            setPendingUpdate(null)
            setUpdateProgress(null)
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{pendingUpdate?.version}</AlertDialogTitle>
          </AlertDialogHeader>
          {updating ? (
            <div className="grid gap-2">
              <Progress value={updateProgressValue(updateProgress) ?? null} />
              <AlertDialogDescription className="tabular-nums">
                {updateProgressLabel(updateProgress ?? { downloaded: 0, status: 'downloading' })}
              </AlertDialogDescription>
            </div>
          ) : null}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={updating}>
              <X />
              取消
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={updating}
              onClick={(e) => {
                e.preventDefault()
                void handleInstallUpdate()
              }}
            >
              <Download />
              更新
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <div
        ref={dragGhostRef}
        aria-hidden
        className={cn(
          'pointer-events-none fixed top-0 left-0 z-50 max-w-60 truncate rounded-md border bg-background px-2 py-1 text-sm shadow-md',
          drag ? '' : 'hidden',
        )}
      >
        {drag?.card.title}
      </div>
    </div>
  )
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ShortcutsProvider>
        <CardsPage />
      </ShortcutsProvider>
    </QueryClientProvider>
  )
}
