import { useState } from 'react'
import { Check } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { useCollectionList, useUpdateCardCollection } from '@/hooks/useCards'
import { cn } from '@/lib/utils'
import type { Card } from '@/lib/types'

type MoveCardDialogProps = {
  card: Card
  open: boolean
  onOpenChange: (open: boolean) => void
  onMoved: (collectionId: number) => void
}

export function MoveCardDialog({ card, open, onOpenChange, onMoved }: MoveCardDialogProps) {
  const { data: collections = [] } = useCollectionList()
  const moveCard = useUpdateCardCollection()
  const [error, setError] = useState<string | null>(null)

  const handleOpenChange = (next: boolean) => {
    if (!next) setError(null)
    onOpenChange(next)
  }

  const move = async (collectionId: number) => {
    if (collectionId === card.collection_id) {
      handleOpenChange(false)
      return
    }
    try {
      await moveCard.mutateAsync({ id: card.id, collection_id: collectionId })
      setError(null)
      onOpenChange(false)
      onMoved(collectionId)
    } catch (err) {
      setError((err as Error).message)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>移动到合集</DialogTitle>
          <DialogDescription>选择「{card.title}」要移动到的合集。</DialogDescription>
        </DialogHeader>
        <div className="grid gap-1">
          {collections.map((collection) => {
            const current = collection.id === card.collection_id
            return (
              <button
                key={collection.id}
                type="button"
                disabled={moveCard.isPending}
                className={cn(
                  'flex w-full items-center gap-2 rounded-md border px-2.5 py-2 text-left text-sm outline-none select-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50 disabled:opacity-60',
                  current && 'bg-muted',
                )}
                onClick={() => void move(collection.id)}
              >
                <span className="min-w-0 flex-1 truncate">{collection.name}</span>
                {current ? <Check className="size-4 shrink-0 text-primary" /> : null}
              </button>
            )
          })}
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={() => handleOpenChange(false)}>
            取消
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
