export type BuildingType =
    | "low-rise"
    | "mid-rise"
    | "high-rise"
    | "townhouse";

export type CondominiumStatus =
    | "active"
    | "inactive"
    | "under-construction";

export interface Condominium {
    id: string;
    name: string;
    address: {
        street: string;
        postalCode: string;
        parish: string;
        municipality: string;
    };
    taxId: string; // NIF
    deedDate: Date | string; // ISO string or Date
    propertyRegistryNumber: string;
    numberOfUnits: number;
    totalPermillage: number; // Always 1000
    commonAreas: string[]; // Ex.: ['elevators', 'garden']
    buildingType: BuildingType;
    status: CondominiumStatus;
    constitutiveTitle: string | null; // URL or path for PDF upload
    internalRegulations: {
        version: string;
        date: Date | string;
        file: string | null; // URL/path PDF
    };
}

export interface Unit {
    id: string;
    condominiumId: string;
    label: string; // Ex.: 'A-101'
    floor: string | null;
    permillage: number; // Fraction of Condominium.totalPermillage (sum = 1000)
    type: 'apartment' | 'shop' | 'garage' | 'parking' | 'other';
    areaSqm: number | null;
    /** People linked to this fraction. Tenant/representative are occupancies, not extra Owner rows. */
    occupancies: Occupancy[];
}

export type OccupancyRole = 'owner' | 'tenant' | 'representative';

export interface Occupancy {
    ownerId: string;
    role: OccupancyRole;
}

/** A person in the administration CRM. Links to fractions via Unit.occupancies. */
export interface Owner {
    id: string;
    fullName: string;
    contacts: {
        phone: string;
        email: string;
        mailingAddress: string | null;
    };
    taxId: string; // NIF
    monthlyQuota: number; // Total across owned fractions
    documents: string[]; // Array of URLs/paths for uploads (power of attorney, etc.)
    entryDate: Date | string;
    exitDate: Date | string | null;
}

export interface AnnualBudget {
    id: string;
    condominiumId: string;
    year: number; // Ex.: 2025
    /** Ordinary operating lines. Fundo de reserva is `reserveFund`, not a category. */
    valuesByCategory: Record<string, number>; // Ex.: { 'cleaning': 1200, 'electricity': 800 }
    /** Legal reserve fund (minimum 10% of the ordinary operating total). */
    reserveFund: number;
    status: 'draft' | 'approved';
}

export type BankAccountPurpose = "current" | "reserve" | "other";

export interface BankAccount {
    id: string;
    condominiumId: string;
    bank: string;
    iban: string;
    currentBalance: number;
    /** current = operating account, reserve = fundo de reserva, other = a named account. */
    purpose: BankAccountPurpose;
    /** Why this account exists. Required when purpose is "other". */
    purposeLabel: string | null;
}

export interface QuotaPayment {
    id: string;
    ownerId: string;
    monthYear: string; // Ex.: '2025-01'
    amount: number;
    status: 'paid' | 'pending' | 'overdue' | 'partial';
    paymentDate: Date | string | null;
    /** Cumulative amount applied by receipts; 0..amount. */
    paidAmount?: number;
    /**
     * Collection hold: pauses reminders/overdue chase without changing
     * accounting status. Cleared automatically when the quota is fully paid.
     */
    disputed?: boolean;
}

export interface Expense {
    id: string;
    condominiumId: string;
    date: Date | string;
    amount: number;
    category: string; // Ex.: 'maintenance', 'insurance'
    /** Linked vendor from Operations; supplier keeps display / legacy free text. */
    vendorId: string | null;
    supplier: string;
    invoice: string | null; // URL/path PDF
}

export interface Vendor {
    id: string;
    condominiumId: string;
    name: string;
    nif: string;
    email: string;
    phone: string;
    services: string; // free-text categories, e.g. "elevators, cleaning"
    notes: string;
}

