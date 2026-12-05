import { describe, expect, it } from "vitest";
import type { Owner, Unit } from "@/types";
import type { Portfolio } from "@/lib/portfolio/types";
import { EMPTY_COLLECTIONS } from "./types";
import {
  bankMatchReasonMessageKey,
  bankMatchToPayment,
  bankTxnId,
  detectBankStatementFormat,
  guessBankCsvColumnMap,
  matchBankTransactions,
  parseBankCsv,
  parseBankCsvHeader,
  parseCamt053,
  parseMt940,
  withBankMatchOwner,
} from "./bank-statement";

const owners: Owner[] = [
  {
    id: "o1",
    fullName: "Ana Sofia Martins",
    taxId: "111",
    contacts: { phone: "", email: "a@x.com", mailingAddress: null },
    monthlyQuota: 100,
    documents: [],
    entryDate: "2020-01-01",
    exitDate: null,
  },
  {
    id: "o2",
    fullName: "João Pedro Fernandes",
    taxId: "222",
    contacts: { phone: "", email: "j@x.com", mailingAddress: null },
    monthlyQuota: 90,
    documents: [],
    entryDate: "2020-01-01",
    exitDate: null,
  },
];

const units: Unit[] = [
  {
    id: "u1",
    condominiumId: "c1",
    label: "A-101",
    floor: "1",
    permillage: 50,
    type: "apartment",
    areaSqm: 80,
    occupancies: [{ ownerId: "o1", role: "owner" }],
  },
  {
    id: "u2",
    condominiumId: "c1",
    label: "B-205",
    floor: "2",
    permillage: 40,
    type: "apartment",
    areaSqm: 70,
    occupancies: [{ ownerId: "o2", role: "owner" }],
  },
];

const portfolio = {
  organization: null,
  condominiums: [
    {
      id: "c1",
      name: "Condo Test",
      totalPermillage: 1000,
      commonAreas: [],
    },
  ],
  units,
  owners,
  onboardingStep: "complete",
} as unknown as Portfolio;

function stateWithQuotas() {
  return {
    ...EMPTY_COLLECTIONS,
    quotas: [
      {
        id: "q1",
        ownerId: "o1",
        monthYear: "2026-01",
        amount: 85.5,
        status: "overdue" as const,
        paymentDate: null,
        paidAmount: 0,
      },
      {
        id: "q2",
        ownerId: "o2",
        monthYear: "2026-01",
        amount: 90,
        status: "pending" as const,
        paymentDate: null,
        paidAmount: 0,
      },
    ],
  };
}

const SAMPLE_MT940 = `
:20:STARTUMSE
:25:PT50003506511234567890172
:28C:1/1
:60F:C260115EUR1000,00
:61:2601150115C85,50NTRFNONREF//INV001
:86:QUOTA JANEIRO ANA SOFIA MARTINS A-101
:61:2601160116D50,00NTRF
:86:PAGAMENTO FORNECEDOR
:61:2601170117C90,00NTRF
:86:TRANSFERENCIA JOAO PEDRO FERNANDES B-205
:62F:C260117EUR1125,50
`.trim();

