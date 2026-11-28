import type { BankAccount, BudgetState, ExpenseEntry, Scenario, IncomeEntry, LoanReceivable, MonthlyRecords } from '@/types/budget';

async function apiRequest<T>(path: string, token: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await fetch(path, { method, headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}), cache: 'no-store' });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || 'No se pudo guardar la información.');
  return result as T;
}

export async function loadWorkspace(token: string) {
  return apiRequest<{ budget: BudgetState | null; accounts: BankAccount[]; expenses: ExpenseEntry[]; scenarios: Scenario[]; incomes: IncomeEntry[]; loans: LoanReceivable[]; periods: MonthlyRecords }>('/api/workspace', token);
}

export const saveBudget = (token: string, state: BudgetState) => apiRequest('/api/budget', token, 'PUT', state);
export const saveAccounts = (token: string, accounts: BankAccount[]) => apiRequest('/api/accounts', token, 'PUT', { accounts });
export const saveExpenses = (token: string, expenses: ExpenseEntry[]) => apiRequest('/api/expenses', token, 'PUT', { expenses });
export const saveScenarios = (token: string, scenarios: Scenario[]) => apiRequest('/api/scenarios', token, 'PUT', { scenarios });
export const saveFinancialRecords = (token: string, records: { incomes: IncomeEntry[]; loans: LoanReceivable[]; periods: MonthlyRecords }) => apiRequest('/api/financial-records', token, 'PUT', records);
