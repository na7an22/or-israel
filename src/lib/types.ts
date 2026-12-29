export type PlanSlug = "or" | "tora" | "keter";

export type SubscriptionStatus =
  | "pending"
  | "authorized"
  | "paused"
  | "cancelled"
  | "past_due";

export type PaymentStatus = "approved" | "pending" | "rejected" | "refunded";

export type RaffleStatus = "active" | "scheduled" | "closed" | "drawn";

export type TicketSource = "subscription" | "referral_bonus" | "extra_purchase";

export type MessageChannel = "whatsapp" | "email";

export type MessageStatus =
  | "sent"
  | "queued_shabbat"
  | "sandbox_logged"
  | "failed";

export type MessageTemplate =
  | "welcome"
  | "monthly_folios"
  | "payment_failed"
  | "raffle_reminder"
  | "winner_announcement"
  | "assistant_reply"
  | "committee_handoff";

export interface Plan {
  id: string;
  slug: PlanSlug;
  name: string;
  subtitle: string;
  mpPlanId: string | null;
  amountMxn: number;
  ticketsPerMonth: number;
  isPremium: boolean;
  prizeLevel: string;
  perks: string[];
  badge?: string;
}

export interface Member {
  id: string;
  fullName: string;
  email: string;
  phoneE164: string;
  kapsoBsuid: string | null;
  referralCode: string;
  referredBy: string | null;
  notifyWhatsapp: boolean;
  notifyEmail: boolean;
  createdAt: string;
}

export interface Subscription {
  id: string;
  memberId: string;
  planId: string;
  planSlug: PlanSlug;
  mpPreapprovalId: string;
  mpInitPoint: string;
  status: SubscriptionStatus;
  billingDay: number;
  nextPaymentDate: string;
  createdAt: string;
}

export interface Payment {
  id: string;
  subscriptionId: string;
  memberId: string;
  mpPaymentId: string;
  cycleYm: string;
  amountMxn: number;
  mpFeeMxn: number;
  status: PaymentStatus;
  failureReason?: string;
  retryCount: number;
  paidAt: string | null;
  createdAt: string;
}

export interface Raffle {
  id: string;
  cycleYm: string;
  monthLabel: string;
  title: string;
  description: string;
  standardPrize: string;
  premiumPrize: string;
  estimatedValueMxn: number;
  sponsorName: string;
  sponsorCategory: string;
  closesAt: string;
  status: RaffleStatus;
  drawHash: string | null;
  drawSeed: string | null;
  winnerTicketId: string | null;
  winnerFolioCode: string | null;
  winnerMemberName: string | null;
  winnerPlanName: string | null;
  winnerGotPremiumUpgrade: boolean;
  drawnAt: string | null;
  impactSummary: string;
}

export interface Ticket {
  id: string;
  raffleId: string;
  cycleYm: string;
  memberId: string;
  paymentId: string | null;
  folioCode: string;
  source: TicketSource;
  isPremiumEligible: boolean;
  createdAt: string;
}

export interface Referral {
  id: string;
  referrerMemberId: string;
  referredMemberId: string;
  referredName: string;
  cycleYm: string;
  status: "pending" | "qualified" | "rewarded";
  bonusTicketFolio: string | null;
  createdAt: string;
}

export interface SponsorPerk {
  id: string;
  businessName: string;
  category: string;
  perkTitle: string;
  perkDescription: string;
  discountCode: string;
  location: string;
  validUntil: string;
  isFeatured: boolean;
}

export interface WinnerStory {
  id: string;
  cycleYm: string;
  monthLabel: string;
  winnerName: string;
  planName: string;
  folioCode: string;
  prizeWon: string;
  upgradedPremium: boolean;
  testimonial: string;
  drawHashShort: string;
}

export interface MessageLog {
  id: string;
  memberId: string | null;
  memberName: string;
  channel: MessageChannel;
  template: MessageTemplate;
  recipient: string;
  subjectOrTitle: string;
  preview: string;
  status: MessageStatus;
  providerMessageId: string | null;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface WebhookEventRecord {
  id: string;
  provider: "mercadopago" | "kapso" | "resend";
  externalEventId: string;
  eventType: string;
  payloadHash: string;
  status: "processed" | "ignored" | "failed";
  processedAt: string;
}

export interface IntegrationStatus {
  supabase: boolean;
  mercadopago: boolean;
  kapso: boolean;
  grok: boolean;
  resend: boolean;
  shabbatGuardEnabled: boolean;
}
