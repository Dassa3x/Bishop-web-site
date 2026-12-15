export type Lang = 'en' | 'si'

export type JobKind = 'repair' | 'project'

/** Status vocabulary, shared by repairs and software projects. */
export type JobStatus = 'queued' | 'in_progress' | 'waiting' | 'done'

export interface Milestone {
  title: string
  title_si: string
  done: boolean
  /** ISO timestamp of when the step was ticked. */
  at: string | null
}

export interface JobNote {
  body: string
  body_si: string
  at: string
}

export interface Job {
  id: string
  kind: JobKind
  ref: string
  title: string
  title_si: string
  customer_name: string
  device: string
  status: JobStatus
  milestones: Milestone[]
  notes: JobNote[]
  received_at: string
  due_at: string | null
  completed_at: string | null
  hidden: boolean
  updated_at: string
}

export type PriceBand = 'under' | 'mid' | 'high' | 'top'

export type StockFilter = 'any' | 'in' | 'low' | 'out'

export interface Product {
  id: string
  name: string
  name_si: string
  sku: string
  category: string
  brand: string
  price: number
  priceLKR?: number | null
  priceStatus?: 'draft' | 'on_request' | 'approved'
  stock: number
  department?: string
  detail?: string
  image_url: string | null
  imageAlt?: string
  warranty: string
  featured: boolean
  published: boolean
  updated_at: string
}

export interface Game {
  id: string
  name: string
  description: string
  size: string
  priceLKR: number | null
  image_url: string | null
  imageAlt: string
  minimumRequirements: string
  recommendedRequirements: string
  installationInfo: string
  published: boolean
  updated_at: string
}

export interface Project {
  id: string
  title: string
  title_si: string
  client: string
  summary: string
  summary_si: string
  tags: string[]
  year: string
  url: string | null
  gradient: string
  published: boolean
  sort: number
}

export interface Pulse {
  repairsOpen: number
  buildsOpen: number
  doneThisWeek: number
  updatedAt: string
}

export interface StoreQuery {
  search: string
  /** Empty array = every category. */
  categories: string[]
  band: PriceBand | 'any'
  stock: StockFilter
  sort: 'new' | 'low' | 'high' | 'name'
}
