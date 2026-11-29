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
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useCreateCollection, useRenameCollection } from '@/hooks/useCards'
import type { Collection } from '@/lib/types'

type CollectionNameDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  // 传入合集即进入重命名模式，否则为新建
  collection?: Collection | null
  onCreated?: (id: number) => void
}

export function CollectionNameDialog({
  open,
  onOpenChange,
  collection = null,
  onCreated,
}: CollectionNameDialogProps) {
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const createCollection = useCreateCollection()
  const renameCollection = useRenameCollection()
  const pending = createCollection.isPending || renameCollection.isPending

  useEffect(() => {
    if (!open) return
    setName(collection?.name ?? '')
    setError(null)
  }, [open, collection?.id, collection?.name])

  const reset = () => {
    setName('')
    setError(null)
  }

  const handleOpenChange = (next: boolean) => {
    if (!next) reset()
    onOpenChange(next)
  }

  const submit = async () => {
    const trimmed = name.trim()
    if (!trimmed) {
      setError('请填写合集名称')
      return
    }
    try {
      if (collection) {
        await renameCollection.mutateAsync({ id: collection.id, name: trimmed })
      } else {
        const id = await createCollection.mutateAsync({ name: trimmed })
        onCreated?.(id)
      }
      reset()
      onOpenChange(false)
    } catch (err) {
      setError((err as Error).message)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{collection ? '重命名合集' : '新增合集'}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="grid gap-1.5">
            <Label htmlFor="collection-name">名称</Label>
            <Input
              id="collection-name"
              value={name}
              autoFocus
              onChange={(event) => {
                setName(event.target.value)
                setError(null)
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  void submit()
                }
              }}
            />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
        </div>
        <DialogFooter>
          <Button disabled={pending} onClick={() => void submit()}>
            <Save />
            保存
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
