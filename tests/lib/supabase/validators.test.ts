import { describe, expect, it } from 'vitest';
import { isAccountList, isAccountTransferInput, isBudgetState, isDebtPayment, isExpenseInput, isExpenseList, isExternalDepositInput, isFinancialRecords, isReceivableRepayment, isReceivableSourceChange, isScenarios } from '@/lib/supabase/server';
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

describe('isDebtPayment', () => {
  const payment = { accountId: 'debt-1', amount: 50000, date: '2026-11-29', sourceAccountId: 'cash-1', expenseId: null };

  it('acepta un abono con o sin cuenta de origen', () => {
    expect(isDebtPayment(payment)).toBe(true);
    expect(isDebtPayment({ ...payment, sourceAccountId: null })).toBe(true);
  });

  it('acepta registrar o no el gasto del abono', () => {
    expect(isDebtPayment({ ...payment, expenseId: 'expense-1' })).toBe(true);
    expect(isDebtPayment({ ...payment, expenseId: '' })).toBe(false);
    expect(isDebtPayment({ ...payment, expenseId: undefined })).toBe(false);
  });

  it('rechaza que la deuda se pague desde sí misma', () => {
    expect(isDebtPayment({ ...payment, sourceAccountId: 'debt-1' })).toBe(false);
  });

  it('rechaza montos no positivos, fechas inválidas y cuentas vacías', () => {
    expect(isDebtPayment({ ...payment, amount: 0 })).toBe(false);
    expect(isDebtPayment({ ...payment, date: '2026/11/29' })).toBe(false);
    expect(isDebtPayment({ ...payment, sourceAccountId: '' })).toBe(false);
    expect(isDebtPayment({ ...payment, sourceAccountId: undefined })).toBe(false);
  });
});

describe('isReceivableRepayment', () => {
  const repayment = { loanId: 'loan-1', amount: 20000, date: '2026-11-29', destinationAccountId: 'cash-1' };

  it('acepta una devolución con o sin cuenta de destino', () => {
    expect(isReceivableRepayment(repayment)).toBe(true);
    expect(isReceivableRepayment({ ...repayment, destinationAccountId: null })).toBe(true);
  });

  it('rechaza datos incompletos o inválidos', () => {
    expect(isReceivableRepayment({ ...repayment, loanId: '' })).toBe(false);
    expect(isReceivableRepayment({ ...repayment, amount: 10.5 })).toBe(false);
    expect(isReceivableRepayment({ ...repayment, destinationAccountId: undefined })).toBe(false);
  });
});

describe('isReceivableSourceChange', () => {
  it('acepta una cuenta nueva o quitar la cuenta', () => {
    expect(isReceivableSourceChange({ loanId: 'loan-1', sourceAccountId: 'cash-1' })).toBe(true);
    expect(isReceivableSourceChange({ loanId: 'loan-1', sourceAccountId: null })).toBe(true);
  });

  it('rechaza préstamos o cuentas inválidos', () => {
    expect(isReceivableSourceChange({ loanId: 'loan-1' })).toBe(false);
    expect(isReceivableSourceChange({ loanId: 1, sourceAccountId: null })).toBe(false);
    expect(isReceivableSourceChange(null)).toBe(false);
  });
});

describe('isExpenseInput', () => {
  const expense = { id: 'expense-1', date: '2026-11-29', amount: 45000, concept: 'Mercado', categoryId: 'hogar', itemId: 'mercado', accountId: 'cash-1' };

  it('acepta un gasto con cuenta de pago', () => {
    expect(isExpenseInput(expense)).toBe(true);
  });

  it('rechaza un gasto sin cuenta de pago', () => {
    expect(isExpenseInput({ ...expense, accountId: null })).toBe(false);
    expect(isExpenseInput({ ...expense, accountId: '' })).toBe(false);
    expect(isExpenseInput({ ...expense, accountId: undefined })).toBe(false);
  });

  it('rechaza montos en cero, negativos o con decimales', () => {
    expect(isExpenseInput({ ...expense, amount: 0 })).toBe(false);
    expect(isExpenseInput({ ...expense, amount: -100 })).toBe(false);
    expect(isExpenseInput({ ...expense, amount: 100.5 })).toBe(false);
  });

  it('rechaza fechas, conceptos y rubros inválidos', () => {
    expect(isExpenseInput({ ...expense, date: '29/11/2026' })).toBe(false);
    expect(isExpenseInput({ ...expense, concept: '   ' })).toBe(false);
    expect(isExpenseInput({ ...expense, concept: 'x'.repeat(101) })).toBe(false);
    expect(isExpenseInput({ ...expense, categoryId: '' })).toBe(false);
    expect(isExpenseInput(null)).toBe(false);
  });
});

