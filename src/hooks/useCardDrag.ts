import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import type { Card } from '@/lib/types'

export type CardDragStartPoint = {
  pointerType: string
  button: number
  clientX: number
  clientY: number
}

export type CardDragState = {
  card: Card
  collectionId: number | null
}

type UseCardDragOptions = {
  ghostRef: RefObject<HTMLDivElement | null>
  onDrop: (cardId: number, collectionId: number) => void
}

// 鼠标移动超过这个距离才算拖拽，避免普通点击被误判
const DRAG_THRESHOLD = 6

function collectionIdAt(x: number, y: number): number | null {
  const target = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-collection-id]')
  if (!target) return null
  const id = Number(target.dataset.collectionId)
  return Number.isInteger(id) && id > 0 ? id : null
}

export function useCardDrag({ ghostRef, onDrop }: UseCardDragOptions) {
  const [drag, setDrag] = useState<CardDragState | null>(null)
  const dragRef = useRef<CardDragState | null>(null)
  const stopRef = useRef<(() => void) | null>(null)
  const onDropRef = useRef(onDrop)
  onDropRef.current = onDrop

  const stopDrag = useCallback(() => {
    stopRef.current?.()
    stopRef.current = null
    dragRef.current = null
    setDrag(null)
    document.body.style.cursor = ''
    document.body.style.userSelect = ''
  }, [])

  useEffect(() => {
    return () => {
      stopRef.current?.()
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }
  }, [])

  const startDrag = useCallback(
    (card: Card, point: CardDragStartPoint) => {
      if (point.pointerType !== 'mouse' || point.button !== 0) return
      stopDrag()

      // 拖拽浮层位置直接改 DOM，只有悬停合集变化时才触发 React 重渲染
      const moveGhost = (x: number, y: number) => {
        const ghost = ghostRef.current
        if (!ghost) return
        ghost.style.transform = `translate(${x + 12}px, ${y + 12}px)`
      }

      const update = (x: number, y: number) => {
        const targetId = collectionIdAt(x, y)
        const collectionId = targetId !== null && targetId !== card.collection_id ? targetId : null
        const current = dragRef.current
        moveGhost(x, y)
        if (current && current.collectionId === collectionId) return
        const next: CardDragState = { card, collectionId }
        dragRef.current = next
        setDrag(next)
      }

      const onMove = (event: PointerEvent) => {
        if (!dragRef.current) {
          const distance = Math.hypot(
            event.clientX - point.clientX,
            event.clientY - point.clientY,
          )
          if (distance < DRAG_THRESHOLD) return
          document.body.style.cursor = 'grabbing'
          document.body.style.userSelect = 'none'
        }
        update(event.clientX, event.clientY)
      }

      const finish = (x: number, y: number, dropped: boolean) => {
        const targetId = dropped ? collectionIdAt(x, y) : null
        stopDrag()
        if (targetId === null || targetId === card.collection_id) return
        onDropRef.current(card.id, targetId)
      }

      const onUp = (event: PointerEvent) => finish(event.clientX, event.clientY, true)
      const onCancel = () => finish(0, 0, false)
      const onKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'Escape') onCancel()
      }

      const stop = () => {
        window.removeEventListener('pointermove', onMove)
        window.removeEventListener('pointerup', onUp)
        window.removeEventListener('pointercancel', onCancel)
        window.removeEventListener('blur', onCancel)
        window.removeEventListener('keydown', onKeyDown)
      }

      stopRef.current = stop
      window.addEventListener('pointermove', onMove)
      window.addEventListener('pointerup', onUp)
      window.addEventListener('pointercancel', onCancel)
      window.addEventListener('blur', onCancel)
      window.addEventListener('keydown', onKeyDown)
    },
    [ghostRef, stopDrag],
  )

  return { drag, startDrag }
}
