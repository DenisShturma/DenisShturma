export type Role = "ADMIN" | "AGENT";

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  phone?: string | null;
  avatarColor: string;
  active?: boolean;
  createdAt: string;
  _count?: { clients: number; properties: number; leases: number; deals: number };
}

export type ClientType = "BUYER" | "SELLER" | "RENTER" | "LANDLORD";
export type ClientStatus = "LEAD" | "ACTIVE" | "CLOSED" | "LOST";
export type LegalEntityType = "TOV" | "FOP_GROUP_2" | "FOP_GROUP_3" | "INDIVIDUAL";
export type Currency = "USD" | "EUR" | "UAH";

export interface Client {
  id: string;
  name: string;
  email?: string | null;
  phone?: string | null;
  type: ClientType;
  status: ClientStatus;
  budgetMin?: number | null;
  budgetMax?: number | null;
  notes?: string | null;
  source?: string | null;
  entityType: LegalEntityType;
  taxId?: string | null;
  vatPayer: boolean;
  vatNumber?: string | null;
  agentId: string;
  agent?: { id: string; name: string; avatarColor: string };
  createdAt: string;
  _count?: { deals: number; tasks: number; leases: number };
  deals?: Deal[];
  tasks?: Task[];
  activities?: Activity[];
  leases?: { id: string; rentAmount: number; property: { id: string; referenceCode?: string | null; title: string } }[];
}

export interface InternalCompany {
  id: string;
  name: string;
  legalName: string;
  entityType: LegalEntityType;
  taxId?: string | null;
  vatPayer: boolean;
  vatNumber?: string | null;
  legalAddress?: string | null;
  bankAccount?: string | null;
  bankName?: string | null;
  director?: string | null;
  active: boolean;
  activeFrom: string;
  activeTo?: string | null;
  createdAt: string;
  _count?: { properties: number; leases: number; documents: number };
}

export type PropertyType =
  | "OFFICE"
  | "SHOP"
  | "RESTAURANT"
  | "CAFE"
  | "WAREHOUSE"
  | "SALON"
  | "MEDICAL"
  | "GYM"
  | "KIOSK"
  | "OTHER";
export type ListingType = "SALE" | "RENT";
export type PropertyStatus = "AVAILABLE" | "PENDING" | "SOLD" | "RENTED" | "OFF_MARKET";

export interface Property {
  id: string;
  referenceCode?: string | null;
  title: string;
  description?: string | null;
  address: string;
  city: string;
  state?: string | null;
  zipCode?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  price: number;
  type: PropertyType;
  listingType: ListingType;
  status: PropertyStatus;
  areaSqm?: number | null;
  yearBuilt?: number | null;
  images: string[];
  featured: boolean;
  agentId: string;
  agent?: { id: string; name: string; avatarColor: string };
  ownerId?: string | null;
  owner?: { id: string; name: string } | null;
  buildingId?: string | null;
  unitNumber?: string | null;
  building?: { id: string; name: string; address?: string; totalAreaSqm?: number | null; units?: { id: string; unitNumber?: string | null; title: string }[] } | null;
  companyId: string;
  company?: { id: string; name: string; vatPayer: boolean };
  createdAt: string;
  _count?: { deals: number; leases: number };
  leases?: Lease[];
  utilityBills?: UtilityBill[];
  documents?: DocumentMeta[];
}

export interface PropertyMapPoint {
  id: string;
  referenceCode?: string | null;
  title: string;
  address: string;
  city: string;
  latitude: number;
  longitude: number;
  status: PropertyStatus;
  listingType: ListingType;
  price: number;
  building?: { id: string; name: string } | null;
}

export interface BuildingUnit {
  id: string;
  referenceCode?: string | null;
  title: string;
  unitNumber?: string | null;
  type: PropertyType;
  status: PropertyStatus;
  areaSqm?: number | null;
  price: number;
  leases: { id: string; rentAmount: number; tenant: { id: string; name: string } }[];
}

export interface Building {
  id: string;
  name: string;
  address: string;
  city: string;
  latitude?: number | null;
  longitude?: number | null;
  totalAreaSqm?: number | null;
  description?: string | null;
  yearBuilt?: number | null;
  createdAt: string;
  units: BuildingUnit[];
  unitCount: number;
  occupiedCount: number;
  monthlyRent: number;
  leasedAreaSqm: number;
  utilityBills?: UtilityBill[];
}

export interface Paginated<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export type DealStage = "NEW" | "CONTACTED" | "NEGOTIATION" | "UNDER_CONTRACT" | "CLOSED_WON" | "CLOSED_LOST";

export interface Deal {
  id: string;
  title: string;
  stage: DealStage;
  value: number;
  commission?: number | null;
  closeDate?: string | null;
  notes?: string | null;
  agentId: string;
  agent?: { id: string; name: string; avatarColor: string };
  clientId: string;
  client?: { id: string; name: string };
  propertyId?: string | null;
  property?: { id: string; title: string; address: string } | null;
  createdAt: string;
}

