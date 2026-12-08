/** Plain, serialisable DTOs passed from server components to client components. */

export type CompanyDTO = {
  name: string;
  email: string;
  phone: string;
  address: string;
  website: string;
  logo: string;
  currency: string;
  warningDays: number;
  invoicePrefix: string;
  expenseCategories: string[];
};

export type PlanDTO = {
  id: string;
  name: string;
  downloadMbps: number;
  uploadMbps: number;
  dataCapGB: number | null;
  price: number;
  description: string;
  isActive: boolean;
  subscriberCount: number;
};

export type SubscriberDTO = {
  id: string;
  name: string;
  email: string;
  phone: string;
  cnic: string;
  address: string;
  area: string;
  connectionId: string;
  plan: { id: string; name: string; price: number } | null;
  status: "active" | "suspended" | "inactive";
  startDate: string;
  anchorDay: number;
  nextBillingDate: string;
  notes: string;
  balance: number;
  /** Money held in advance, applied automatically to the next invoices. */
  credit: number;
  /** Still owed on one-off charges (hardware, labour). Included in `balance`. */
  chargeBalance: number;
  /** Open charges, so a payment screen can offer them as a destination. */
  openCharges: ChargeDTO[];
  /** Oldest unpaid/partial invoice, so lists can offer "Record payment" directly. */
  openInvoice?: InvoiceDTO | null;
  createdAt: string;
};

export type CreditEntryDTO = {
  id: string;
  amount: number;
  kind: "in" | "applied" | "returned";
  date: string;
  method: string;
  reference: string;
  note: string;
  invoiceNumber: string;
};

export type PaymentDTO = {
  id: string;
  amount: number;
  method: string;
  date: string;
  reference: string;
  note: string;
};

export type InvoiceDTO = {
  id: string;
  number: string;
  subscriber: { id: string; name: string; phone: string } | null;
  planName: string;
  amount: number;
  amountPaid: number;
  balance: number;
  periodStart: string;
  periodEnd: string;
  issueDate: string;
  dueDate: string;
  status: "unpaid" | "partial" | "paid" | "void";
  payments: PaymentDTO[];
  voidReason: string;
};

export type ChargeDTO = {
  id: string;
  subscriber: { id: string; name: string; phone: string } | null;
  title: string;
  note: string;
  amount: number;
  amountPaid: number;
  balance: number;
  date: string;
  status: "unpaid" | "partial" | "paid" | "void";
  payments: PaymentDTO[];
  costAmount: number;
  voidReason: string;
  createdAt: string;
};

export type ExpenseDTO = {
  id: string;
  title: string;
  category: string;
  amount: number;
  date: string;
  vendor: string;
  paymentMethod: string;
  note: string;
};

export type CategoryDTO = {
  name: string;
  expenseCount: number;
  total: number;
  lastUsed: string | null;
};

export type AdminDTO = {
  id: string;
  name: string;
  email: string;
  avatar: string;
  lastLoginAt: string | null;
  createdAt: string;
};

export type Paginated<T> = {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  pages: number;
};

export type MonthPoint = {
  month: string; // YYYY-MM
  billed: number;
  collected: number;
  expenses: number;
  /** Collected on one-off customer charges (hardware, labour). */
  charges: number;
  profit: number;
};
