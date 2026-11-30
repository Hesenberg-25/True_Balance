const LOCAL_API_BASE_URL =
  typeof window === 'undefined'
    ? 'http://localhost:8000'
    : `http://${window.location.hostname}:8000`;

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ||
  (process.env.NODE_ENV === 'production' ? '' : LOCAL_API_BASE_URL);

export const CATEGORIES = ["Food", "Transport", "Household", "Education", "Health", "Utilities", "Other"] as const;
export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

export type Category = typeof CATEGORIES[number];
export type Month = typeof MONTHS[number];

async function apiFetch(input: RequestInfo | URL, init?: RequestInit) {
  return fetch(input, { ...init, credentials: 'include' });
}

export async function getCurrentUser(): Promise<{ email: string }> {
  const res = await apiFetch(`${API_BASE_URL}/api/auth/me`);
  if (!res.ok) throw new Error('Not authenticated');
  return res.json();
}

export async function login(email: string, password: string, remember: boolean) {
  const formData = new FormData();
  formData.append('email', email);
  formData.append('password', password);
  formData.append('remember', String(remember));
  const res = await apiFetch(`${API_BASE_URL}/api/auth/login`, { method: 'POST', body: formData });
  if (!res.ok) throw new Error((await res.json()).detail || 'Unable to sign in');
  return res.json();
}

export async function signup(email: string, password: string, remember: boolean) {
  const formData = new FormData();
  formData.append('email', email);
  formData.append('password', password);
  formData.append('remember', String(remember));
  const res = await apiFetch(`${API_BASE_URL}/api/auth/signup`, { method: 'POST', body: formData });
  if (!res.ok) throw new Error((await res.json()).detail || 'Unable to create account');
  return res.json();
}

export async function resetPassword(email: string, password = '', confirmPassword = '', otp = '') {
  const formData = new FormData();
  formData.append('email', email);
  formData.append('password', password);
  formData.append('confirm_password', confirmPassword);
  if (otp) formData.append('otp', otp);
  const res = await apiFetch(`${API_BASE_URL}/api/auth/reset-password`, { method: 'POST', body: formData });
  if (!res.ok) throw new Error((await res.json()).detail || 'Unable to reset password');
  return res.json();
}

export async function logout() {
  const res = await apiFetch(`${API_BASE_URL}/api/auth/logout`, { method: 'POST' });
  if (!res.ok) throw new Error('Unable to sign out. Please try again.');
}

export interface Expense {
  Date: string;
  Month: string;
  Category: string;
  Amount: number;
  Id: string;
  Notes: string;
}

export interface Receivable {
  id: number;
  person: string;
  date: string;
  month: string;
  category: Category;
  amount: number;
  is_paid: boolean;
  notes: string;
}

export interface BudgetCheck {
  month: string;
  budget_limit: number;
  actual_expense: number;
  remaining_balance: number;
  status_code: 'under' | 'over' | 'exact';
  message: string;
}

export interface SimpleInterestResult {
  interest_earned: number;
  total_maturity_amount: number;
}

export interface CompoundInterestResult {
  interest_earned: number;
  total_maturity_amount: number;
}

export interface AmortizationScheduleItem {
  month: number;
  emi: number;
  principal_paid: number;
  interest_paid: number;
  remaining_principal: number;
}

export interface LoanAmortizationResult {
  monthly_emi: number;
  total_amount_payable: number;
  total_interest_payable: number;
  schedule: AmortizationScheduleItem[];
}

export interface TaxationResult {
  base_tax: number;
  surcharge: number;
  cess_health_education: number;
  total_tax_payable: number;
  breakdown_slabs: { slab: string; tax: number }[];
}

export interface SIPResult {
  total_invested: number;
  maturity_value: number;
  wealth_gained: number;
}

// Expense APIs
export async function addExpense(category: Category, amount: number, expenseDate: string, notes: string) {
  const formData = new FormData();
  formData.append('category_name', category);
  formData.append('amount', amount.toString());
  formData.append('expense_date', expenseDate);
  formData.append('notes', notes);
  
  const res = await apiFetch(`${API_BASE_URL}/api/expenses`, {
    method: 'POST',
    body: formData,
  });
  if (!res.ok) throw new Error('Failed to add expense');
  return res.json();
}

export async function updateExpense(expenseId: string, category: Category, amount: number, expenseDate: string, notes: string) {
  const formData = new FormData();
  formData.append('category_name', category);
  formData.append('amount', amount.toString());
  formData.append('expense_date', expenseDate);
  formData.append('notes', notes);

  const res = await apiFetch(`${API_BASE_URL}/api/expenses/${expenseId}`, {
    method: 'PUT',
    body: formData,
  });
  if (!res.ok) throw new Error('Failed to update expense');
  return res.json();
}

export async function getAllExpenses(): Promise<Expense[]> {
  const res = await apiFetch(`${API_BASE_URL}/api/expenses`);
  if (!res.ok) throw new Error('Failed to fetch expenses');
  const expenses = await res.json();

  return expenses.map((expense: {
    id: number;
    date: string;
    month: string;
    category: string;
    amount: number;
    notes: string | null;
  }) => ({
    Id: String(expense.id),
    Date: expense.date,
    Month: expense.month,
    Category: expense.category,
    Amount: Number(expense.amount),
    Notes: expense.notes || "",
  }));
}

