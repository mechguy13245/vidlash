export type CreditPeriod = { planId: string; startsAt: string; endsAt: string };

export type UserAccount = {
  draftOwner: string;
  email: string | null;
  balance: number;
  paid: boolean;
  period: CreditPeriod | null;
  sandbox: boolean;
  creditPackIds?: string[];
  ledger: { id: string; reason: string; delta: number }[];
};

export type UserSnapshot = UserAccount | "guest" | "unavailable" | null;
