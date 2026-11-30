import { useEffect, useRef, useState, type ComponentProps, type FormEvent } from 'react'
import { Archive, ArchiveRestore, ChevronLeft, FolderInput, Plus, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { CardSearchInput } from '@/components/CardSearchInput'
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from '@/components/ui/context-menu'
import { MoveCardDialog } from '@/components/MoveCardDialog'
import type { CardDragStartPoint } from '@/hooks/useCardDrag'
import { useUpdateCardArchived } from '@/hooks/useCards'
import { cn } from '@/lib/utils'
import { contentSnippet, highlightText } from '@/lib/highlight'
import type { Card, Collection } from '@/lib/types'

type CardListProps = {
  cards: Card[]
  collections: Collection[]
  collectionName?: string
  // 已归档列表：不可新增，卡片来自多个合集，操作以“取消归档”为主
  archived?: boolean
  keyword: string
  selectedId: number | null
  showCollectionNames?: boolean
  draggingId?: number | null
  dropError?: string | null
  onSelect: (id: number) => void
  onCreate: () => void
  onSearch: (keyword: string) => void
  onMoved: (cardId: number, collectionId: number) => void
  onDragStart?: (card: Card, point: CardDragStartPoint) => void
  onBack?: () => void
}

export function CardList({
  cards,
  collections,
  collectionName,
  archived = false,
  keyword,
  selectedId,
  showCollectionNames = false,
  draggingId = null,
  dropError = null,
  onSelect,
  onCreate,
  onSearch,
  onMoved,
  onDragStart,
  onBack,
}: CardListProps) {
  const [draft, setDraft] = useState(keyword)
  const [error, setError] = useState<string | null>(null)
  const [moveTarget, setMoveTarget] = useState<Card | null>(null)
  const updateArchived = useUpdateCardArchived()

  useEffect(() => {
    setDraft(keyword)
  }, [keyword])

  const collectionNames = new Map(collections.map((collection) => [collection.id, collection.name]))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    onSearch(draft.trim())
  }

  const reset = () => {
    setDraft('')
    onSearch('')
  }

  const toggleArchive = async (card: Card) => {
    try {
      await updateArchived.mutateAsync({ id: card.id, archived: !card.archived })
      setError(null)
    } catch (err) {
      setError((err as Error).message)
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <div className="flex h-10 shrink-0 items-center justify-between gap-2 border-b px-3">
        <div className="flex min-w-0 items-center gap-1">
          {onBack ? (
            <Button variant="ghost" size="icon-sm" aria-label="返回合集" onClick={onBack}>
              <ChevronLeft />
            </Button>
          ) : null}
          <span className="truncate text-sm font-medium">{collectionName ?? (archived ? '已归档' : '卡片')}</span>
        </div>
        {archived ? null : (
          <Button size="sm" disabled={!collectionName} onClick={onCreate}>
            <Plus />
            新增
          </Button>
        )}
      </div>
      <form className="relative z-10 flex items-center gap-1.5 border-b px-3 py-2" onSubmit={submit}>
        <CardSearchInput
          id="cards-search"
          archived={archived}
          value={draft}
          onChange={setDraft}
          onPick={onSelect}
        />
        {keyword ? (
          <Button type="button" variant="outline" size="sm" onClick={reset}>
            <RotateCcw />
            重置
          </Button>
        ) : null}
      </form>
      {error || dropError ? (
        <p className="border-b px-3 py-1.5 text-sm text-destructive">{error ?? dropError}</p>
      ) : null}
      <div className="min-h-0 flex-1 overflow-y-auto p-1.5">
        {cards.length === 0 ? (
          <p className="px-2.5 py-6 text-center text-xs text-muted-foreground">
            {keyword ? '没有匹配的卡片' : archived ? '暂无归档卡片' : '该合集暂无卡片'}
          </p>
        ) : (
          cards.map((card) => (
            <CardListItem
              key={card.id}
              card={card}
              keyword={keyword}
              selected={selectedId === card.id}
              dragging={draggingId === card.id}
              collectionName={showCollectionNames ? collectionNames.get(card.collection_id) : undefined}
              onSelect={onSelect}
              onToggleArchive={(target) => void toggleArchive(target)}
              onMove={archived ? undefined : (target) => setMoveTarget(target)}
              onDragStart={archived || card.archived ? undefined : onDragStart}
            />
          ))
        )}
      </div>

      {moveTarget ? (
        <MoveCardDialog
          card={moveTarget}
          open
          onOpenChange={(open) => {
            if (!open) setMoveTarget(null)
          }}
          onMoved={(collectionId) => {
            onMoved(moveTarget.id, collectionId)
            setMoveTarget(null)
          }}
        />
      ) : null}
    </div>
  )
}

type CardListItemProps = {
  card: Card
  keyword: string
  selected: boolean
  dragging: boolean
  collectionName?: string
  onSelect: (id: number) => void
  onToggleArchive: (card: Card) => void
  onMove?: (card: Card) => void
  onDragStart?: (card: Card, point: CardDragStartPoint) => void
}

// Base UI 的 ContextMenuTrigger 不随 render 的元素收窄事件类型，仍按 div 推导，这里直接取它的处理函数参数类型。
type TriggerPointerDownEvent = Parameters<
  NonNullable<ComponentProps<typeof ContextMenuTrigger>['onPointerDown']>
>[0]
type TriggerTouchEndEvent = Parameters<
  NonNullable<ComponentProps<typeof ContextMenuTrigger>['onTouchEnd']>
>[0]

function CardListItem({
  card,
  keyword,
  selected,
  dragging,
  collectionName,
  onSelect,
  onToggleArchive,
  onMove,
  onDragStart,
}: CardListItemProps) {
  const pointerTypeRef = useRef('mouse')
  const suppressClickRef = useRef(false)
  const snippet = keyword ? contentSnippet(card.content, keyword) : ''

  const handleOpenChange = (open: boolean) => {
    if (!open || pointerTypeRef.current !== 'touch') return
    suppressClickRef.current = true
    window.setTimeout(() => {
      suppressClickRef.current = false
    }, 350)
  }

  const handlePointerDown = (event: TriggerPointerDownEvent) => {
    pointerTypeRef.current = event.pointerType
    onDragStart?.(card, {
      pointerType: event.pointerType,
      button: event.button,
      clientX: event.clientX,
      clientY: event.clientY,
    })
  }

  const handleTouchStart = () => {
    pointerTypeRef.current = 'touch'
  }

  const handleTouchEnd = (event: TriggerTouchEndEvent) => {
    if (suppressClickRef.current) event.preventDefault()
  }

  const handleClick = () => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false
      return
    }
    onSelect(card.id)
  }

  return (
    <ContextMenu onOpenChange={handleOpenChange}>
      <ContextMenuTrigger
        render={<button type="button" />}
        className={cn(
          'flex w-full flex-col gap-1 rounded-lg px-2.5 py-2 text-left outline-none select-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50 data-popup-open:bg-muted',
          selected && 'bg-muted',
          onDragStart && 'cursor-grab',
          dragging && 'opacity-40',
        )}
        onPointerDown={handlePointerDown}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onClick={handleClick}
      >
        <span className="flex w-full min-w-0 flex-col gap-1">
          <span className="truncate text-sm">{highlightText(card.title, keyword)}</span>
          {snippet ? (
            <span className="line-clamp-1 text-xs text-muted-foreground">{highlightText(snippet, keyword)}</span>
          ) : null}
          {collectionName ? (
            <span className="truncate text-[11px] text-muted-foreground">{collectionName}</span>
          ) : null}
        </span>
      </ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuItem onClick={() => onToggleArchive(card)}>
          {card.archived ? <ArchiveRestore /> : <Archive />}
          {card.archived ? '取消归档' : '归档'}
        </ContextMenuItem>
        {onMove ? (
          <ContextMenuItem onClick={() => onMove(card)}>
            <FolderInput />
            移动到合集…
          </ContextMenuItem>
        ) : null}
      </ContextMenuContent>
    </ContextMenu>
  )
}
