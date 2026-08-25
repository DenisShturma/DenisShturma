// Renders a {{placeholder}} template into plain text and supplies the
// built-in default templates + the placeholder lists shown to admins editing
// a template in the UI.

export function renderTemplate(content: string, data: Record<string, string>): string {
  return content.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_match, key: string) =>
    Object.prototype.hasOwnProperty.call(data, key) ? data[key] : ""
  );
}

// Shared by every document type below — the two parties' full legal/tax
// identity, the way a real Ukrainian invoice or act names them.
const PARTY_PLACEHOLDERS = [
  "companyLegalName",
  "companyEntityType",
  "companyTaxId",
  "companyVatNumber",
  "companyLegalAddress",
  "companyBankAccount",
  "companyBankName",
  "companyDirector",
  "tenantLegalName",
  "tenantEntityType",
  "tenantTaxId",
  "tenantVatNumber",
] as const;

export const LEASE_AGREEMENT_PLACEHOLDERS = [
  "today",
  "companyName",
  "companyEmail",
  "companyPhone",
  ...PARTY_PLACEHOLDERS,
  "tenantName",
  "tenantEmail",
  "tenantPhone",
  "propertyTitle",
  "propertyAddress",
  "propertyCity",
  "unitNumber",
  "areaSqm",
  "leaseCode",
  "startDate",
  "endDate",
  "durationMonths",
  "notarizationNotice",
  "rentAmount",
  "currency",
  "depositAmount",
  "paymentDay",
  "frequency",
  "terms",
] as const;

export const UTILITY_INVOICE_PLACEHOLDERS = [
  "today",
  "companyName",
  "companyEmail",
  "companyPhone",
  "targetLabel",
  "providerName",
  "billType",
  "period",
  "dueDate",
  "previousReading",
  "currentReading",
  "consumption",
  "unitLabel",
  "amount",
  "status",
] as const;

export const RENT_INVOICE_PLACEHOLDERS = [
  "today",
  "invoiceNumber",
  ...PARTY_PLACEHOLDERS,
  "tenantName",
  "propertyTitle",
  "propertyAddress",
  "period",
  "dueDate",
  "amount",
  "currency",
  "exchangeRate",
  "exchangeRateDate",
  "uahAmount",
  "vatNote",
] as const;

export const ACT_OF_ACCEPTANCE_PLACEHOLDERS = [
  "today",
  "actNumber",
  ...PARTY_PLACEHOLDERS,
  "tenantName",
  "propertyTitle",
  "propertyAddress",
  "period",
  "amount",
  "currency",
  "uahAmount",
  "vatNote",
] as const;

export const DEFAULT_LEASE_AGREEMENT_TEMPLATE = `This Commercial Lease Agreement ("Agreement") is entered into as of {{today}} between {{companyLegalName}} ({{companyEntityType}}, tax ID {{companyTaxId}}) ("Landlord") and {{tenantLegalName}} ({{tenantEntityType}}, tax ID {{tenantTaxId}}) ("Tenant").

1. PREMISES
Landlord leases to Tenant the commercial unit located at {{propertyAddress}}, {{propertyCity}} (unit {{unitNumber}}), with a total area of {{areaSqm}} m² ("Premises"), part of the property known as {{propertyTitle}}.

2. TERM
The lease term begins on {{startDate}} and ends on {{endDate}} ({{durationMonths}} months). Contract reference: {{leaseCode}}.
{{notarizationNotice}}

3. RENT
Tenant shall pay Landlord rent of {{rentAmount}} per {{frequency}} period, due on day {{paymentDay}} of each period.

4. SECURITY DEPOSIT
Tenant shall pay a security deposit of {{depositAmount}}, refundable at the end of the lease term subject to the Premises being returned in good condition.

5. ADDITIONAL TERMS
{{terms}}

6. CONTACT
Landlord: {{companyName}} — {{companyEmail}} — {{companyPhone}}
Tenant: {{tenantName}} — {{tenantEmail}} — {{tenantPhone}}

7. BANK DETAILS
Landlord bank account: {{companyBankAccount}}, {{companyBankName}}

8. SIGNATURES

Landlord: {{companyLegalName}}                                Tenant: {{tenantLegalName}}
Director: {{companyDirector}}

_________________________________                            _________________________________
Signature                                                     Signature

Date: _______________                                         Date: _______________`;

export const DEFAULT_UTILITY_INVOICE_TEMPLATE = `{{companyName}}
Invoice for: {{targetLabel}}

Billing period: {{period}}
Due date: {{dueDate}}
Provider: {{providerName}}
Utility type: {{billType}}
Meter reading: {{previousReading}} → {{currentReading}} ({{consumption}} {{unitLabel}})
Status: {{status}}

The itemized charges are listed below.`;

export const DEFAULT_RENT_INVOICE_TEMPLATE = `РАХУНОК-ФАКТУРА / INVOICE No. {{invoiceNumber}}
Date: {{today}}

Постачальник / Supplier (Landlord):
{{companyLegalName}} ({{companyEntityType}})
ЄДРПОУ/ІПН: {{companyTaxId}}    ПДВ №: {{companyVatNumber}}
Address: {{companyLegalAddress}}
Bank account: {{companyBankAccount}}, {{companyBankName}}
Director: {{companyDirector}}

Отримувач / Customer (Tenant):
{{tenantLegalName}} ({{tenantEntityType}})
Tax ID: {{tenantTaxId}}    VAT №: {{tenantVatNumber}}

For the lease of: {{propertyTitle}}, {{propertyAddress}}
Billing period: {{period}}
Due date: {{dueDate}}

Amount due: {{amount}}
NBU exchange rate on {{exchangeRateDate}}: {{exchangeRate}} UAH per 1 {{currency}}
Amount in UAH (frozen at the rate above): {{uahAmount}}
{{vatNote}}

This invoice is issued in a structure suitable for electronic document
exchange (ЕДО) — supplier and customer tax identifiers, a unique document
number, and the frozen UAH equivalent are all included above.`;

export const DEFAULT_ACT_OF_ACCEPTANCE_TEMPLATE = `АКТ НАДАНИХ ПОСЛУГ / ACT OF ACCEPTANCE No. {{actNumber}}
(Acknowledging services rendered — rental of commercial space)
Date: {{today}}

Виконавець / Service Provider (Landlord):
{{companyLegalName}} ({{companyEntityType}})
ЄДРПОУ/ІПН: {{companyTaxId}}    ПДВ №: {{companyVatNumber}}
Director: {{companyDirector}}

Замовник / Customer (Tenant):
{{tenantLegalName}} ({{tenantEntityType}})
Tax ID: {{tenantTaxId}}    VAT №: {{tenantVatNumber}}

We, the undersigned, confirm that during the period {{period}} the Service
Provider granted, and the Customer accepted without objection, the use of
the commercial premises at {{propertyTitle}}, {{propertyAddress}}.

Amount for the period: {{amount}} (UAH equivalent: {{uahAmount}})
{{vatNote}}

The parties have no mutual claims regarding the volume, quality, or timing
of the services rendered for this period.

Виконавець / Provider: _________________________________   Замовник / Customer: _________________________________
{{companyLegalName}}                                        {{tenantLegalName}}`;