const SAMPLE_CAMT053 = `<?xml version="1.0" encoding="UTF-8"?>
<Document xmlns="urn:iso:std:iso:20022:tech:xsd:camt.053.001.02">
  <BkToCstmrStmt>
    <Stmt>
      <Id>2026-017</Id>
      <Ntry>
        <Amt Ccy="EUR">85.50</Amt>
        <CdtDbtInd>CRDT</CdtDbtInd>
        <Sts>BOOK</Sts>
        <BookgDt><Dt>2026-01-15</Dt></BookgDt>
        <ValDt><Dt>2026-01-15</Dt></ValDt>
        <NtryRef>NTRY001</NtryRef>
        <NtryDtls>
          <TxDtls>
            <Refs><EndToEndId>INV001</EndToEndId></Refs>
            <RltdPties><Dbtr><Nm>Ana Sofia Martins</Nm></Dbtr>
              <DbtrAcct><Id><IBAN>PT500001</IBAN></Id></DbtrAcct>
            </RltdPties>
            <RmtInf><Ustrd>QUOTA JANEIRO A-101</Ustrd></RmtInf>
          </TxDtls>
        </NtryDtls>
      </Ntry>
      <Ntry>
        <Amt Ccy="EUR">50.00</Amt>
        <CdtDbtInd>DBIT</CdtDbtInd>
        <BookgDt><Dt>2026-01-16</Dt></BookgDt>
        <ValDt><Dt>2026-01-16</Dt></ValDt>
        <NtryDtls><TxDtls><RmtInf><Ustrd>FORNECEDOR</Ustrd></RmtInf></TxDtls></NtryDtls>
      </Ntry>
      <Ntry>
        <Amt Ccy="EUR">90.00</Amt>
        <CdtDbtInd>CRDT</CdtDbtInd>
        <BookgDt><Dt>2026-01-17</Dt></BookgDt>
        <ValDt><Dt>2026-01-17</Dt></ValDt>
        <NtryDtls>
          <TxDtls>
            <RltdPties><Dbtr><Nm>Joao Pedro Fernandes</Nm></Dbtr></RltdPties>
            <RmtInf><Ustrd>TRANSFERENCIA B-205</Ustrd></RmtInf>
          </TxDtls>
        </NtryDtls>
      </Ntry>
    </Stmt>
  </BkToCstmrStmt>
</Document>`;

describe("detectBankStatementFormat", () => {
  it("detects MT940", () => {
    expect(detectBankStatementFormat(SAMPLE_MT940)).toBe("mt940");
    expect(detectBankStatementFormat(":20:FOO\n:25:PT50")).toBe("mt940");
  });

  it("detects CAMT.053", () => {
    expect(detectBankStatementFormat(SAMPLE_CAMT053)).toBe("camt053");
  });

  it("detects CSV", () => {
    expect(detectBankStatementFormat("Data;Valor;Descricao\n01/01/2026;10;x")).toBe(
      "csv",
    );
  });
});

describe("parseCamt053", () => {
  it("parses credit entries and skips debits", () => {
    const txns = parseCamt053(SAMPLE_CAMT053);
    expect(txns).toHaveLength(2);
    expect(txns[0]?.amount).toBe(85.5);
    expect(txns[0]?.date).toBe("2026-01-15");
    expect(txns[0]?.description).toContain("Ana Sofia");
    expect(txns[0]?.counterpartyIban).toBe("PT500001");
    expect(txns[1]?.amount).toBe(90);
    expect(txns[1]?.description).toContain("Joao Pedro");
  });
});

describe("parseMt940", () => {
  it("parses credit lines and skips debits", () => {
    const txns = parseMt940(SAMPLE_MT940);
    expect(txns).toHaveLength(2);
    expect(txns[0]?.amount).toBe(85.5);
    expect(txns[0]?.date).toBe("2026-01-15");
    expect(txns[0]?.description).toContain("ANA SOFIA");
    expect(txns[1]?.amount).toBe(90);
    expect(txns[1]?.description).toContain("JOAO");
  });
});

describe("parseBankCsv", () => {
  it("parses semicolon CSV with column map", () => {
    const csv = [
      "Data;Montante;Descrição;IBAN",
      "15/01/2026;85,50;Quota Ana A-101;PT500001",
      "16/01/2026;-20,00;Debito;PT500002",
      "17/01/2026;90,00;João B-205;PT500003",
    ].join("\n");
    const { headers } = parseBankCsvHeader(csv);
    const guess = guessBankCsvColumnMap(headers);
    expect(guess.date).toBe(0);
    expect(guess.amount).toBe(1);
    expect(guess.description).toBe(2);

    const txns = parseBankCsv(csv, {
      date: 0,
      amount: 1,
      description: 2,
      iban: 3,
    });
    expect(txns).toHaveLength(2);
    expect(txns[0]?.amount).toBe(85.5);
    expect(txns[0]?.counterpartyIban).toBe("PT500001");
  });
});

