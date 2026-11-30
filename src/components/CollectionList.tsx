import { useState } from 'react'
import { Archive, Loader2, Pencil, Plus, Settings, Trash2, X } from 'lucide-react'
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
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from '@/components/ui/context-menu'
import { CollectionNameDialog } from '@/components/CollectionNameDialog'
import { SettingsDialog } from '@/components/SettingsDialog'
import { useRemoveCollection } from '@/hooks/useCards'
import { cn } from '@/lib/utils'
import type { Collection } from '@/lib/types'

type CollectionListProps = {
  collections: Collection[]
  counts: Record<number, number>
  totalCounts?: Record<number, number>
  archivedCount: number
  archivedSelected: boolean
  selectedId: number | null
  appVersion?: string
  checkingUpdate?: boolean
  showFooter?: boolean
  totalCards?: number
  dropTargetId?: number | null
  onSelect: (id: number) => void
  onSelectArchived: () => void
  onCreated: (id: number) => void
  onDeleted: (id: number) => void
}

export function CollectionList({
  collections,
  counts,
  totalCounts,
  archivedCount,
  archivedSelected,
  selectedId,
  appVersion,
  checkingUpdate,
  showFooter = false,
  totalCards = 0,
  dropTargetId = null,
  onSelect,
  onSelectArchived,
  onCreated,
  onDeleted,
}: CollectionListProps) {
  const [createOpen, setCreateOpen] = useState(false)
  const [renaming, setRenaming] = useState<Collection | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [pendingDelete, setPendingDelete] = useState<Collection | null>(null)
  const [error, setError] = useState<string | null>(null)
  const removeCollection = useRemoveCollection()

  const defaultName = collections.find((collection) => collection.is_default)?.name ?? '默认合集'

  const confirmDelete = async () => {
    if (!pendingDelete) return
    try {
      await removeCollection.mutateAsync(pendingDelete.id)
      setError(null)
      setPendingDelete(null)
      onDeleted(pendingDelete.id)
    } catch (err) {
      setError((err as Error).message)
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <div className="flex h-10 shrink-0 items-center justify-between border-b px-3">
        <div className="flex items-center gap-1.5">
          <span className="text-sm font-medium">合集</span>
          {appVersion ? (
            <span className="text-[11px] tabular-nums leading-none text-muted-foreground">{appVersion}</span>
          ) : null}
          {checkingUpdate ? <Loader2 className="size-3 animate-spin text-muted-foreground" /> : null}
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="新增合集"
          title="新增合集"
          onClick={() => setCreateOpen(true)}
        >
          <Plus />
        </Button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-1.5">
        {collections.map((collection) => (
          <ContextMenu key={collection.id}>
            <ContextMenuTrigger
              render={<button type="button" />}
              className={cn(
                'flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm outline-none select-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50 data-popup-open:bg-muted',
                selectedId === collection.id && 'bg-muted',
                dropTargetId === collection.id && 'bg-primary/10 ring-2 ring-primary/40',
              )}
              data-collection-id={collection.id}
              onClick={() => onSelect(collection.id)}
            >
              <span className="min-w-0 flex-1 truncate">{collection.name}</span>
              <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                {counts[collection.id] ?? 0}
              </span>
            </ContextMenuTrigger>
            <ContextMenuContent>
              <ContextMenuItem
                onClick={() => {
                  setError(null)
                  setRenaming(collection)
                }}
              >
                <Pencil />
                重命名
              </ContextMenuItem>
              {collection.is_default ? (
                <ContextMenuItem disabled>默认合集不可删除</ContextMenuItem>
              ) : (
                <ContextMenuItem
                  variant="destructive"
                  onClick={() => {
                    setError(null)
                    setPendingDelete(collection)
                  }}
                >
                  <Trash2 />
                  删除合集
                </ContextMenuItem>
              )}
            </ContextMenuContent>
          </ContextMenu>
        ))}
        {collections.length === 0 ? (
          <p className="px-2.5 py-2 text-xs text-muted-foreground">暂无合集</p>
        ) : null}
      </div>
      <div className="shrink-0 border-t p-1">
        <button
          type="button"
          className={cn(
            'flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm outline-none select-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50',
            archivedSelected && 'bg-muted',
          )}
          onClick={onSelectArchived}
        >
          <Archive className="size-4 shrink-0 text-muted-foreground" />
          <span className="min-w-0 flex-1 truncate">已归档</span>
          <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{archivedCount}</span>
        </button>
      </div>
      {showFooter ? (
        <>
          <div className="flex h-8 shrink-0 items-center justify-between border-t px-3">
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label="设置"
              onClick={() => setSettingsOpen(true)}
            >
              <Settings />
            </Button>
            <span className="text-xs tabular-nums text-muted-foreground">{totalCards}</span>
          </div>
          <SettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} />
        </>
      ) : null}

      <CollectionNameDialog open={createOpen} onOpenChange={setCreateOpen} onCreated={onCreated} />
      <CollectionNameDialog
        open={renaming !== null}
        collection={renaming}
        onOpenChange={(open) => {
          if (!open) setRenaming(null)
        }}
      />

      <AlertDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open && !removeCollection.isPending) {
            setPendingDelete(null)
            setError(null)
          }
        }}
      >
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogTitle>删除合集</AlertDialogTitle>
            <AlertDialogDescription>
              确定删除「{pendingDelete?.name}」？其中的{' '}
              {pendingDelete ? (totalCounts?.[pendingDelete.id] ?? counts[pendingDelete.id] ?? 0) : 0}{' '}
              张卡片将移动到「{defaultName}」。
            </AlertDialogDescription>
            {error ? <p className="text-sm text-destructive">{error}</p> : null}
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={removeCollection.isPending}>
              <X />
              取消
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={removeCollection.isPending}
              onClick={(event) => {
                event.preventDefault()
                void confirmDelete()
              }}
            >
              <Trash2 />
              删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
