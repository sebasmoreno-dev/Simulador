import type { AccountTransfer, BankAccount, BudgetState, ExpenseEntry, ExternalDeposit, Scenario, IncomeEntry, LoanReceivable, MonthlyRecords } from '@/types/budget';

async function apiRequest<T>(path: string, token: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await fetch(path, { method, headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}), cache: 'no-store' });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || 'No se pudo guardar la información.');
  return result as T;
}

export async function loadWorkspace(token: string) {
  return apiRequest<{ budget: BudgetState | null; accounts: BankAccount[]; expenses: ExpenseEntry[]; scenarios: Scenario[]; incomes: IncomeEntry[]; loans: LoanReceivable[]; periods: MonthlyRecords; transfers: AccountTransfer[]; deposits: ExternalDeposit[] }>('/api/workspace', token);
}

export const saveBudget = (token: string, state: BudgetState) => apiRequest('/api/budget', token, 'PUT', state);
export const saveAccounts = (token: string, accounts: BankAccount[]) => apiRequest('/api/accounts', token, 'PUT', { accounts });
export const registerDebtPayment = (token: string, payment: { accountId: string; amount: number; date: string; sourceAccountId: string | null; expenseId: string | null }) => apiRequest<{ balance: number; sourceBalance: number | null; expenseConcept: string | null }>('/api/debt-payments', token, 'POST', payment);
export const createExpense = (token: string, expense: ExpenseEntry & { accountId: string }) => apiRequest<{ balance: number }>('/api/expenses', token, 'POST', expense);
export const deleteExpense = (token: string, expenseId: string) => apiRequest<{ balance: number | null }>('/api/expenses', token, 'DELETE', { expenseId });
type BalanceChanges = { accounts: { id: string; balance: number }[] };
export const createAccountTransfer = (token: string, transfer: AccountTransfer & { fromAccountId: string; toAccountId: string }) => apiRequest<BalanceChanges>('/api/transfers', token, 'POST', transfer);
export const deleteAccountTransfer = (token: string, transferId: string) => apiRequest<BalanceChanges>('/api/transfers', token, 'DELETE', { transferId });
export const createExternalDeposit = (token: string, deposit: ExternalDeposit & { accountId: string }) => apiRequest<{ balance: number }>('/api/external-deposits', token, 'POST', deposit);
export const deleteExternalDeposit = (token: string, depositId: string) => apiRequest<{ balance: number | null }>('/api/external-deposits', token, 'DELETE', { depositId });
export const saveExpenses = (token: string, expenses: ExpenseEntry[]) => apiRequest('/api/expenses', token, 'PUT', { expenses });
export const saveScenarios = (token: string, scenarios: Scenario[]) => apiRequest('/api/scenarios', token, 'PUT', { scenarios });
export const saveFinancialRecords = (token: string, records: { incomes: IncomeEntry[]; periods: MonthlyRecords }) => apiRequest('/api/financial-records', token, 'PUT', records);
export const createReceivable = (token: string, loan: Omit<LoanReceivable, 'repayments'>) => apiRequest<{ balance: number | null }>('/api/receivables', token, 'POST', loan);
export const repayReceivable = (token: string, loanId: string, amount: number, date: string, destinationAccountId: string | null) => apiRequest<{ balance: number | null }>('/api/receivables', token, 'PATCH', { loanId, amount, date, destinationAccountId });
export const updateReceivableSource = (token: string, loanId: string, sourceAccountId: string | null) => apiRequest<{ accounts: { id: string; balance: number }[] }>('/api/receivables/source', token, 'PUT', { loanId, sourceAccountId });
export const deleteReceivable = (token: string, loanId: string) => apiRequest('/api/receivables', token, 'DELETE', { loanId });
