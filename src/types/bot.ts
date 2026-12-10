export type ProviderId = 'local' | 'stex' | 'voltx' | 'zenex' | 'mino';

export interface FlagEntry {
  char: string;
  iso: string;
  name: string;
  id?: string;
}

export interface AppEntry {
  char: string;
  name: string;
  id?: string;
}

export interface PanelConfig {
  id: string;
  name: string;
  type: 'API Panel' | 'Auto Captcha Panel';
  login_url?: string;
  username?: string;
  password?: string;
  msg_link: string;
  num_col_name: string;
  msg_col_name: string;
  num_col_idx: number;
  msg_col_idx: number;
  active: boolean;
  last_status?: string;
}

export interface ProviderCountryConfig {
  country: string;
  iso?: string;
  flag?: string;
  rate: number;
  ranges: string[];
}

export interface BotConfig {
  admins: string[];
  panels: PanelConfig[];
  fw_groups: string[];
  otp_link: string;
  otp_channel_link: string;
  support_link: string;
  withdraw_on: boolean;
  min_withdraw: number;
  otp_reward: number;
  refer_reward: number;
  cooldown: number;
  num_req: number;
  num_share: number;
  w_methods: string[];
  w_group: string;
  fj_on: boolean;
  fj_channels: string[];
  stex_auto: boolean;
  voltx_auto: boolean;
  zenex_auto: boolean;
  mino_auto: boolean;
  stex_keys: string[];
  voltx_keys: string[];
  zenex_keys: string[];
  mino_keys: string[];
  search_countries: string[];
  voltx_search_countries: string[];
  zenex_search_countries: string[];
  mino_search_countries: string[];
  stex_services: Record<string, ProviderCountryConfig[]>;
  voltx_services: Record<string, ProviderCountryConfig[]>;
  zenex_services: Record<string, ProviderCountryConfig[]>;
  mino_services: Record<string, ProviderCountryConfig[]>;
  ws_checker_on: boolean;
  tg_checker_on: boolean;
  ws_checker_services: string[];
  ws_checker_files: string[];
  tg_checker_services: string[];
  tg_checker_files: string[];
  master_api_url: string;
  master_api_key: string;
}

export interface ServiceCountryOption {
  country: string;
  iso: string;
  flag: string;
  rate: number;
  provider: ProviderId;
  availableCount: number;
  ranges?: string[];
  batchId?: string;
}

export interface LeaderboardEntry {
  rank: number;
  user_id: string;
  display_name: string;
  today_otps: number;
  total_otps: number;
}

export interface PublicConfig {
  withdraw_on: boolean;
  min_withdraw: number;
  otp_reward: number;
  refer_reward: number;
  cooldown: number;
  num_req: number;
  num_share: number;
  w_methods: string[];
  otp_link: string;
  otp_channel_link: string;
  support_link: string;
  ws_checker_on: boolean;
  tg_checker_on: boolean;
  ws_checker_services: string[];
  tg_checker_services: string[];
  fj_on: boolean;
  fj_channels: string[];
  services_catalog: Record<string, ServiceCountryOption[]>;
  search_prefixes: string[];
  leaderboard?: LeaderboardEntry[];
  updated_at?: unknown;
}

export interface BotUser {
  user_id: string;
  auth_uid?: string;
  telegram_id?: string;
  display_name?: string;
  email?: string;
  balance: number;
  total_refers: number;
  total_otps: number;
  total_ws_added: number;
  today_otps?: number;
  last_otp_date?: string;
  banned: boolean;
  verified: boolean;
  referred_by?: string;
  ref_paid?: boolean;
  last_withdrawal_id?: string;
  created_at?: unknown;
  updated_at?: unknown;
}

export interface WithdrawalRequest {
  id?: string;
  user_id: string;
  telegram_id?: string;
  full_name: string;
  amount: number;
  method: string;
  number: string;
  status: 'pending' | 'approved' | 'rejected';
  timestamp: unknown;
  processed_at?: unknown;
}

export interface NumberBatch {
  batch_id: string;
  filename: string;
  service: string;
  country: string;
  rate: number;
  total_count: number;
  available_count: number;
  numbers: string[];
  updated_at?: unknown;
}

export interface StockItem {
  id?: string;
  batch_id: string;
  service: string;
  country: string;
  rate: number;
  num: string;
  shares: number;
  max_shares: number;
  used_by: string[];
  active: boolean;
}

export type CheckerStatus = 'Good' | 'Bad' | 'Unknown';

export interface AssignedNumberEntry {
  raw: string;
  stripped: string;
  wsStatus: CheckerStatus;
  tgStatus: CheckerStatus;
}

export interface AssignedSession {
  id?: string;
  user_id: string;
  service: string;
  country: string;
  iso?: string;
  rate: number;
  provider?: ProviderId;
  range_query?: string;
  numbers: AssignedNumberEntry[];
  cc_removed: boolean;
  expired: boolean;
  created_at: unknown;
}

export interface TrafficEvent {
  id?: string;
  service: string;
  iso: string;
  flag?: string;
  masked_number: string;
  real_range?: string;
  source?: string;
  lang?: string;
  created_at: unknown;
}

export interface LinkedWhatsApp {
  phone: string;
  user_id: string;
  status: 'connected' | 'disconnected';
  gateway?: string;
  linked_at: unknown;
}

export interface TrafficRangeBucket {
  range: string;
  count: number;
  lastSample: string;
  lastSeenMs: number;
}

export interface TrafficCountryBucket {
  iso: string;
  flag: string;
  country: string;
  totalHits: number;
  ranges: TrafficRangeBucket[];
}

export interface TrafficServiceBucket {
  service: string;
  totalHits: number;
  countries: TrafficCountryBucket[];
}

export interface LiveOtpItem {
  id: string;
  number: string;
  cleanNumber: string;
  otp: string | null;
  text: string;
  service: string;
  timestamp: number;
}

export interface LiveTrafficHit {
  id: string;
  service: string;
  range: string;
  maskedNumber: string;
  otp: string | null;
  messagePreview: string;
  timestamp: number;
}

export interface HotRangeBucket {
  range: string;
  service: string;
  hits: number;
  lastTimestamp: number;
}