export interface Equipment {
    id: string;
    condominiumId: string;
    type: string; // Ex.: 'elevator', 'water-pump'
    brand: string;
    installationDate: Date | string;
    location: string;
    status: 'operational' | 'maintenance' | 'broken';
}

export interface MaintenanceContract {
    id: string;
    condominiumId: string;
    vendorId: string;
    service: string;
    monthlyValue: number;
    startDate: Date | string;
    endDate: Date | string | null;
    document: string | null; // URL/path PDF
}

export interface Intervention {
    id: string;
    condominiumId: string;
    /** Obras project this work log belongs to. */
    projectId: string | null;
    /** Linked vendor from Operations when the crew is a registered contractor. */
    vendorId: string | null;
    date: Date | string;
    description: string;
    cost: number;
    company: string;
    photos: string[]; // Array of image URLs
}

export interface InsurancePolicy {
    id: string;
    condominiumId: string;
    insurer: string;
    number: string;
    coverages: string[]; // Ex.: ['fire', 'water-damage']
    insuredCapital: number;
    annualPremium: number;
    renewalDate: Date | string;
    file: string | null;
}

export interface Claim {
    id: string;
    policyId: string;
    date: Date | string;
    description: string;
    claimedAmount: number;
    paidAmount: number;
    documents: string[]; // URLs for reports
}

export interface LegalProcess {
    id: string;
    condominiumId: string;
    ownerId: string;
    certificateId?: string | null;
    number: string;
    description: string;
    status: 'ongoing' | 'resolved' | 'archived';
    documents: string[];
    openedAt: string;
    resolvedAt?: string | null;
}

export interface Certificate {
    id: string;
    condominiumId: string;
    type: 'energy' | 'technical-inspection' | 'usage-license';
    validity: Date | string;
    file: string | null;
}

export type OccurrenceCategory =
    | "MAINTENANCE"
    | "NOISE"
    | "PARKING"
    | "PET"
    | "CLEANLINESS"
    | "SECURITY"
    | "LEAK_WATER_DAMAGE"
    | "ELEVATOR"
    | "COMMON_AREA"
    | "RULE_VIOLATION"
    | "OTHER";

/** Workflow status keys (also used as i18n keys under occurrences.states). */
export type OccurrenceStatus =
    | "Open"
    | "Acknowledged"
    | "InProgress"
    | "WaitingForResident"
    | "Scheduled"
    | "OnHold"
    | "Resolved"
    | "Closed"
    | "Cancelled"
    | "Rejected";

export type OccurrencePriority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";

export interface OccurrenceComment {
    id: string;
    author: string;
    message: string;
    createdAt: string; // ISO date
}

export interface Occurrence {
    id: string;
    condominiumId: string;
    ownerId: string | null;
    title: string;
    description: string;
    category: OccurrenceCategory;
    /** Free-text location (unit label, lobby, garage, etc.). */
    unit: string | null;
    dateTime: Date | string;
    status: OccurrenceStatus;
    priority: OccurrencePriority;
    /** Linked vendor from Operations when assignee is a registered contractor. */
    vendorId: string | null;
    /** Free-text assignee for internal staff or ad-hoc contractors. */
    assignedTo: string | null;
    photos: string[];
    comments: OccurrenceComment[];
    history: {
        action: string;
        date: Date | string;
        author: string;
    }[];
}

export interface Consumption {
    id: string;
    condominiumId: string;
    monthYear: string; // Ex.: '2025-12'
    type: 'water' | 'electricity' | 'gas';
    value: number;
    invoice: string | null;
}

export interface Security {
    id: string;
    condominiumId: string;
    accessCodes: string[]; // Ex.: gate codes
    depositKeys: string[]; // Descriptions
    videoSurveillance: {
        active: boolean;
        gdprCompliance: boolean;
    };
}

// Example interface for General Notes (flexible)
export interface Note {
    id: string;
    condominiumId: string;
    content: string;
    date: Date | string;
    attachments: string[];
}