describe("matchBankTransactions", () => {
  it("marks strong match for unique amount + name", () => {
    const txns = parseMt940(SAMPLE_MT940);
    const matches = matchBankTransactions(txns, portfolio, stateWithQuotas());
    expect(matches[0]?.confidence).toBe("strong");
    expect(matches[0]?.ownerId).toBe("o1");
    expect(matches[1]?.confidence).toBe("strong");
    expect(matches[1]?.ownerId).toBe("o2");
  });

  it("returns none when no amount matches", () => {
    const matches = matchBankTransactions(
      [
        {
          id: "x",
          date: "2026-01-01",
          amount: 12.34,
          description: "Unknown",
          raw: "",
        },
      ],
      portfolio,
      stateWithQuotas(),
    );
    expect(matches[0]?.confidence).toBe("none");
  });

  it("skips already imported txn ids", () => {
    const txns = parseMt940(SAMPLE_MT940);
    const state = {
      ...stateWithQuotas(),
      receipts: [
        {
          id: "r1",
          ownerId: "o1",
          condominiumId: "c1",
          kind: "receipt" as const,
          status: "issued" as const,
          date: "2026-01-15",
          amount: 85.5,
          paymentMethod: "Bank Transfer",
          notes: `Bank:${txns[0]!.id}`,
          year: 2026,
          sequence: 1,
          number: "RCP-2026-0001",
          quotaId: "q1",
          allocations: [],
        },
      ],
    };
    const matches = matchBankTransactions(txns, portfolio, state);
    expect(matches[0]?.confidence).toBe("none");
    expect(matches[0]?.reason).toBe("alreadyImported");
  });

  it("builds stable ids", () => {
    const a = bankTxnId({
      date: "2026-01-01",
      amount: 10,
      description: "X",
      reference: "R1",
    });
    const b = bankTxnId({
      date: "2026-01-01",
      amount: 10,
      description: "X",
      reference: "R1",
    });
    expect(a).toBe(b);
  });

  it("marks weak when amount is shared by two owners", () => {
    const state = {
      ...EMPTY_COLLECTIONS,
      quotas: [
        {
          id: "q1",
          ownerId: "o1",
          monthYear: "2026-01",
          amount: 100,
          status: "overdue" as const,
          paymentDate: null,
          paidAmount: 0,
        },
        {
          id: "q2",
          ownerId: "o2",
          monthYear: "2026-01",
          amount: 100,
          status: "pending" as const,
          paymentDate: null,
          paidAmount: 0,
        },
      ],
    };
    const matches = matchBankTransactions(
      [
        {
          id: "amb",
          date: "2026-01-20",
          amount: 100,
          description: "TRANSFERENCIA SEM NOME",
          raw: "",
        },
      ],
      portfolio,
      state,
    );
    expect(matches[0]?.confidence).toBe("weak");
    expect(matches[0]?.reason).toBe("ambiguousAmount");
  });
});

describe("withBankMatchOwner / bankMatchToPayment", () => {
  it("recomputes FIFO allocations when owner changes", () => {
    const state = stateWithQuotas();
    const match = {
      txn: {
        id: "t1",
        date: "2026-01-20",
        amount: 85.5,
        description: "xfer",
        reference: "REF1",
        raw: "",
      },
      confidence: "weak" as const,
      ownerId: "o2",
      reason: "ambiguousAmount",
      allocations: [],
    };
    const next = withBankMatchOwner(match, "o1", state);
    expect(next.ownerId).toBe("o1");
    expect(next.allocations?.length).toBeGreaterThan(0);
    expect(next.allocations?.[0]?.quotaId).toBe("q1");

    const payment = bankMatchToPayment(next, "o1", state);
    expect(payment.ownerId).toBe("o1");
    expect(payment.notes).toBe("Bank:REF1");
    expect(payment.allocations?.length).toBeGreaterThan(0);
  });

  it("maps reason codes to i18n keys", () => {
    expect(bankMatchReasonMessageKey("ambiguousAmount")).toBe(
      "ambiguousAmount",
    );
    expect(
      bankMatchReasonMessageKey("exactAmount+nameInDescription"),
    ).toBe("exactAmountName");
    expect(bankMatchReasonMessageKey("unknown")).toBeNull();
  });
});
