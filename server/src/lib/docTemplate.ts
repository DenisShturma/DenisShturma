// Renders a {{placeholder}} template into plain text and supplies the
// built-in default templates + the placeholder lists shown to admins editing
// a template in the UI.

export function renderTemplate(content: string, data: Record<string, string>): string {
  return content.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_match, key: string) =>
    Object.prototype.hasOwnProperty.call(data, key) ? data[key] : ""
  );
}

export const LEASE_AGREEMENT_PLACEHOLDERS = [
  "today",
  "companyName",
  "companyEmail",
  "companyPhone",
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
  "rentAmount",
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

export const DEFAULT_LEASE_AGREEMENT_TEMPLATE = `This Commercial Lease Agreement ("Agreement") is entered into as of {{today}} between {{companyName}} ("Landlord") and {{tenantName}} ("Tenant").

1. PREMISES
Landlord leases to Tenant the commercial unit located at {{propertyAddress}}, {{propertyCity}} (unit {{unitNumber}}), with a total area of {{areaSqm}} m² ("Premises"), part of the property known as {{propertyTitle}}.

2. TERM
The lease term begins on {{startDate}} and ends on {{endDate}}. Contract reference: {{leaseCode}}.

3. RENT
Tenant shall pay Landlord rent of {{rentAmount}} per {{frequency}} period, due on day {{paymentDay}} of each period.

4. SECURITY DEPOSIT
Tenant shall pay a security deposit of {{depositAmount}}, refundable at the end of the lease term subject to the Premises being returned in good condition.

5. ADDITIONAL TERMS
{{terms}}

6. CONTACT
Landlord: {{companyName}} — {{companyEmail}} — {{companyPhone}}
Tenant: {{tenantName}} — {{tenantEmail}} — {{tenantPhone}}

7. SIGNATURES

Landlord: {{companyName}}                                    Tenant: {{tenantName}}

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
