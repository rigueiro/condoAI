---
name: condo-domain-glossary
description: Explains CondoAI's Portuguese condominium domain model and vocabulary (fração, permilagem, quota, condómino, convocatória, acta, mandato, mora, certidão de dívida) and maps it to code types and EN/PT UI wording. Use when naming things, writing UI copy or translations, modeling data, or when a legal or accounting term is unclear.
---

# Condominium domain glossary

CondoAI manages Portuguese condominiums (propriedade horizontal). Code is English, the default UI locale is Portuguese (pt-PT), and legal documents such as the convocatória are always Portuguese.

When a term below exists, use it. Don't invent synonyms in code or copy. Types live in `src/types.ts` unless noted.

## Property and people

| Concept | Code | EN UI | PT UI | Notes |
|---------|------|-------|-------|-------|
| Condominium (building) | `Condominium` | Condominium / Property | Condomínio | Has `totalPermillage` (1000). |
| Unit / fraction | `Unit` (`label` like `A-101`, `type`) | Unit | Fração | Types: apartment, shop, garage, parking, other. |
| Permillage | `Unit.permillage` | Permillage | Permilagem | Share of the building in ‰. Per condominium, units sum to 1000. Drives quotas and votes. |
| Owner | `Owner` | Owner | Proprietário / Condómino | A person in the manager's CRM. `taxId` is the NIF. |
| Occupancy | `Unit.occupancies` (`owner`, `tenant`, `representative`) | | | Tenants and representatives are occupancies on a unit, **not** extra `Owner` rows. |
| Board | `src/lib/board/types.ts` | Board | Administração | Offices: `presidente`, `secretario`, `vogal`. A mandate (`BoardMandate`) is a term, with a status of upcoming, active, expired, or superseded. Exactly one presidente. |
| Property manager | `TeamRole` | Manager | Administrador | The office signing a convocatória as "O Administrador". |

## Money (`src/lib/collections/types.ts`)

| Concept | Code | PT | Notes |
|---------|------|----|-------|
| Quota | `QuotaPayment` | Quota | The recurring fee per unit, derived from the budget and permillage. "Quota" is not "share". |
| Charge | `AccountCharge`, `ChargeKind` (`opening`, `charge`, `credit`, `extraordinary`, `mora`) | Encargo | An entry on an owner's account. |
| Receipt | `AccountReceipt` | Recibo | Issued when a payment is recorded. |
| Current account extract | `LedgerMovement` (`debit`/`credit`) | Extrato / Conta corrente | Portal route `/portal/extract`. |
| Payment agreement | `PaymentAgreement`, `PaymentInstallment` | Acordo de pagamento | Debt repayment plan with installments and `moraRateAnnual`. |
| Mora | `moraAmount`, charge kind `mora` | Mora | Late-payment interest. |
| Debt certificate | `DebtCertificate` | Certidão de dívida | Issued by the manager, needed to enforce debt. |
| Annual budget | `AnnualBudget` | Orçamento | Approved at an assembly. Owners' quotas are billed from the approved budget. |
| Overdue | `OverdueItem` | Em atraso | UI label is "Overdue Payments", not the total balance. |

## Governance (`src/lib/assemblies/types.ts`)

| Concept | Code | PT | Notes |
|---------|------|----|-------|
| Assembly | `Assembly`, type `ordinary` / `extraordinary` | Assembleia (de condóminos) | Status flow: `draft` -> `summoned` -> `in_session` -> `closed`. |
| Summons | `AssemblySummons` | Convocatória | Requires agenda, a signer, sufficient notice, and delivery proof. Errors: `agendaRequired`, `noticeTooShort`, `proofRequired`, `signerRequired`. |
| Call | `AssemblyCall` 1 or 2 | 1.ª / 2.ª convocatória | The second call applies when quorum isn't reached. |
| Agenda item | `AgendaItem` | Ordem de trabalhos | |
| Attendance | `AttendanceStatus` (`present`, `represented`, `absent`) | Presenças | |
| Vote | `VoteChoice` (`for`, `against`, `abstain`) | Votação por permilagem | Weighted by permillage, not by head. |
| Majority | `MajorityRule` (`simple`, `absolute-present`, `qualified-total`) | Maioria | `qualified-total` is 2/3 of the total 1000‰. |
| Minutes | `AssemblyMinutesRecord` | Acta | |
| Resolution | `AssemblyResolution` | Deliberação | |

## Operations

| Concept | Code | PT |
|---------|------|----|
| Occurrence | `Occurrence` (category, status, priority) | Ocorrência |
| Vendor / supplier | `Vendor` | Fornecedor |
| Intervention, works project, quote | `Intervention`, `src/lib/works` | Intervenção, Obra, Orçamento (de obra) |
| Compliance | `src/lib/compliance` (insurance, certificates, legal processes) | Conformidade |

## Roles

- **Manager side** (`TeamRole`): `owner`, `admin`, `manager`, `staff`, `viewer`. Permissions are `ManagerAction` in `src/lib/team/permissions.ts`.
- **Portal side** (`UserRole` / `CondoAssignableRole`): `BOARD_MEMBER`, `RESIDENT`, `TENANT`, `STAFF`, scoped to **one condominium** through a `CondoMembership`. Permissions are `PortalAction` in `src/lib/memberships/permissions.ts`.
- A membership with `ownerId: null` has no extract. The portal data belongs to the **host manager's** workspace (`hostEmail`).

Keep the two role systems separate. Don't mix `TeamRole` with `UserRole`.

## Copy rules

- EN UI: "Unit", "Owner", "Permillage", "Summons", "Minutes", "Overdue Payments". PT UI: use the PT column above.
- Legal documents (convocatória signature lines, see `OFFICE_SUMMONS_LABEL`) stay in Portuguese in every locale.
- Existing PT files mix some spellings (acta vs ata, fração vs fracção). When editing a file, follow the spelling already used in that file; check `rg` across `messages/pt` before introducing a new one.
- Format money with `formatCurrency` from `src/lib/currency.ts`, never by hand. It currently renders EUR (`pt-PT`) for the `pt` locale and USD (`en-US`) for `en`, so amounts are not converted between locales. Format dates with `date-fns`.
