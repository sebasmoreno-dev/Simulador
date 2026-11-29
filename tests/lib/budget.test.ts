import { describe, expect, it } from 'vitest';
import { calculate, formatCOP, formatNumber, parseAmount } from '@/lib/budget';
import { DEFAULT_STATE } from '@/lib/default-state';
import type { BudgetState } from '@/types/budget';

const state: BudgetState = {
  income: 1000,
  categories: [
    { id: 'home', name: 'Hogar', ruleType: 'essential', color: '#000', icon: 'x', open: true, items: [
      { id: 'rent', name: 'Arriendo', amount: 400, max: 1000 },
      { id: 'water', name: 'Agua', amount: 100, max: 1000 },
    ] },
    { id: 'fun', name: 'Ocio', ruleType: 'lifestyle', color: '#fff', icon: 'y', open: false, items: [
      { id: 'movies', name: 'Cine', amount: 200, max: 1000 },
    ] },
  ],
};

describe('formatCOP', () => {
  it('formatea con separador de miles colombiano', () => {
    expect(formatCOP(1234567)).toBe('$1.234.567');
  });

  it('antepone el signo a los valores negativos', () => {
    expect(formatCOP(-2500)).toBe('-$2.500');
  });

  it('redondea los decimales', () => {
    expect(formatCOP(999.6)).toBe('$1.000');
  });
});

describe('formatNumber', () => {
  it('no muestra valores negativos', () => {
    expect(formatNumber(-500)).toBe('0');
  });

  it('formatea con separador de miles', () => {
    expect(formatNumber(4900000)).toBe('4.900.000');
  });
});

describe('parseAmount', () => {
  it('ignora todo lo que no sea dígito', () => {
    expect(parseAmount('$1.234.567')).toBe(1234567);
  });

  it('devuelve 0 para texto vacío o sin dígitos', () => {
    expect(parseAmount('')).toBe(0);
    expect(parseAmount('abc')).toBe(0);
  });
});

describe('calculate', () => {
  it('suma totales por categoría y por tipo de regla', () => {
    const result = calculate(state);
    expect(result.categories.map(category => category.total)).toEqual([500, 200]);
    expect(result.totalExpenses).toBe(700);
    expect(result.essential).toBe(500);
    expect(result.lifestyle).toBe(200);
  });

  it('calcula el ahorro y los porcentajes sobre el ingreso', () => {
    const result = calculate(state);
    expect(result.savings).toBe(300);
    expect(result.savingsRate).toBe(30);
    expect(result.expensesRatio).toBe(70);
  });

  it('evita dividir por cero cuando no hay ingreso', () => {
    const result = calculate({ ...state, income: 0 });
    expect(result.savings).toBe(-700);
    expect(result.savingsRate).toBe(0);
    expect(result.expensesRatio).toBe(0);
  });

  it('no modifica el estado recibido', () => {
    const snapshot = JSON.stringify(DEFAULT_STATE);
    calculate(DEFAULT_STATE);
    expect(JSON.stringify(DEFAULT_STATE)).toBe(snapshot);
  });
});
