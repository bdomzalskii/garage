// --- Auth ---

export interface LoginResponse {
  token: string;
  refresh_token: string;
}

// --- User ---

export interface User {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string | null;
  address?: string | null;
  city?: string | null;
  postalCode?: string | null;
  isActive: boolean;
  isSubscribed: boolean;
  subscriptionExpiresAt?: string | null;
  hourlyRate: number;
  createdAt: string;
}

// --- Bridge ---

export type BridgeType = "2_columns" | "4_columns";

export interface Bridge {
  id: number;
  name: string;
  type: BridgeType;
  description?: string | null;
  photo?: string | null;
}

export interface BridgeAdmin extends Bridge {
  isMaintenance: boolean;
}

// --- Availability ---

export interface TimeSlot {
  start: string; // "HH:mm"
  end: string;
}

export interface FreeSlot extends TimeSlot {
  maxDurationMinutes: number;
}

export interface BridgeAvailability {
  id: number;
  name: string;
  type: BridgeType;
  isMaintenance: boolean;
  description?: string | null;
  photo?: string | null;
  reservedSlots: TimeSlot[];
  freeSlots: FreeSlot[];
  maxContiguousDurationMinutes: number;
}

export interface DayAvailability {
  date: string;
  isOpen: boolean;
  openingHours?: { open: string; close: string };
  windows?: { open: string; close: string }[]; // fenêtres d'ouverture (séparées par les pauses)
  bridges: BridgeAvailability[];
}

export interface SuggestResponse {
  bridge: { id: number; name: string; type: BridgeType };
  slot: TimeSlot;
  is4ColumnsFallback: boolean;
}

export type AvailabilityLevel = "high" | "medium" | "low" | "full";

export interface CalendarDay {
  date: string;
  isOpen: boolean;
  hasAvailability: boolean;
  availabilityLevel?: AvailabilityLevel;
}

// --- Intervention ---

export type EquipmentType = "tool" | "machine";

export interface Equipment {
  id: number;
  name: string;
  description?: string;
  type: EquipmentType;
  photo?: string | null;
}

export interface Intervention {
  id: number;
  name: string;
  description?: string | null;
  estimatedDuration?: number | null;
  difficulty?: "easy" | "medium" | "hard";
}

// --- Vehicle ---

export interface Vehicle {
  id: number;
  brand: string;
  model: string;
  year: number | null;
  licensePlate: string | null;
  isDefault: boolean;
  createdAt: string;
}

export interface VehicleRef {
  id: number;
  brand: string;
  model: string;
  licensePlate: string | null;
}

// --- Reservation ---

export type ReservationStatus =
  | "pending_payment"
  | "confirmed"
  | "completed"
  | "cancelled";

export interface Reservation {
  id: number;
  bridge: { id: number; name: string; type: BridgeType };
  startDatetime: string; // ISO datetime
  endDatetime: string;
  durationMinutes: number;
  status: ReservationStatus;
  hourlyRate: number;
  totalPrice: number; // toujours en euros (arrondi à 2 décimales)
  createdAt: string;
  interventions?: { id: number; name: string }[];
  vehicle?: VehicleRef | null;
  adminNotes?: string | null;
  user?: {
    id: number;
    email: string;
    firstName: string;
    lastName: string;
  };
}

export interface CreateReservationResponse {
  id: number;
  status: ReservationStatus;
  bridge: { id: number; name: string };
  startDatetime: string;
  endDatetime: string;
  durationMinutes: number;
  hourlyRate: number;
  totalPrice: number;
  giftCardAmount?: number;
  stripeAmount?: number;
  stripeClientSecret: string | null;
  customerSessionClientSecret?: string | null;
}

export interface ModifyReservationResponse {
  id: number;
  status: ReservationStatus;
  bridge: { id: number; name: string; type: BridgeType };
  startDatetime: string;
  endDatetime: string;
  durationMinutes: number;
  hourlyRate: number;
  totalPrice: number; // euros
  priceDifference: number; // euros (>= 0, supplément à payer)
  oldTotalPrice?: number; // euros (présent si supplément)
  stripeClientSecret: string | null;
}

// --- Subscription ---

