export type TrackingKind = 'project' | 'repair'
export type Priority = 'low' | 'normal' | 'high' | 'urgent'
export type TrackingLanguage = 'en' | 'si'

type Label = { en: string; si: string }
type Stage = Label & { id: string; tone: 'blue' | 'purple' | 'lavender' | 'green' | 'orange' | 'yellow' | 'cyan' }

export const stages: Record<TrackingKind, readonly Stage[]> = {
  project: [
    { id: 'request', en: 'New Projects', si: 'නව ඉල්ලීම්', tone: 'blue' },
    { id: 'planning', en: 'Planning', si: 'සැලසුම් කිරීම', tone: 'lavender' },
    { id: 'design', en: 'UI/UX Design', si: 'UI/UX නිර්මාණය', tone: 'purple' },
    { id: 'development', en: 'Development', si: 'සංවර්ධනය', tone: 'blue' },
    { id: 'testing', en: 'Testing', si: 'පරීක්ෂාව', tone: 'purple' },
    { id: 'deployment', en: 'Deployment', si: 'Deployment', tone: 'cyan' },
    { id: 'completed', en: 'Completed', si: 'අවසන්', tone: 'lavender' },
  ],
  repair: [
    { id: 'received', en: 'Received', si: 'ලැබුණු', tone: 'cyan' },
    { id: 'diagnosing', en: 'Diagnosing', si: 'දෝෂ පරීක්ෂාව', tone: 'cyan' },
    { id: 'parts', en: 'Waiting for Parts', si: 'කොටස් අපේක්ෂාවෙන්', tone: 'orange' },
    { id: 'repairing', en: 'Repairing', si: 'අලුත්වැඩියා කරමින්', tone: 'green' },
    { id: 'quality', en: 'Quality Testing', si: 'තත්ත්ව පරීක්ෂාව', tone: 'cyan' },
    { id: 'ready', en: 'Ready to Collect', si: 'ලබා ගැනීමට සූදානම්', tone: 'green' },
    { id: 'completed', en: 'Completed', si: 'අවසන්', tone: 'green' },
  ],
}

export const categories: Record<TrackingKind, Record<string, Label>> = {
  project: {
    website: { en: 'Website Development', si: 'වෙබ් අඩවි සංවර්ධනය' },
    mobile: { en: 'Mobile App Development', si: 'ජංගම යෙදුම් සංවර්ධනය' },
    pos: { en: 'POS Systems', si: 'POS පද්ධති' },
    custom: { en: 'Custom Software', si: 'අභිරුචි මෘදුකාංග' },
    management: { en: 'Business Management Systems', si: 'ව්‍යාපාර කළමනාකරණ පද්ධති' },
    ai: { en: 'AI Solutions', si: 'AI විසඳුම්' },
    digital: { en: 'Digital Solutions', si: 'ඩිජිටල් විසඳුම්' },
  },
  repair: {
    laptop: { en: 'Laptop', si: 'ලැප්ටොප්' },
    desktop: { en: 'Desktop Computer', si: 'ඩෙස්ක්ටොප් පරිගණක' },
    phone: { en: 'Mobile Phone', si: 'ජංගම දුරකථන' },
    printer: { en: 'Printer', si: 'මුද්‍රණ යන්ත්‍ර' },
    gaming: { en: 'Gaming PC', si: 'Gaming PC' },
    networking: { en: 'CCTV & Networking Devices', si: 'CCTV සහ ජාල උපාංග' },
    other: { en: 'Other Electronic Devices', si: 'වෙනත් ඉලෙක්ට්‍රොනික උපාංග' },
  },
}

export const priorities: Record<Priority, Label> = {
  low: { en: 'Low', si: 'අඩු' },
  normal: { en: 'Normal', si: 'සාමාන්‍ය' },
  high: { en: 'High', si: 'ඉහළ' },
  urgent: { en: 'Urgent', si: 'හදිසි' },
}

export const kinds: Record<TrackingKind, Label> = {
  project: { en: 'Software Project Tracking', si: 'මෘදුකාංග ව්‍යාපෘති' },
  repair: { en: 'Repair Tracking', si: 'අලුත්වැඩියා තත්ත්වය' },
}

export interface TrackingTicket {
  ref: string
  kind: TrackingKind
  category: string
  stage: string
  completedStages: string[]
  progress: number
  priority: Priority
  assigned: boolean
  startedOn: string
  dueOn: string | null
  updatedAt: string
  completedAt: string | null
  latestUpdate: CustomerUpdate | null
  displayStage?: string
  demo: boolean
}

export interface CustomerUpdate {
  text: string
  at: string
}

export interface PrivateTrackingTicket extends TrackingTicket {
  title: string
  model: string
  issue: string
  updates: CustomerUpdate[]
}

export interface AdminTrackingTicket extends PrivateTrackingTicket {
  id: string
  version: number
  assignee: string
  customerName: string
  customerPhone: string
  internalNotes: string
  published: boolean
  archived: boolean
}

export type TicketDraft = Omit<AdminTrackingTicket, 'updatedAt' | 'completedAt' | 'completedStages' | 'demo' | 'assigned' | 'updates' | 'latestUpdate'> & {
  customerUpdate?: string
  rotateKey?: boolean
}

export const findStage = (kind: TrackingKind, id: string) =>
  stages[kind].find(stage => stage.id === id) ?? stages[kind][0]

export const updateStage = <T extends Pick<TrackingTicket, 'kind' | 'stage' | 'progress'>>(ticket: T, stage: string): T => {
  const index = stages[ticket.kind].findIndex(item => item.id === stage)
  const progress = index < 0 ? ticket.progress : Math.round(100 * index / (stages[ticket.kind].length - 1))
  return { ...ticket, stage, progress }
}

export const normaliseTrackingRef = (value: string) => {
  const cleaned = value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '')
  const match = cleaned.match(/^(BT|SW|WR)([A-Z\d]{1,64})$/)
  return match ? match[1] + '-' + match[2] : cleaned
}
