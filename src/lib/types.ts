export type PickOutcome = "pending" | "won" | "lost" | "void";
export type OddsFormat = "decimal" | "fractional" | "american";
export type MembershipTier = "none" | "daily" | "weekly" | "monthly";

export interface BookmakerQuote {
  bookie: string;
  odds: number;
}

export interface KeyMetric {
  label: string;
  home: string;
  away: string;
}

export interface MatchAnalysis {
  summary: string;
  tacticalNote: string;
  homeForm: ("W" | "D" | "L")[];
  awayForm: ("W" | "D" | "L")[];
  h2h: string;
  keyMetrics: KeyMetric[];
  riskFactor: string;
}

export interface MatchPick {
  id: string;
  editionDate: string;
  order: 1 | 2 | 3;
  league: string;
  time: string;
  home: string;
  away: string;
  symbol: string;
  awaySymbol: string;
  market: string;
  odds: number;
  tag: string;
  outcome: PickOutcome;
  finalScore?: string;
  confidence: number;
  bookmakerOdds: BookmakerQuote[];
  analysis: MatchAnalysis;
}

export interface DailyEdition {
  date: string; // YYYY-MM-DD
  dayLabel: string;
  dateShort: string;
  editionLabel: string;
  combinedTarget: string;
  analystNote: string;
  picks: MatchPick[];
}

export interface TrackedBet {
  id: string;
  pickId: string;
  matchLabel: string;
  league: string;
  market: string;
  odds: number;
  stake: number;
  outcome: PickOutcome;
  createdAt: string;
}

export interface InvoiceRecord {
  id: string;
  planId: Exclude<MembershipTier, "none">;
  planName: string;
  amount: number;
  promoCode?: string;
  paymentMethod: string;
  status: "paid";
  date: string;
}

export interface MemberUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: "member" | "analyst";
  tier: MembershipTier;
  tierExpiresAt?: string;
  payAfterAccess: boolean;
  oddsFormat: OddsFormat;
  dailyAlertEnabled: boolean;
  unitSize: number;
  dailyStakeLimit: number;
  savedPickIds: string[];
  trackedBets: TrackedBet[];
  invoices: InvoiceRecord[];
  createdAt: string;
}

export type PublicUser = Omit<MemberUser, "passwordHash">;

export interface LeagueBreakdown {
  league: string;
  total: number;
  wins: number;
  losses: number;
  voids: number;
  winRate: number;
  netUnits: number;
}

export interface MarketBreakdown {
  tag: string;
  total: number;
  wins: number;
  winRate: number;
  netUnits: number;
}

export interface EquityPoint {
  date: string;
  label: string;
  dayUnits: number;
  cumulativeUnits: number;
}

export interface PerformanceSummary {
  totalSettled: number;
  wins: number;
  losses: number;
  voids: number;
  winRate: number;
  roiPercent: number;
  netUnits: number;
  avgSingleOdds: number;
  avgCombinedOdds: number;
  currentStreak: string;
  byLeague: LeagueBreakdown[];
  byMarket: MarketBreakdown[];
  equityCurve: EquityPoint[];
}

export interface PayAfterMatch {
  id: string;
  matchDate: string; // YYYY-MM-DD
  league: string;
  time: string;
  home: string;
  away: string;
  market: string;
  odds: number;
  fee: number;
  confidence: number;
  analystNote: string;
  outcome: PickOutcome;
  finalScore?: string;
  createdAt: string;
}

export interface PayAfterPayment {
  id: string;
  matchId: string;
  userId: string;
  amount: number;
  status: "paid";
  paidAt: string;
}

export interface PayAfterUserSummary {
  id: string;
  name: string;
  email: string;
  role: "member" | "analyst";
  tier: MembershipTier;
  payAfterAccess: boolean;
  createdAt: string;
}

export interface AdminChatMessage {
  id: string;
  userId?: string;
  senderName: string;
  senderEmail: string;
  subject: string;
  message: string;
  status: "unread" | "read" | "replied";
  adminReply?: string;
  repliedAt?: string;
  createdAt: string;
}

export interface SiteSettings {
  dailyPrice: number;
  weeklyPrice: number;
  monthlyPrice: number;
  mpesaNumber: string;
  binanceId: string;
  telegramHandle: string;
  paymentCaution: string;
}

export interface AdminUserDetail {
  id: string;
  name: string;
  email: string;
  role: "member" | "analyst";
  tier: MembershipTier;
  tierExpiresAt?: string;
  payAfterAccess: boolean;
  invoices: InvoiceRecord[];
  trackedBetsCount: number;
  createdAt: string;
}

export interface AppDatabase {
  todayDate: string;
  editions: DailyEdition[];
  users: MemberUser[];
  payAfterMatches?: PayAfterMatch[];
  payAfterPayments?: PayAfterPayment[];
  adminMessages?: AdminChatMessage[];
  siteSettings?: SiteSettings;
}
