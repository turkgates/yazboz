export type Color = 'black' | 'red' | 'yellow' | 'green'

export type GameStatus = 'active' | 'finished'

export type GameType = 'cezali_okey' | 'cezali_esli' | 'sayili_okey' | '101_okey' | 'bankolu_cezali_okey' | ScoreGameType

// Okey dışındaki oyunlar
export type ScoreGameType = 'pisti' | 'king' | 'batak' | 'serbest'

export type GameSubtype = 'solo' | 'esli'

export interface ColorMultipliers {
  black: number
  red: number
  yellow: number
  green: number
}

export interface WinnerBonus {
  black: number
  red: number
  yellow: number
  green: number
}

export interface CezaliGameSettings {
  colorMultipliers: ColorMultipliers
  winnerBonus: WinnerBonus
  defaultRounds: number
  winnersCount?: number
  note?: string
}

export interface SayiliOkeySettings {
  startScore: number
  showIndicator: boolean
  indicatorValue: number
  normalFinish: number
  okeyOrDouble: number
  okeyAndDouble: number
  winnersCount?: number
  note?: string
}

export interface OkeyYuzbirSettings {
  katlamali: boolean
  defaultRounds: number
  winnersCount?: number
}

// El sayısı dolunca, biri hedef puana ulaşınca ya da elle
export type GameEnding = 'rounds' | 'target' | 'manual'

export type BatakVariant = 'ihaleli' | 'koz_maca'

export interface ScoreGameSettings {
  ending: GameEnding
  target?: number
  // Okeyde az puan kazanır, bu oyunların çoğunda çok puan
  highWins: boolean
  winnersCount?: number
  note?: string
  batakVariant?: BatakVariant
  // Serbest skorda oyunun kullanıcının yazdığı adı
  gameName?: string
}

export type GameSettings = CezaliGameSettings | SayiliOkeySettings | OkeyYuzbirSettings | ScoreGameSettings

export const DEFAULT_SETTINGS: CezaliGameSettings = {
  colorMultipliers: {
    black: 5,
    red: 4,
    yellow: 3,
    green: 2,
  },
  winnerBonus: {
    black: 50,
    red: 40,
    yellow: 30,
    green: 20,
  },
  defaultRounds: 11,
}

export interface Game {
  id: string
  user_id: string
  recorded_by?: string | null
  game_type: GameType
  game_subtype?: GameSubtype
  status: GameStatus
  total_rounds: number
  players: string[]
  teams?: string[][] | null
  settings: GameSettings
  katlamali?: boolean
  banko_history?: Record<string, number[]>
  live_code?: string | null
  live_updated_at?: string | null
  created_at: string
  finished_at?: string | null
}

export interface Round {
  id: string
  game_id: string
  round_number: number
  color: Color
  okey_thrown: boolean
  double_finish: boolean
  fake_okey?: boolean
  scores: Record<string, number>
  indicator_players?: string[]
  is_indicator_only?: boolean
  banko_players?: string[]
  details?: import('@/lib/roundDetails').RoundDetails | null
  created_at: string
}

export type { PlayerRoundInput, PlayerStatus, OkeyBurnType } from '@/lib/calculations'

export interface RoundInput {
  color: Color
  okeyThrown: boolean
  doubleFinish: boolean
  fakeOkey?: boolean
  noWinner?: boolean
  playerResults: import('@/lib/calculations').PlayerRoundInput[]
}

export interface Profile {
  id: string
  username: string | null
  display_name: string | null
  avatar_url: string | null
  bio: string | null
  winners_count?: number
  created_at: string
}

export interface Group {
  id: string
  name: string
  owner_id: string
  invite_code: string
  created_at: string
  myRole?: 'admin' | 'member'
}

export interface GroupMember {
  id: string
  group_id: string
  user_id: string
  role: 'admin' | 'member'
  joined_at: string
  profiles?: Pick<Profile, 'username' | 'display_name' | 'avatar_url'>
}

export interface FriendRequest {
  id: string
  sender_id: string
  receiver_id: string
  status: 'pending' | 'accepted' | 'rejected'
  created_at: string
  sender_profile?: Pick<Profile, 'username' | 'display_name' | 'avatar_url'>
  receiver_profile?: Pick<Profile, 'username' | 'display_name' | 'avatar_url'>
}

export interface Friend {
  id: string
  user_id: string
  friend_id: string
  created_at: string
  friend_profile?: Pick<Profile, 'username' | 'display_name' | 'avatar_url'>
}

export interface MergeRequest {
  id: string
  requester_id: string
  target_id: string
  local_player_id: string | null
  local_player_name: string | null
  status: 'pending' | 'accepted' | 'rejected' | 'skipped'
  created_at: string
  requester_profile?: Pick<Profile, 'username' | 'display_name' | 'avatar_url'>
}

export type NotificationType =
  | 'friend_request'
  | 'friend_accepted'
  | 'merge_request'
  | 'merge_done'
  | 'merge_notify'
  | 'merge_approved'
  | 'merge_rejected'
  | 'friend_removed'
  | 'group_joined'
  | 'group_left'
  | 'group_removed'
  | 'group_deleted'
  | 'live_invite'
  | 'live_finished'

export interface AppNotification {
  id: string
  user_id: string
  type: NotificationType
  title: string
  body: string
  data: Record<string, unknown>
  is_read: boolean
  created_at: string
}

export interface SavedPlayer {
  id: string
  user_id: string
  name: string
  avatar_url: string | null
  linked_user_id?: string | null
  created_at: string
}

export const COLOR_LABELS: Record<Color, string> = {
  black: 'Siyah',
  red: 'Kırmızı',
  yellow: 'Sarı',
  green: 'Yeşil',
}

export const COLOR_HEX: Record<Color, string> = {
  black: '#0d0d14',
  red: '#e5484d',
  yellow: '#f2c230',
  green: '#2fa866',
}
