export type Collection = {
  id: number
  name: string
  is_default: boolean
  create_time: string
}

export type Card = {
  id: number
  collection_id: number
  title: string
  content: string
  archived: boolean
  create_time: string
  update_time: string
}

export type CreateCollectionPayload = {
  name: string
}

export type RenameCollectionPayload = {
  id: number
  name: string
}

export type CreateCardPayload = {
  title: string
  collection_id: number
}

export type UpdateCardContentPayload = {
  id: number
  content: string
}

export type UpdateCardMetaPayload = {
  id: number
  title: string
}

export type UpdateCardArchivedPayload = {
  id: number
  archived: boolean
}

export type UpdateCardCollectionPayload = {
  id: number
  collection_id: number
}

// 'all' 表示不按归档状态过滤
export type CardArchivedFilter = boolean | 'all'
