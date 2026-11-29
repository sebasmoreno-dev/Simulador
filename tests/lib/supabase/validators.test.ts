import { describe, expect, it } from 'vitest';
import { isAccountList, isBudgetState, isExpenseList, isFinancialRecords, isScenarios } from '@/lib/supabase/server';
import { DEFAULT_STATE } from '@/lib/default-state';

describe('isBudgetState', () => {
  it('acepta el estado por defecto', () => {
    expect(isBudgetState(DEFAULT_STATE)).toBe(true);
  });

  it('rechaza valores que no son objetos', () => {
    expect(isBudgetState(null)).toBe(false);
    expect(isBudgetState('budget')).toBe(false);
  });

  it('rechaza ingresos negativos o con decimales', () => {
    expect(isBudgetState({ ...DEFAULT_STATE, income: -1 })).toBe(false);
    expect(isBudgetState({ ...DEFAULT_STATE, income: 10.5 })).toBe(false);
  });

  it('rechaza un tipo de regla desconocido', () => {
    const category = { ...DEFAULT_STATE.categories[0], ruleType: 'other' };
    expect(isBudgetState({ ...DEFAULT_STATE, categories: [category] })).toBe(false);
  });

  it('rechaza ítems con montos inválidos', () => {
    const category = { ...DEFAULT_STATE.categories[0], items: [{ id: 'a', name: 'A', amount: -5, max: 10 }] };
    expect(isBudgetState({ ...DEFAULT_STATE, categories: [category] })).toBe(false);
  });
});

describe('isAccountList', () => {
  const account = { id: 'acc-1', name: 'Ahorros', balance: 1000, account_type: 'liquidez' };

  it('acepta una lista válida y una lista vacía', () => {
    expect(isAccountList([account])).toBe(true);
    expect(isAccountList([])).toBe(true);
  });

  it('rechaza nombres vacíos o de más de 40 caracteres', () => {
    expect(isAccountList([{ ...account, name: '   ' }])).toBe(false);
    expect(isAccountList([{ ...account, name: 'x'.repeat(41) }])).toBe(false);
  });

  it('rechaza saldos negativos y tipos de cuenta desconocidos', () => {
    expect(isAccountList([{ ...account, balance: -1 }])).toBe(false);
    expect(isAccountList([{ ...account, account_type: 'corriente' }])).toBe(false);
  });

  it('rechaza valores que no son arreglos', () => {
    expect(isAccountList(account)).toBe(false);
  });
});

describe('isExpenseList', () => {
  const expense = { id: 'e-1', date: '2026-11-29', amount: 25000, concept: 'Mercado', categoryId: 'cat', itemId: 'item' };

  it('acepta un gasto válido', () => {
    expect(isExpenseList([expense])).toBe(true);
  });

  it('rechaza fechas con formato distinto a YYYY-MM-DD', () => {
    expect(isExpenseList([{ ...expense, date: '29/11/2026' }])).toBe(false);
  });

  it('rechaza montos en cero y conceptos vacíos o muy largos', () => {
    expect(isExpenseList([{ ...expense, amount: 0 }])).toBe(false);
    expect(isExpenseList([{ ...expense, concept: ' ' }])).toBe(false);
    expect(isExpenseList([{ ...expense, concept: 'x'.repeat(101) }])).toBe(false);
  });
});

describe('isScenarios', () => {
  const scenario = { name: 'Plan A', savedAt: '2026-11-29T10:00:00.000Z', state: DEFAULT_STATE };

  it('acepta exactamente tres espacios, vacíos o con escenario', () => {
    expect(isScenarios([null, null, null])).toBe(true);
    expect(isScenarios([scenario, null, scenario])).toBe(true);
  });

  it('rechaza una cantidad de espacios distinta de tres', () => {
    expect(isScenarios([null, null])).toBe(false);
    expect(isScenarios([null, null, null, null])).toBe(false);
  });

  it('rechaza nombres de más de 28 caracteres o estados inválidos', () => {
    expect(isScenarios([{ ...scenario, name: 'x'.repeat(29) }, null, null])).toBe(false);
    expect(isScenarios([{ ...scenario, state: { income: -1, categories: [] } }, null, null])).toBe(false);
  });
});

describe('isFinancialRecords', () => {
  const income = { id: 'i-1', date: '2026-11-15', amount: 4900000, concept: 'Salario', kind: 'ordinary', destination: 'acc-1' };
  const records = { incomes: [income], periods: { '2026-11': { openingBalance: 100000, closed: false } } };

  it('acepta ingresos y períodos válidos, incluidos vacíos', () => {
    expect(isFinancialRecords(records)).toBe(true);
    expect(isFinancialRecords({ incomes: [], periods: {} })).toBe(true);
  });

  it('rechaza cuerpos sin ingresos o sin períodos', () => {
    expect(isFinancialRecords(null)).toBe(false);
    expect(isFinancialRecords({ periods: {} })).toBe(false);
    expect(isFinancialRecords({ incomes: [] })).toBe(false);
    expect(isFinancialRecords({ incomes: [], periods: [] })).toBe(false);
  });

  it('rechaza ingresos con tipo, monto o concepto inválidos', () => {
    expect(isFinancialRecords({ ...records, incomes: [{ ...income, kind: 'bonus' }] })).toBe(false);
    expect(isFinancialRecords({ ...records, incomes: [{ ...income, amount: 0 }] })).toBe(false);
    expect(isFinancialRecords({ ...records, incomes: [{ ...income, concept: '  ' }] })).toBe(false);
  });

  it('rechaza más de 5000 ingresos', () => {
    expect(isFinancialRecords({ ...records, incomes: Array.from({ length: 5001 }, () => income) })).toBe(false);
  });

  it('rechaza claves de mes inválidas y saldos iniciales negativos', () => {
    expect(isFinancialRecords({ ...records, periods: { '2026-13': { openingBalance: 0, closed: false } } })).toBe(false);
    expect(isFinancialRecords({ ...records, periods: { '2026-11': { openingBalance: -1, closed: false } } })).toBe(false);
  });
});