export async function deleteExpense(expenseId: string) {
  const res = await apiFetch(`${API_BASE_URL}/api/expenses/${expenseId}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error('Failed to delete expense');
  return res.json();
}

export async function getExpensesByCategory(category: Category) {
  const res = await apiFetch(`${API_BASE_URL}/api/expenses/category/${category}`);
  if (!res.ok) throw new Error('Failed to fetch category expenses');
  return res.json();
}

// Receivables APIs
export async function getReceivablePeople(): Promise<string[]> {
  const res = await apiFetch(`${API_BASE_URL}/api/receivables/people`);
  if (!res.ok) throw new Error('Failed to fetch people');
  const people: { name: string }[] = await res.json();
  return people.map(({ name }) => name);
}

export async function getReceivables(): Promise<Receivable[]> {
  const res = await apiFetch(`${API_BASE_URL}/api/receivables`);
  if (!res.ok) throw new Error('Failed to fetch receivables');
  return res.json();
}

async function submitReceivable(
  url: string,
  method: 'POST' | 'PUT',
  person: string,
  category: Category,
  amount: number,
  receivableDate: string,
  notes: string,
) {
  const formData = new FormData();
  formData.append('person', person);
  formData.append('category_name', category);
  formData.append('amount', amount.toString());
  formData.append('expense_date', receivableDate);
  formData.append('notes', notes);
  const res = await apiFetch(url, { method, body: formData });
  if (!res.ok) {
    const body = await res.json();
    throw new Error(body.detail || 'Failed to save receivable');
  }
  return res.json();
}

export async function addReceivable(
  person: string,
  category: Category,
  amount: number,
  receivableDate: string,
  notes: string,
) {
  return submitReceivable(
    `${API_BASE_URL}/api/receivables`,
    'POST',
    person,
    category,
    amount,
    receivableDate,
    notes,
  );
}

export async function updateReceivable(
  receivableId: number,
  person: string,
  category: Category,
  amount: number,
  receivableDate: string,
  notes: string,
) {
  return submitReceivable(
    `${API_BASE_URL}/api/receivables/${receivableId}`,
    'PUT',
    person,
    category,
    amount,
    receivableDate,
    notes,
  );
}

export async function markReceivablePaid(receivableId: number) {
  const res = await apiFetch(`${API_BASE_URL}/api/receivables/${receivableId}/mark-paid`, {
    method: 'POST',
  });
  if (!res.ok) throw new Error('Failed to mark receivable as paid');
  return res.json();
}

export async function deleteReceivable(receivableId: number) {
  const res = await apiFetch(`${API_BASE_URL}/api/receivables/${receivableId}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error('Failed to delete receivable');
  return res.json();
}

// Budget APIs
export async function setBudget(monthIndex: number, budget: number) {
  const formData = new FormData();
  formData.append('month_idx', monthIndex.toString());
  formData.append('budget', budget.toString());
  
  const res = await apiFetch(`${API_BASE_URL}/api/budgets`, {
    method: 'POST',
    body: formData,
  });
  if (!res.ok) throw new Error('Failed to set budget');
  return res.json();
}

export async function checkBudget(month: Month): Promise<BudgetCheck> {
  const res = await apiFetch(`${API_BASE_URL}/api/budgets/check/${month}`);
  if (!res.ok) throw new Error('Failed to check budget');
  return res.json();
}

// Calculator APIs
export async function calculateSimpleInterest(principal: number, rate: number, years: number): Promise<SimpleInterestResult> {
  const formData = new FormData();
  formData.append('principal', principal.toString());
  formData.append('rate', rate.toString());
  formData.append('years', years.toString());
  
  const res = await fetch(`${API_BASE_URL}/api/calculator/simple-interest`, {
    method: 'POST',
    body: formData,
  });
  if (!res.ok) throw new Error('Failed to calculate');
  return res.json();
}

export async function calculateCompoundInterest(principal: number, rate: number, years: number, frequency: number): Promise<CompoundInterestResult> {
  const formData = new FormData();
  formData.append('principal', principal.toString());
  formData.append('rate', rate.toString());
  formData.append('years', years.toString());
  formData.append('frequency', frequency.toString());
  
  const res = await fetch(`${API_BASE_URL}/api/calculator/compound-interest`, {
    method: 'POST',
    body: formData,
  });
  if (!res.ok) throw new Error('Failed to calculate');
  return res.json();
}

export async function calculateLoanAmortization(principal: number, rate: number, months: number): Promise<LoanAmortizationResult> {
  const formData = new FormData();
  formData.append('principal', principal.toString());
  formData.append('rate', rate.toString());
  formData.append('months_len', months.toString());
  
  const res = await fetch(`${API_BASE_URL}/api/calculator/loan-amortization`, {
    method: 'POST',
    body: formData,
  });
  if (!res.ok) throw new Error('Failed to calculate');
  return res.json();
}

export async function calculateTaxation(income: number): Promise<TaxationResult> {
  const formData = new FormData();
  formData.append('income', income.toString());
  
  const res = await fetch(`${API_BASE_URL}/api/calculator/taxation`, {
    method: 'POST',
    body: formData,
  });
  if (!res.ok) throw new Error('Failed to calculate');
  return res.json();
}

export async function calculateSIP(monthlyAmount: number, annualRate: number, years: number): Promise<SIPResult> {
  const formData = new FormData();
  formData.append('principal_monthly', monthlyAmount.toString());
  formData.append('annual_rate', annualRate.toString());
  formData.append('years', years.toString());
  
  const res = await fetch(`${API_BASE_URL}/api/calculator/sip`, {
    method: 'POST',
    body: formData,
  });
  if (!res.ok) throw new Error('Failed to calculate');
  return res.json();
}
