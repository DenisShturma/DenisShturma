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
  title: string;
  description?: string | null;
  address: string;
  city: string;
  state?: string | null;
  zipCode?: string | null;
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
  _count?: { deals: number };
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
}
