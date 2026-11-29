import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { CardArchivedFilter } from '@/lib/types'

const CARDS_KEY = ['cards']
const COLLECTIONS_KEY = ['collections']

type CardListParams = {
  q?: string
  collectionId?: number
  // 缺省只查未归档卡片；'all' 表示不过滤归档状态
  archived?: CardArchivedFilter
  enabled?: boolean
}

export function useCardList({ q, collectionId, archived, enabled = true }: CardListParams = {}) {
  const keyword = q?.trim() ?? ''
  return useQuery({
    queryKey: [...CARDS_KEY, keyword, collectionId ?? null, archived ?? null],
    queryFn: () => api.listCards(keyword, collectionId, archived),
    enabled,
  })
}

export function useCollectionList() {
  return useQuery({
    queryKey: COLLECTIONS_KEY,
    queryFn: () => api.listCollections(),
  })
}

export function useCreateCard() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: api.createCard,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CARDS_KEY }),
  })
}

export function useUpdateCardContent() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: api.updateCardContent,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CARDS_KEY }),
  })
}

export function useUpdateCardMeta() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: api.updateCardMeta,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CARDS_KEY }),
  })
}

export function useUpdateCardArchived() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: api.updateCardArchived,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CARDS_KEY }),
  })
}

export function useUpdateCardCollection() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: api.updateCardCollection,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CARDS_KEY }),
  })
}

export function useRemoveCard() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: api.removeCard,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CARDS_KEY }),
  })
}

export function useCreateCollection() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: api.createCollection,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: COLLECTIONS_KEY }),
  })
}

export function useRenameCollection() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: api.renameCollection,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: COLLECTIONS_KEY }),
  })
}

export function useRemoveCollection() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: api.removeCollection,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: COLLECTIONS_KEY })
      void queryClient.invalidateQueries({ queryKey: CARDS_KEY })
    },
  })
}