export type TaskPriority = "LOW" | "MEDIUM" | "HIGH";

export interface Task {
  id: string;
  title: string;
  description?: string | null;
  dueDate?: string | null;
  completed: boolean;
  priority: TaskPriority;
  agentId: string;
  agent?: { id: string; name: string; avatarColor: string };
  clientId?: string | null;
  client?: { id: string; name: string } | null;
  dealId?: string | null;
  deal?: { id: string; title: string } | null;
  createdAt: string;
}

export type ActivityType = "CALL" | "EMAIL" | "MEETING" | "SHOWING" | "NOTE";

export interface Activity {
  id: string;
  type: ActivityType;
  content: string;
  createdAt: string;
  agentId: string;
  agent?: { name: string; avatarColor: string };
  clientId?: string | null;
  client?: { name: string } | null;
  dealId?: string | null;
}

export type LeaseStatus = "PENDING" | "ACTIVE" | "EXPIRED" | "TERMINATED";
export type LeaseFrequency = "MONTHLY" | "QUARTERLY" | "YEARLY";
export type PaymentStatus = "PENDING" | "AWAITING_CONFIRMATION" | "PAID" | "OVERDUE";
export type PaymentMethod = "CASH" | "BANK_TRANSFER" | "CARD" | "OTHER";

export interface PaymentConfirmationRecord {
  id: string;
  note?: string | null;
  createdAt: string;
  confirmedById: string;
  confirmedBy?: { id: string; name: string; avatarColor: string };
}

export interface RentPayment {
  id: string;
  dueDate: string;
  amount: number;
  status: PaymentStatus;
  paidDate?: string | null;
  method?: PaymentMethod | null;
  periodLabel?: string | null;
  submittedAt?: string | null;
  leaseId: string;
  proofs?: DocumentMeta[];
  confirmations?: PaymentConfirmationRecord[];
  // Frozen the first time an invoice/act is generated for this installment.
  invoiceNumber?: string | null;
  invoiceIssuedAt?: string | null;
  exchangeRate?: number | null;
  uahAmount?: number | null;
}

export interface Lease {
  id: string;
  code?: string | null;
  startDate: string;
  endDate: string;
  rentAmount: number;
  currency: Currency;
  depositAmount?: number | null;
  paymentDay: number;
  frequency: LeaseFrequency;
  status: LeaseStatus;
  terms?: string | null;
  createdAt: string;
  propertyId: string;
  property?: { id: string; title: string; address: string; referenceCode?: string | null };
  tenantId: string;
  tenant?: { id: string; name: string };
  agentId: string;
  agent?: { id: string; name: string; avatarColor: string };
  companyId: string;
  company?: InternalCompany;
  payments?: RentPayment[];
  documents?: DocumentMeta[];
  _count?: { payments: number; documents: number };
  // Derived, never persisted — see server/src/lib/leaseDuration.ts.
  durationMonths: number;
  notarizationRequired: boolean;
}

export type UtilityType = "ELECTRICITY" | "WATER" | "GAS" | "HEATING" | "INTERNET" | "TRASH" | "OTHER";
export type UtilityStatus = "UNPAID" | "AWAITING_CONFIRMATION" | "PAID" | "OVERDUE";
export type TariffCalcType = "PER_UNIT" | "FIXED" | "PERCENT";

export interface TariffComponent {
  id: string;
  name: string;
  nameRu?: string | null;
  calcType: TariffCalcType;
  rate: number;
  sortOrder: number;
  active: boolean;
  providerId: string;
}

export interface UtilityProvider {
  id: string;
  name: string;
  type: UtilityType;
  accountNumber?: string | null;
  contactPhone?: string | null;
  contactEmail?: string | null;
  website?: string | null;
  unitLabel: string;
  active: boolean;
  notes?: string | null;
  components: TariffComponent[];
  _count?: { bills: number };
}

export interface UtilityBillLine {
  id: string;
  name: string;
  nameRu?: string | null;
  calcType: TariffCalcType;
  rate: number;
  quantity?: number | null;
  amount: number;
  sortOrder: number;
}

export type AllocationMethod = "BY_AREA" | "EQUAL";

export interface UtilityBillChild {
  id: string;
  amount: number;
  status: UtilityStatus;
  shareInfo?: string | null;
  property: { id: string; title: string; unitNumber?: string | null; referenceCode?: string | null };
}

