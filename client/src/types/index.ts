export type Role = "ADMIN" | "AGENT";

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  phone?: string | null;
  avatarColor: string;
  createdAt: string;
}

export type ClientType = "BUYER" | "SELLER" | "RENTER" | "LANDLORD";
export type ClientStatus = "LEAD" | "ACTIVE" | "CLOSED" | "LOST";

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
  agentId: string;
  agent?: { id: string; name: string; avatarColor: string };
  createdAt: string;
  _count?: { deals: number; tasks: number };
  deals?: Deal[];
  tasks?: Task[];
  activities?: Activity[];
}

export type PropertyType = "HOUSE" | "APARTMENT" | "CONDO" | "TOWNHOUSE" | "LAND" | "COMMERCIAL";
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
  bedrooms?: number | null;
  bathrooms?: number | null;
  areaSqft?: number | null;
  yearBuilt?: number | null;
  images: string[];
  featured: boolean;
  agentId: string;
  agent?: { id: string; name: string; avatarColor: string };
  ownerId?: string | null;
  owner?: { id: string; name: string } | null;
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
export type PaymentStatus = "PENDING" | "PAID" | "OVERDUE";
export type PaymentMethod = "CASH" | "BANK_TRANSFER" | "CARD" | "OTHER";

export interface RentPayment {
  id: string;
  dueDate: string;
  amount: number;
  status: PaymentStatus;
  paidDate?: string | null;
  method?: PaymentMethod | null;
  periodLabel?: string | null;
  leaseId: string;
}

export interface Lease {
  id: string;
  code?: string | null;
  startDate: string;
  endDate: string;
  rentAmount: number;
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
  payments?: RentPayment[];
  documents?: DocumentMeta[];
  _count?: { payments: number; documents: number };
}

export type UtilityType = "ELECTRICITY" | "WATER" | "GAS" | "HEATING" | "INTERNET" | "TRASH" | "OTHER";
export type UtilityStatus = "UNPAID" | "PAID" | "OVERDUE";

export interface UtilityBill {
  id: string;
  type: UtilityType;
  period: string;
  amount: number;
  dueDate: string;
  status: UtilityStatus;
  paidDate?: string | null;
  notes?: string | null;
  propertyId: string;
  property?: { id: string; title: string; address: string; referenceCode?: string | null };
}

export type DocumentCategory = "CONTRACT" | "ID" | "INSURANCE" | "INSPECTION" | "INVOICE" | "OTHER";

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
  uploadedBy?: { name: string };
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
}
