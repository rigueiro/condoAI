"use client";

import React, { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import { Link } from "@/i18n/navigation";
import { useFormatCurrency } from "@/hooks/use-format-currency";
import Header from "@/components/ui/header";
import Breadcrumb from "@/components/ui/breadcrumb";
import Icon from "@/components/icon";
import Button from "@/components/ui/button";
import ActionMenu, { type ActionMenuItem } from "@/components/ui/action-menu";
import Avatar from "@/components/ui/avatar";
import RecordPaymentModal from "@/app/[locale]/payment-tracking/components/record-payment-modal";
import OwnerModal, { type OwnerFormSave } from "../components/owner-modal";
import CurrentAccountExtract from "../components/current-account-extract";
import ChargeModal from "../components/charge-modal";
import ReceiptModal from "../components/receipt-modal";
import DebtCertificateModal from "../components/debt-certificate-modal";
import TransferModal from "../components/transfer-modal";
import AgreementModal from "../components/agreement-modal";
import AgreementPanel from "../components/agreement-panel";
import Toast, { type ToastTone } from "@/components/ui/toast";
import type { TransferInput } from "@/lib/portfolio/transfer";
import PaymentStatusBadge from "../components/payment-status-badge";
import {
  formatPermillage,
  ownerFromFormSave,
  usePortfolio,
} from "@/lib/portfolio";
import {
  AGREEMENT_ERROR_CODES,
  useCollections,
  type AccountReceipt,
  type AddChargeInput,
  type CreateAgreementInput,
  type RecordPaymentInput,
  visibleAgreementForOwner,
} from "@/lib/collections";

const TRANSFER_ERROR_CODES = new Set([
  "sameOwner",
  "notOwnerOfUnit",
  "multipleCondominiums",
]);

function OwnerDetailPage() {
  const t = useTranslations("ownersManagement.detail");
  const tTransfer = useTranslations("ownersManagement.transfer");
  const tAgreement = useTranslations("ownersManagement.agreement");
  const tRole = useTranslations("ownersManagement.roles");
  const { formatCurrency } = useFormatCurrency();
  const params = useParams();
  const id = typeof params.id === "string" ? params.id : params.id?.[0];

  const { portfolio, upsertOwner } = usePortfolio();
  const {
    ownersWithBalances,
    recordPayment,
    addCharge,
    issueCertificate,
    transferOwnership,
    agreements,
    createPaymentAgreement,
    payAgreementInstallment,
    defaultPaymentAgreement,
    cancelPaymentAgreement,
    extractForOwner,
    receipts,
    quotas,
    charges,
    isReady,
  } = useCollections();

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isRecordPaymentOpen, setIsRecordPaymentOpen] = useState(false);
  const [isChargeOpen, setIsChargeOpen] = useState(false);
  const [isCertificateOpen, setIsCertificateOpen] = useState(false);
  const [isTransferOpen, setIsTransferOpen] = useState(false);
  const [isAgreementOpen, setIsAgreementOpen] = useState(false);
  const [flash, setFlash] = useState<{
    message: string;
    tone: ToastTone;
  } | null>(null);
  const [viewingReceipt, setViewingReceipt] = useState<AccountReceipt | null>(
    null,
  );

  const row = useMemo(
    () => (id ? ownersWithBalances.find((o) => o.owner.id === id) : undefined),
    [id, ownersWithBalances],
  );

  const extract = useMemo(
    () => (row ? extractForOwner(row.owner.id) : []),
    [row, extractForOwner],
  );

  const properties = portfolio.condominiums.map((c) => ({
    id: c.id,
    name: c.name,
  }));

  const handleSaveOwner = (data: OwnerFormSave) => {
    if (!row) return;
    const { owner, occupancies } = ownerFromFormSave(data, row.owner);
    upsertOwner(owner, occupancies);
    setIsEditModalOpen(false);
  };

  const handleRecordPayment = async (paymentData: RecordPaymentInput) => {
    const result = await recordPayment(paymentData);
    setIsRecordPaymentOpen(false);
    if (result?.receipt) setViewingReceipt(result.receipt);
  };

  const handleAddCharge = (input: AddChargeInput) => addCharge(input);

  const handleTransfer = async (input: TransferInput) => {
    const result = await transferOwnership(input);
    if (result.ok) {
      setFlash({
        message: result.result.certificateNumber
          ? tTransfer("doneWithCertificate", {
              certificate: result.result.certificateNumber,
            })
          : tTransfer("done"),
        tone: "success",
      });
      return true;
    }
    setFlash({
      message: TRANSFER_ERROR_CODES.has(result.code)
        ? tTransfer(`errors.${result.code}`)
        : tTransfer("failed"),
      tone: "warning",
    });
    return false;
  };

  const handleCreateAgreement = async (input: CreateAgreementInput) => {
    const result = await createPaymentAgreement(input);
    if (result.ok) {
      setFlash({
        message: tAgreement("created", { number: result.agreement.number }),
        tone: "success",
      });
      return true;
    }
    setFlash({
      message: AGREEMENT_ERROR_CODES.has(result.code)
        ? tAgreement(`errors.${result.code}`)
        : tAgreement("failed"),
      tone: "warning",
    });
    return false;
  };

  if (!id || !row) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main>
          <div className="max-w-7xl mx-auto px-6 py-8">
            <Breadcrumb />
            {!isReady && !row ? (
              <div
                role="status"
                className="bg-surface rounded-lg border border-border-light p-8 text-center text-sm text-text-secondary"
              >
                {t("loading")}
              </div>
            ) : (
              <div className="bg-surface rounded-lg border border-border-light p-8 text-center">
                <Icon
                  name="UserX"
                  size={48}
                  className="text-secondary-300 mx-auto mb-4"
                />
                <h2 className="text-xl font-semibold text-text-primary mb-2">
                  {t("notFound")}
                </h2>
                <p className="text-text-secondary mb-4">{t("notFoundDesc")}</p>
                <Link
                  href="/owners-management"
                  className="inline-flex items-center space-x-2 text-primary hover:underline"
                >
                  <Icon name="ArrowLeft" size={16} />
                  <span>{t("backToList")}</span>
                </Link>
              </div>
            )}
          </div>
        </main>
      </div>
    );
  }

  const { owner } = row;
  const balanceIsClear = row.currentBalance === 0;
  const joinDate = String(owner.entryDate).slice(0, 10);
  const shownAgreement = visibleAgreementForOwner(agreements, owner.id);
  const canCreateAgreement =
    shownAgreement?.status !== "active" && row.currentBalance > 0;

  const handlePayInstallment = async (
    input: RecordPaymentInput & { installmentId: string },
  ) => {
    if (!shownAgreement) return false;
    const result = await payAgreementInstallment({
      agreementId: shownAgreement.id,
      installmentId: input.installmentId,
      paymentDate: input.paymentDate,
      paymentMethod: input.paymentMethod,
      notes: input.notes,
    });
    if (result.ok) {
      if (result.receipt) setViewingReceipt(result.receipt);
      setFlash({ message: tAgreement("installmentPaid"), tone: "success" });
      return true;
    }
    setFlash({
      message:
        result.code !== "requestFailed" && AGREEMENT_ERROR_CODES.has(result.code)
          ? tAgreement(`errors.${result.code}`)
          : tAgreement("payFailed"),
      tone: "warning",
    });
    return false;
  };

  const handleDefaultAgreement = async () => {
    if (!shownAgreement) return false;
    const result = await defaultPaymentAgreement(shownAgreement.id);
    setFlash({
      message: result.ok ? tAgreement("defaulted") : tAgreement("failed"),
      tone: result.ok ? "success" : "warning",
    });
    return result.ok;
  };

  const handleCancelAgreement = async () => {
    if (!shownAgreement) return false;
    const result = await cancelPaymentAgreement(shownAgreement.id);
    setFlash({
      message: result.ok
        ? tAgreement("cancelled")
        : result.code === "hasPayments"
          ? tAgreement("errors.hasPayments")
          : tAgreement("failed"),
      tone: result.ok ? "success" : "warning",
    });
    return result.ok;
  };

  const menuItems: ActionMenuItem[] = [
    ...(canCreateAgreement
      ? [
          {
            icon: "Handshake",
            label: t("paymentAgreement"),
            onClick: () => setIsAgreementOpen(true),
          },
        ]
      : []),
    {
      icon: "PlusCircle",
      label: t("addCharge"),
      onClick: () => setIsChargeOpen(true),
    },
    {
      icon: "ScrollText",
      label: t("issueCertificate"),
      onClick: () => setIsCertificateOpen(true),
    },
    {
      icon: "ArrowRightLeft",
      label: t("transfer"),
      onClick: () => setIsTransferOpen(true),
    },
    {
      icon: "Printer",
      label: t("printExtract"),
      onClick: () => window.print(),
    },
    {
      icon: "Edit2",
      label: t("editOwner"),
      onClick: () => setIsEditModalOpen(true),
    },
    {
      icon: "Receipt",
      label: t("allPayments"),
      href: "/payment-tracking",
      separated: true,
    },
  ];

  return (
    <div className="min-h-screen bg-background">
      <div className="print-chrome">
        <Header />
      </div>

      <main className="print:pt-0">
        <div className="max-w-7xl mx-auto px-6 py-8 print:max-w-none print:px-0 print:py-0">
          <div className="print-chrome">
            <Breadcrumb />

            <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="flex min-w-0 items-start gap-4">
                <Avatar name={owner.fullName} src={row.avatar} size="lg" />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-3">
                    <h1 className="text-2xl font-semibold tracking-tight text-text-primary sm:text-3xl">
                      {owner.fullName}
                    </h1>
                    <PaymentStatusBadge status={row.paymentStatus} />
                  </div>
                  <p className="mt-1 text-sm text-text-secondary">
                    {row.occupancies.length > 0
                      ? t("unitProperty", {
                          unit: row.unitLabel,
                          property: row.condominiumName,
                        })
                      : t("noFractions")}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <Button
                  iconName="CreditCard"
                  onClick={() => setIsRecordPaymentOpen(true)}
                >
                  {t("recordPayment")}
                </Button>
                <ActionMenu label={t("moreActions")} items={menuItems} />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 print:block xl:grid-cols-3">
            <div className="space-y-6 print:space-y-0 xl:col-span-2">
              <section className="print-chrome rounded-lg border border-border-light bg-surface p-6">
                <div className="flex flex-wrap items-end justify-between gap-6">
                  <div>
                    <p className="text-sm text-text-secondary">
                      {t("currentBalance")}
                    </p>
                    <p
                      className={`mt-1 text-4xl font-bold tabular-nums ${row.currentBalance > 0 ? "text-error" : "text-success"}`}
                    >
                      {formatCurrency(row.currentBalance)}
                    </p>
                  </div>
                  <dl className="flex gap-8 text-sm">
                    <div>
                      <dt className="text-text-secondary">
                        {t("lastPayment")}
                      </dt>
                      <dd className="mt-0.5 font-medium text-text-primary">
                        {row.lastPayment || "—"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-text-secondary">{t("monthlyFee")}</dt>
                      <dd className="mt-0.5 font-medium tabular-nums text-text-primary">
                        {formatCurrency(owner.monthlyQuota)}
                      </dd>
                    </div>
                  </dl>
                </div>
              </section>

              {shownAgreement && (
                <AgreementPanel
                  agreement={shownAgreement}
                  ownerId={owner.id}
                  onPay={handlePayInstallment}
                  onDefault={handleDefaultAgreement}
                  onCancel={handleCancelAgreement}
                  onIssueCertificate={() => setIsCertificateOpen(true)}
                />
              )}

              <CurrentAccountExtract
                movements={extract}
                ownerName={owner.fullName}
                unitLabel={row.unitLabel}
                condominiumName={row.condominiumName}
                onReceiptClick={(receiptId) => {
                  const receipt = receipts.find(
                    (item) => item.id === receiptId,
                  );
                  if (receipt) setViewingReceipt(receipt);
                }}
              />
            </div>

            <aside className="print-chrome space-y-6 xl:col-span-1">
              <div className="space-y-5 rounded-lg border border-border-light bg-surface p-6">
                <div>
                  <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-text-secondary">
                    {t("contactSection")}
                  </h2>
                  <dl className="space-y-3 text-sm">
                    <div>
                      <dt className="text-text-secondary">{t("email")}</dt>
                      <dd className="break-all font-medium text-text-primary">
                        {owner.contacts.email}
                      </dd>
                    </div>
                    {owner.contacts.phone && (
                      <div>
                        <dt className="text-text-secondary">{t("phone")}</dt>
                        <dd className="font-medium text-text-primary">
                          {owner.contacts.phone}
                        </dd>
                      </div>
                    )}
                    {owner.contacts.mailingAddress && (
                      <div>
                        <dt className="text-text-secondary">
                          {t("mailingAddress")}
                        </dt>
                        <dd className="font-medium text-text-primary">
                          {owner.contacts.mailingAddress}
                        </dd>
                      </div>
                    )}
                  </dl>
                </div>

                <div className="border-t border-border-light pt-5">
                  <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-text-secondary">
                    {t("unitsSection")}
                  </h2>
                  {row.occupancies.length > 0 ? (
                    <ul className="space-y-3 text-sm">
                      {row.occupancies.map((item) => (
                        <li key={`${item.unitId}-${item.role}`}>
                          <p className="font-medium text-text-primary">
                            {item.unitLabel}
                            {item.role !== "owner" && (
                              <span className="ml-2 font-normal text-text-secondary">
                                {tRole(item.role)}
                              </span>
                            )}
                          </p>
                          <Link
                            href={`/properties-management/${item.condominiumId}`}
                            className="text-primary hover:underline"
                          >
                            {item.condominiumName}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-text-secondary">
                      {t("noFractions")}
                    </p>
                  )}
                  {row.unitPermillage > 0 && (
                    <p className="mt-3 text-sm text-text-secondary">
                      {t("permillage")}
                      {": "}
                      <span className="font-medium text-text-primary">
                        {formatPermillage(row.unitPermillage)}
                      </span>
                    </p>
                  )}
                </div>

                <div className="border-t border-border-light pt-5">
                  <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-text-secondary">
                    {t("accountSection")}
                  </h2>
                  <dl className="space-y-3 text-sm">
                    {owner.taxId && (
                      <div>
                        <dt className="text-text-secondary">{t("taxId")}</dt>
                        <dd className="font-medium text-text-primary">
                          {owner.taxId}
                        </dd>
                      </div>
                    )}
                    <div>
                      <dt className="text-text-secondary">{t("joinDate")}</dt>
                      <dd className="font-medium text-text-primary">
                        {joinDate}
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </main>

      {isEditModalOpen && (
        <OwnerModal
          owner={row}
          properties={properties}
          units={portfolio.units}
          onClose={() => setIsEditModalOpen(false)}
          onSave={handleSaveOwner}
        />
      )}

      <RecordPaymentModal
        isOpen={isRecordPaymentOpen}
        onClose={() => setIsRecordPaymentOpen(false)}
        onSubmit={handleRecordPayment}
        initialValues={{
          ownerId: owner.id,
          amount:
            row.currentBalance > 0 ? row.currentBalance : owner.monthlyQuota,
        }}
      />

      <ChargeModal
        isOpen={isChargeOpen}
        ownerId={owner.id}
        condominiumId={row.condominiumId}
        onClose={() => setIsChargeOpen(false)}
        onSubmit={handleAddCharge}
      />

      <DebtCertificateModal
        isOpen={isCertificateOpen}
        ownerId={owner.id}
        ownerName={owner.fullName}
        quotas={quotas}
        charges={charges}
        receipts={receipts}
        onClose={() => setIsCertificateOpen(false)}
        onIssue={(asOfDate) =>
          issueCertificate({
            ownerId: owner.id,
            condominiumId: row.condominiumId,
            asOfDate,
          })
        }
      />

      {isTransferOpen && (
        <TransferModal
          seller={row}
          owners={portfolio.owners}
          units={portfolio.units}
          quotas={quotas}
          charges={charges}
          receipts={receipts}
          onClose={() => setIsTransferOpen(false)}
          onTransfer={handleTransfer}
        />
      )}

      {isAgreementOpen && (
        <AgreementModal
          ownerId={owner.id}
          condominiumId={row.condominiumId}
          quotas={quotas}
          charges={charges}
          receipts={receipts}
          onClose={() => setIsAgreementOpen(false)}
          onCreate={handleCreateAgreement}
        />
      )}

      <ReceiptModal
        receipt={viewingReceipt}
        ownerName={owner.fullName}
        property={row.condominiumName}
        unit={row.unitLabel}
        onClose={() => setViewingReceipt(null)}
      />

      {flash && (
        <Toast
          message={flash.message}
          tone={flash.tone}
          onDismiss={() => setFlash(null)}
        />
      )}
    </div>
  );
}

export default OwnerDetailPage;