describe('isAccountTransferInput', () => {
  const transfer = { id: 'transfer-1', date: '2026-11-29', amount: 200000, concept: 'Retiro en cajero', fromAccountId: 'bank-1', toAccountId: 'cash-1' };

  it('acepta una transferencia con o sin concepto', () => {
    expect(isAccountTransferInput(transfer)).toBe(true);
    expect(isAccountTransferInput({ ...transfer, concept: '' })).toBe(true);
  });

  it('rechaza transferir a la misma cuenta', () => {
    expect(isAccountTransferInput({ ...transfer, toAccountId: 'bank-1' })).toBe(false);
  });

  it('rechaza cuentas vacías o ausentes', () => {
    expect(isAccountTransferInput({ ...transfer, fromAccountId: '' })).toBe(false);
    expect(isAccountTransferInput({ ...transfer, toAccountId: null })).toBe(false);
  });

  it('rechaza montos en cero, negativos o con decimales', () => {
    expect(isAccountTransferInput({ ...transfer, amount: 0 })).toBe(false);
    expect(isAccountTransferInput({ ...transfer, amount: -1 })).toBe(false);
    expect(isAccountTransferInput({ ...transfer, amount: 1000.5 })).toBe(false);
  });

  it('rechaza fechas y conceptos inválidos', () => {
    expect(isAccountTransferInput({ ...transfer, date: '2026-11' })).toBe(false);
    expect(isAccountTransferInput({ ...transfer, concept: 'x'.repeat(101) })).toBe(false);
    expect(isAccountTransferInput({ ...transfer, concept: undefined })).toBe(false);
    expect(isAccountTransferInput(null)).toBe(false);
  });
});

describe('isExternalDepositInput', () => {
  const deposit = { id: 'deposit-1', date: '2026-11-30', amount: 350000, concept: 'Pago de factura', payer: 'Ana', accountId: 'bank-1' };

  it('accepts a deposit with or without payer and concept', () => {
    expect(isExternalDepositInput(deposit)).toBe(true);
    expect(isExternalDepositInput({ ...deposit, payer: '', concept: '' })).toBe(true);
  });

  it('rejects zero, negative, or fractional amounts', () => {
    expect(isExternalDepositInput({ ...deposit, amount: 0 })).toBe(false);
    expect(isExternalDepositInput({ ...deposit, amount: -1 })).toBe(false);
    expect(isExternalDepositInput({ ...deposit, amount: 1000.5 })).toBe(false);
    expect(isExternalDepositInput({ ...deposit, amount: Number.MAX_SAFE_INTEGER + 1 })).toBe(false);
  });

  it('rejects a missing or empty account', () => {
    expect(isExternalDepositInput({ ...deposit, accountId: '' })).toBe(false);
    expect(isExternalDepositInput({ ...deposit, accountId: null })).toBe(false);
  });

  it('rejects invalid dates, texts that are too long, and missing fields', () => {
    expect(isExternalDepositInput({ ...deposit, date: '30/11/2026' })).toBe(false);
    expect(isExternalDepositInput({ ...deposit, concept: 'x'.repeat(101) })).toBe(false);
    expect(isExternalDepositInput({ ...deposit, payer: 'x'.repeat(81) })).toBe(false);
    expect(isExternalDepositInput({ ...deposit, payer: undefined })).toBe(false);
    expect(isExternalDepositInput({ ...deposit, id: '' })).toBe(false);
    expect(isExternalDepositInput(null)).toBe(false);
  });
});