export interface Subscription {
  subscribed: boolean;
  startedAt?: string;
  expiresAt?: string;
}

// --- Schedule ---

export interface DaySchedule {
  dayOfWeek: number; // 0=Monday … 6=Sunday
  isOpen: boolean;
  openTime?: string | null;
  closeTime?: string | null;
  breakStartTime?: string | null; // "HH:mm" — null when no lunch break
  breakEndTime?: string | null;
}

export interface Closure {
  id: number;
  isFullDay: boolean; // true = full day(s), false = partial (times matter)
  startDatetime: string;
  endDatetime: string;
  reason?: string | null;
}

export interface SpecialOpening {
  id: number;
  startDatetime: string;
  endDatetime: string;
  breakStartTime?: string | null; // "HH:mm" — null when no lunch break
  breakEndTime?: string | null;
  reason?: string | null;
}

// --- Maintenance ---

export interface MaintenancePreviewItem {
  reservation: {
    id: number;
    user: { id: number; firstName: string; lastName: string; email: string };
    startDatetime: string;
    endDatetime: string;
    durationMinutes: number;
  };
  suggestedBridge: { id: number; name: string } | null;
}

export interface MaintenanceApplyResult {
  bridge: BridgeAdmin;
  reassigned: { id: number; user: string; newBridge: string; startDatetime: string }[];
  stuck: { id: number; user: string; startDatetime: string }[];
}

// --- Payment History ---

export interface PaymentRecord {
  type: "reservation" | "subscription" | "gift_card";
  id: number;
  amount: number;
  status: string;
  date: string;
  label: string;
}

// --- Gift Card ---

export type GiftCardStatus = "pending_payment" | "active" | "used" | "expired" | "disabled";

export interface GiftCard {
  id: number;
  code: string | null;
  initialAmount: number;
  remainingAmount: number;
  status: GiftCardStatus;
  isGift: boolean;
  recipientName?: string | null;
  recipientEmail?: string | null;
  expiresAt?: string | null;
  purchasedAt: string;
}

export interface GiftCardAdmin extends GiftCard {
  buyerEmail: string;
  buyerName: string;
  buyerUser?: { id: number; email: string; firstName: string; lastName: string } | null;
  giftMessage?: string | null;
  scheduledSendAt?: string | null;
  giftEmailSentAt?: string | null;
  stripePaymentIntentId?: string | null;
  usages?: GiftCardUsage[];
}

export interface GiftCardUsage {
  id: number;
  amount: number;
  type: "usage" | "refund";
  reservation?: { id: number } | null;
  subscription?: { id: number } | null;
  createdAt: string;
}

export interface PurchaseGiftCardResponse {
  stripeClientSecret: string;
  totalAmount: number;
  giftCardIds: number[];
}

export interface GiftCardValidation {
  valid: boolean;
  remainingAmount?: number;
  code?: string;
}

// --- Gallery ---

export interface GalleryCategory {
  id: number;
  name: string;
  slug: string;
  position: number;
}

export interface GalleryPhoto {
  id: number;
  filename: string;
  alt: string | null;
  position: number;
  categories: Pick<GalleryCategory, "id" | "name" | "slug">[];
}

// --- FAQ ---

export interface Faq {
  id: number;
  question: string;
  answer: string;
  position: number;
}

// --- Payment Methods ---

export interface SavedPaymentMethod {
  id: string;
  brand: string;
  last4: string;
  expMonth: number;
  expYear: number;
  name: string | null;
}

// --- Pricing ---

export interface Pricing {
  hourlyRateNormal: number;
  hourlyRateSubscriber: number;
  subscriptionPrice: number; // en euros
  subscriptionPriceCents: number;
  subscriptionDurationDays: number;
}

// --- Pagination ---

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

// --- Admin Dashboard ---

export interface DashboardData {
  monthlyRevenue: number;
  occupancyRate: number;
  newUsersThisMonth: number;
  revenueByBridge: { bridgeId: number; bridgeName: string; revenue: number; count: number }[];
  reservationsByDay: { day: string; dayOfWeek: number; count: number }[];
  topClients: { userId: number; name: string; email: string; reservations: number; revenue: number }[];
  upcomingReservations: Reservation[];
}
