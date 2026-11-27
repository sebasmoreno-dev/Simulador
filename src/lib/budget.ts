import type { BudgetState } from '@/types/budget';

export const STORAGE_KEY = 'simulador_presupuesto_cop_v1';
export const SCENARIOS_KEY = 'simulador_presupuesto_escenarios_v1';
export const THEME_KEY = 'simulador_presupuesto_theme_v1';
export const formatCOP = (value: number) => `${value < 0 ? '-$' : '$'}${Math.round(Math.abs(value)).toLocaleString('es-CO')}`;
export const formatNumber = (value: number) => Math.max(0, Math.round(value)).toLocaleString('es-CO');
export const parseAmount = (value: string) => Number(value.replace(/\D/g, '')) || 0;
export function calculate(state: BudgetState) {
  const categories = state.categories.map(category => ({ ...category, total: category.items.reduce((sum, item) => sum + Number(item.amount || 0), 0) }));
  const totalExpenses = categories.reduce((sum, category) => sum + category.total, 0);
  const essential = categories.filter(c => c.ruleType === 'essential').reduce((sum, c) => sum + c.total, 0);
  const lifestyle = totalExpenses - essential;
  const savings = state.income - totalExpenses;
  return { categories, totalExpenses, essential, lifestyle, savings, savingsRate: state.income ? savings / state.income * 100 : 0, expensesRatio: state.income ? totalExpenses / state.income * 100 : 0 };
}