export interface UtilityBill {
  id: string;
  type: UtilityType;
  period: string;
  amount: number;
  dueDate: string;
  status: UtilityStatus;
  paidDate?: string | null;
  notes?: string | null;
  previousReading?: number | null;
  currentReading?: number | null;
  consumption?: number | null;
  submittedAt?: string | null;
  propertyId?: string | null;
  property?: { id: string; title: string; address: string; referenceCode?: string | null; unitNumber?: string | null } | null;
  buildingId?: string | null;
  building?: { id: string; name: string; address?: string } | null;
  parentBillId?: string | null;
  parent?: { id: string; amount: number; allocationMethod?: AllocationMethod | null; building?: { id: string; name: string } | null } | null;
  allocationMethod?: AllocationMethod | null;
  shareInfo?: string | null;
  children?: UtilityBillChild[];
  providerId?: string | null;
  provider?: { id: string; name: string; unitLabel: string; type: UtilityType } | null;
  lines?: UtilityBillLine[];
  proofs?: DocumentMeta[];
  confirmations?: PaymentConfirmationRecord[];
}

export interface RatesPayload {
  available: boolean;
  base: "UAH";
  rates: Record<string, { rate: number; date: string }>;
  fetchedAt: string | null;
  error?: string;
}

export interface TariffPreview {
  lines: Omit<UtilityBillLine, "id">[];
  total: number;
  unitLabel: string;
}

export interface AppSettings {
  companyName: string;
  companyEmail: string;
  companyPhone: string;
  currency: string;
  defaultLanguage: string;
  paymentConfirmationsRequired: number;
  requireProofForPayment: boolean;
  allowSelfConfirmation: boolean;
  defaultPaymentDay: number;
  lateFeePercent: number;
  leaseExpiryWarningDays: number;
}

export interface ClientPortfolio {
  client: { id: string; name: string; email?: string | null; phone?: string | null; type: ClientType; status: ClientStatus };
  leases: (Lease & {
    property: { id: string; referenceCode?: string | null; title: string; address: string; city: string; type: PropertyType };
    paidCount: number;
    totalCount: number;
    paidAmount: number;
    outstandingAmount: number;
  })[];
  utilityBills: UtilityBill[];
  totals: {
    propertyCount: number;
    activeLeaseCount: number;
    totalLeaseCount: number;
    monthlyRent: number;
    totalPaid: number;
    outstanding: number;
    overdueCount: number;
    overdueAmount: number;
    utilityOutstanding: number;
    depositsHeld: number;
  };
}

export interface Statistics {
  occupancy: { rate: number; occupied: number; vacant: number; totalRentable: number; totalProperties: number };
  revenue: {
    monthly: { month: string; billed: number; collected: number; outstanding: number }[];
    totalBilled: number;
    totalCollected: number;
    collectionRate: number;
    contractedMonthlyRent: number;
    averageRent: number;
  };
  aging: { current: number; days1to30: number; days31to60: number; days60plus: number };
  utilityByType: { type: UtilityType; total: number; unpaid: number; count: number }[];
  portfolio: {
    byType: { type: PropertyType; count: number; rentTotal: number }[];
    byStatus: { status: PropertyStatus; count: number }[];
  };
  tenants: {
    total: number;
    activeLeases: number;
    multiUnitTenants: number;
    expiringIn30Days: number;
    bySource: { source: string; count: number }[];
  };
}

export type DocumentCategory =
  | "CONTRACT"
  | "ID"
  | "INSURANCE"
  | "INSPECTION"
  | "INVOICE"
  | "PAYMENT_PROOF"
  | "OTHER";

export interface DocumentMeta {
  id: string;
  title: string;
  category: DocumentCategory;
  fileName: string;
  mimeType?: string;
  size: number;
  createdAt: string;
  propertyId?: string | null;
  leaseId?: string | null;
  rentPaymentId?: string | null;
  utilityBillId?: string | null;
  uploadedById?: string;
  uploadedBy?: { name: string };
}

export type DocumentTemplateType = "LEASE_AGREEMENT" | "UTILITY_INVOICE" | "RENT_INVOICE" | "ACT_OF_ACCEPTANCE";

export interface DocumentTemplate {
  id: string;
  type: DocumentTemplateType;
  name: string;
  content: string;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DashboardSummary {
  totalClients: number;
  activeListings: number;
  openTasks: number;
  pipelineValue: number;
  closedWonCount: number;
  closedWonValue: number;
  totalCommission: number;
  dealsByStage: { stage: DealStage; _count: { _all: number }; _sum: { value: number | null } }[];
  upcomingTasks: Task[];
  recentActivities: Activity[];
  monthlyRentRevenue: number;
  activeLeaseCount: number;
  overduePaymentsCount: number;
  overduePaymentsTotal: number;
  overduePayments: (RentPayment & { lease: { id: string; property: { title: string }; tenant: { name: string } } })[];
  overdueUtilityCount: number;
  overdueUtilityTotal: number;
  expiringLeases: (Lease & { property: { title: string }; tenant: { name: string } })[];
  actionQueue: {
    dueThisWeekRentCount: number;
    dueThisWeekUtilityCount: number;
    dueThisWeekUtilityTotal: number;
    myConfirmations: { kind: "rent" | "utility"; id: string; leaseId?: string; label: string; amount: number }[];
    myConfirmationsCount: number;
  };
  buildingsOccupancy: { buildingCount: number; totalUnits: number; occupiedUnits: number; rate: number };
}
