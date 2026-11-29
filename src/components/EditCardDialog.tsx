import { useEffect, useState } from 'react'
import { Save } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { TitleAutocompleteInput } from '@/components/TitleAutocompleteInput'
import { useUpdateCardMeta } from '@/hooks/useCards'
import type { Card } from '@/lib/types'

type EditCardDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  card: Card
}

export function EditCardDialog({ open, onOpenChange, card }: EditCardDialogProps) {
  const [title, setTitle] = useState(card.title)
  const [error, setError] = useState<string | null>(null)
  const updateMeta = useUpdateCardMeta()

  useEffect(() => {
    if (!open) return
    setTitle(card.title)
    setError(null)
  }, [open, card.title])

  const submit = async () => {
    const trimmed = title.trim()
    if (!trimmed) {
      setError('请填写标题')
      return
    }
    try {
      await updateMeta.mutateAsync({ id: card.id, title: trimmed })
      onOpenChange(false)
    } catch (err) {
      setError((err as Error).message)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>编辑卡片</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="grid gap-1.5">
            <Label htmlFor="edit-card-title">标题</Label>
            <TitleAutocompleteInput
              id="edit-card-title"
              value={title}
              autoFocus
              excludeId={card.id}
              onChange={(next) => {
                setTitle(next)
                setError(null)
              }}
            />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
        </div>
        <DialogFooter>
          <Button disabled={updateMeta.isPending} onClick={() => void submit()}>
            <Save />
            保存
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
