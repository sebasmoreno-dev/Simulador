export type BudgetItem = { id: string; name: string; amount: number; max: number };
export type Category = { id: string; name: string; ruleType: 'essential' | 'lifestyle'; color: string; icon: string; open: boolean; items: BudgetItem[] };
export type BudgetState = { income: number; categories: Category[] };
export type Scenario = { name: string; savedAt: string; state: BudgetState } | null;
export type ExpenseEntry = { id: string; date: string; amount: number; concept: string; categoryId: string; itemId: string };
export type BankAccount = { id: string; name: string; balance: number };
