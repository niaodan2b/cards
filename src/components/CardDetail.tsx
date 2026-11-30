import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Archive, ArchiveRestore, ChevronLeft, Ellipsis, FolderInput, Pencil, Trash2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { MarkdownEditor } from '@/components/MarkdownEditor'
import { EditCardDialog } from '@/components/EditCardDialog'
import { MoveCardDialog } from '@/components/MoveCardDialog'
import { useRemoveCard, useUpdateCardArchived, useUpdateCardContent } from '@/hooks/useCards'
import { api } from '@/lib/api'
import { highlightText } from '@/lib/highlight'
import type { Card } from '@/lib/types'

type CardDetailProps = {
  card: Card
  keyword?: string
  autoFocus?: boolean
  onBack?: () => void
  onDeleted: () => void
  onMoved: (collectionId: number) => void
}

export function CardDetail({
  card,
  keyword = '',
  autoFocus = false,
  onBack,
  onDeleted,
  onMoved,
}: CardDetailProps) {
  const [content, setContent] = useState(card.content)
  const [error, setError] = useState<string | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [moveOpen, setMoveOpen] = useState(false)
  const contentRef = useRef(card.content)
  const savedContentRef = useRef(card.content)
  const queryClient = useQueryClient()
  const updateContent = useUpdateCardContent()
  const updateArchived = useUpdateCardArchived()
  const removeCard = useRemoveCard()

  contentRef.current = content

  useEffect(() => {
    savedContentRef.current = card.content
  }, [card.content])

  const saveContent = async (next: string) => {
    if (next === savedContentRef.current) return
    try {
      await updateContent.mutateAsync({ id: card.id, content: next })
      savedContentRef.current = next
      setError(null)
    } catch (err) {
      setError((err as Error).message)
    }
  }

  useEffect(() => {
    return () => {
      const latest = contentRef.current
      if (latest === savedContentRef.current) return
      void api.updateCardContent({ id: card.id, content: latest }).then(() => {
        void queryClient.invalidateQueries({ queryKey: ['cards'] })
      })
    }
  }, [card.id, queryClient])

  const confirmRemove = async () => {
    try {
      await removeCard.mutateAsync(card.id)
      setConfirmOpen(false)
      onDeleted()
    } catch (err) {
      setError((err as Error).message)
      setConfirmOpen(false)
    }
  }

  const toggleArchived = async () => {
    try {
      await updateArchived.mutateAsync({ id: card.id, archived: !card.archived })
      setError(null)
    } catch (err) {
      setError((err as Error).message)
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <div className="flex h-10 shrink-0 items-center justify-between gap-3 border-b px-4">
        <div className="flex min-w-0 items-center gap-1">
          {onBack ? (
            <Button variant="ghost" size="icon-sm" onClick={onBack}>
              <ChevronLeft />
            </Button>
          ) : null}
          <h2 className="min-w-0 truncate text-base font-medium">{highlightText(card.title, keyword)}</h2>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" />}>
              <Ellipsis />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-auto">
              <DropdownMenuItem disabled={updateArchived.isPending} onClick={() => void toggleArchived()}>
                {card.archived ? <ArchiveRestore /> : <Archive />}
                {card.archived ? '取消归档' : '归档'}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setEditOpen(true)}>
                <Pencil />
                编辑
              </DropdownMenuItem>
              {card.archived ? null : (
                <DropdownMenuItem onClick={() => setMoveOpen(true)}>
                  <FolderInput />
                  移动到合集
                </DropdownMenuItem>
              )}
              <DropdownMenuItem variant="destructive" onClick={() => setConfirmOpen(true)}>
                <Trash2 />
                删除
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
        <MarkdownEditor
          content={content}
          keyword={keyword}
          autoFocus={autoFocus}
          onChange={setContent}
          onBlur={(markdown) => {
            void saveContent(markdown)
          }}
        />
      </div>
      {error && <p className="border-t px-4 py-2 text-sm text-destructive">{error}</p>}

      <EditCardDialog open={editOpen} onOpenChange={setEditOpen} card={card} />
      {card.archived ? null : (
        <MoveCardDialog card={card} open={moveOpen} onOpenChange={setMoveOpen} onMoved={onMoved} />
      )}

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogTitle>删除卡片</AlertDialogTitle>
            <AlertDialogDescription>
              确定删除「{card.title}」？此操作不可恢复。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>
              <X />
              取消
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={removeCard.isPending}
              onClick={() => void confirmRemove()}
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
