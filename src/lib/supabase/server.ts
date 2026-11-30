import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import type { NextRequest } from 'next/server';

export class ApiError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}

export async function getUserClient(request: NextRequest): Promise<{ db: SupabaseClient; user: User }> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new ApiError('Falta configurar Supabase en el servidor.', 503);

  const token = request.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) throw new ApiError('Inicia sesión para continuar.', 401);

  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: `Bearer ${token}` } } });
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) throw new ApiError('La sesión no es válida o venció.', 401);
  return { db, user: data.user };
}

export function jsonError(error: unknown) {
  const apiError = error instanceof ApiError ? error : new ApiError('No fue posible completar la solicitud.', 500);
  return Response.json({ error: apiError.message }, { status: apiError.status });
}

export async function readJson(request: NextRequest) {
  try { return await request.json(); }
  catch { throw new ApiError('El cuerpo de la solicitud debe ser JSON válido.'); }
}

export function isBudgetState(value: unknown): value is { income: number; categories: unknown[] } {
  if (!value || typeof value !== 'object') return false;
  const state = value as { income?: unknown; categories?: unknown };
  return Number.isSafeInteger(state.income) && Number(state.income) >= 0 && Array.isArray(state.categories) && state.categories.every(category => {
    if (!category || typeof category !== 'object') return false;
    const row = category as { id?: unknown; name?: unknown; ruleType?: unknown; color?: unknown; icon?: unknown; open?: unknown; items?: unknown };
    return typeof row.id === 'string' && typeof row.name === 'string' && (row.ruleType === 'essential' || row.ruleType === 'lifestyle') && typeof row.color === 'string' && typeof row.icon === 'string' && typeof row.open === 'boolean' && Array.isArray(row.items) && row.items.every(item => {
      if (!item || typeof item !== 'object') return false;
      const budgetItem = item as { id?: unknown; name?: unknown; amount?: unknown; max?: unknown };
      return typeof budgetItem.id === 'string' && typeof budgetItem.name === 'string' && Number.isSafeInteger(budgetItem.amount) && Number(budgetItem.amount) >= 0 && Number.isSafeInteger(budgetItem.max) && Number(budgetItem.max) >= 0;
    });
  });
}

export function isAccountList(value: unknown): value is Array<{ id: string; name: string; balance: number; account_type: 'liquidez' | 'activo_no_liquido' | 'pasivo' | 'terceros' }> {
  return Array.isArray(value) && value.every(row => row && typeof row.id === 'string' && typeof row.name === 'string' && row.name.trim().length > 0 && row.name.length <= 40 && Number.isSafeInteger(row.balance) && row.balance >= 0 && ['liquidez', 'activo_no_liquido', 'pasivo', 'terceros'].includes(row.account_type));
}

export function isExpenseList(value: unknown): value is Array<{ id: string; date: string; amount: number; concept: string; categoryId: string; itemId: string }> {
  return Array.isArray(value) && value.every(row => row && typeof row.id === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(row.date) && Number.isSafeInteger(row.amount) && row.amount > 0 && typeof row.concept === 'string' && row.concept.trim().length > 0 && row.concept.length <= 100 && typeof row.categoryId === 'string' && typeof row.itemId === 'string');
}

const isIsoDate = (value: unknown): value is string => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);

function isIncomeEntry(value: unknown) {
  if (!value || typeof value !== 'object') return false;
  const row = value as { id?: unknown; date?: unknown; amount?: unknown; concept?: unknown; kind?: unknown; destination?: unknown };
  return typeof row.id === 'string'
    && isIsoDate(row.date)
    && Number.isSafeInteger(row.amount) && Number(row.amount) > 0
    && typeof row.concept === 'string' && row.concept.trim().length > 0 && row.concept.length <= 100
    && (row.kind === 'ordinary' || row.kind === 'extraordinary')
    && typeof row.destination === 'string' && row.destination.length <= 100;
}

function isMonthlyRecord(value: unknown) {
  if (!value || typeof value !== 'object') return false;
  const row = value as { openingBalance?: unknown; closed?: unknown };
  return Number.isSafeInteger(row.openingBalance) && Number(row.openingBalance) >= 0 && typeof row.closed === 'boolean';
}

// Ingresos (máximo 5000) y períodos mensuales indexados por 'YYYY-MM'.
export function isFinancialRecords(value: unknown): value is { incomes: unknown[]; periods: Record<string, unknown> } {
  if (!value || typeof value !== 'object') return false;
  const body = value as { incomes?: unknown; periods?: unknown };
  return Array.isArray(body.incomes) && body.incomes.length <= 5000 && body.incomes.every(isIncomeEntry)
    && !!body.periods && typeof body.periods === 'object' && !Array.isArray(body.periods)
    && Object.entries(body.periods).every(([key, period]) => /^\d{4}-(0[1-9]|1[0-2])$/.test(key) && isMonthlyRecord(period));
}

// Una cuenta opcional se envía como id (texto no vacío) o null.
const isOptionalAccountId = (value: unknown): value is string | null => value === null || (typeof value === 'string' && value.length > 0);
const isPositiveAmount = (value: unknown): value is number => Number.isSafeInteger(value) && Number(value) > 0;

export function isDebtPayment(value: unknown): value is { accountId: string; amount: number; date: string; sourceAccountId: string | null; expenseId: string | null } {
  if (!value || typeof value !== 'object') return false;
  const body = value as { accountId?: unknown; amount?: unknown; date?: unknown; sourceAccountId?: unknown; expenseId?: unknown };
  return typeof body.accountId === 'string' && body.accountId.length > 0
    && isPositiveAmount(body.amount)
    && isIsoDate(body.date)
    && isOptionalAccountId(body.sourceAccountId)
    && body.sourceAccountId !== body.accountId
    && isOptionalAccountId(body.expenseId);
}

// Transferencia nueva entre dos cuentas distintas (la base de datos exige que sean de liquidez).
export function isAccountTransferInput(value: unknown): value is { id: string; date: string; amount: number; concept: string; fromAccountId: string; toAccountId: string } {
  if (!value || typeof value !== 'object') return false;
  const body = value as { id?: unknown; date?: unknown; amount?: unknown; concept?: unknown; fromAccountId?: unknown; toAccountId?: unknown };
  return typeof body.id === 'string' && body.id.length > 0
    && isIsoDate(body.date)
    && isPositiveAmount(body.amount)
    && typeof body.concept === 'string' && body.concept.length <= 100
    && typeof body.fromAccountId === 'string' && body.fromAccountId.length > 0
    && typeof body.toAccountId === 'string' && body.toAccountId.length > 0
    && body.fromAccountId !== body.toAccountId;
}

// Deposit from an outside person. The database only accepts liquidez or terceros accounts.
export function isExternalDepositInput(value: unknown): value is { id: string; date: string; amount: number; concept: string; payer: string; accountId: string } {
  if (!value || typeof value !== 'object') return false;
  const body = value as { id?: unknown; date?: unknown; amount?: unknown; concept?: unknown; payer?: unknown; accountId?: unknown };
  return typeof body.id === 'string' && body.id.length > 0
    && isIsoDate(body.date)
    && isPositiveAmount(body.amount)
    && typeof body.concept === 'string' && body.concept.length <= 100
    && typeof body.payer === 'string' && body.payer.length <= 80
    && typeof body.accountId === 'string' && body.accountId.length > 0;
}

// Gasto nuevo: siempre sale de una cuenta (la base de datos exige que sea de liquidez).
export function isExpenseInput(value: unknown): value is { id: string; date: string; amount: number; concept: string; categoryId: string; itemId: string; accountId: string } {
  if (!value || typeof value !== 'object') return false;
  const body = value as { id?: unknown; date?: unknown; amount?: unknown; concept?: unknown; categoryId?: unknown; itemId?: unknown; accountId?: unknown };
  return typeof body.id === 'string' && body.id.length > 0
    && isIsoDate(body.date)
    && isPositiveAmount(body.amount)
    && typeof body.concept === 'string' && body.concept.trim().length > 0 && body.concept.length <= 100
    && typeof body.categoryId === 'string' && body.categoryId.length > 0
    && typeof body.itemId === 'string' && body.itemId.length > 0
    && typeof body.accountId === 'string' && body.accountId.length > 0;
}

export function isReceivableRepayment(value: unknown): value is { loanId: string; amount: number; date: string; destinationAccountId: string | null } {
  if (!value || typeof value !== 'object') return false;
  const body = value as { loanId?: unknown; amount?: unknown; date?: unknown; destinationAccountId?: unknown };
  return typeof body.loanId === 'string' && body.loanId.length > 0
    && isPositiveAmount(body.amount)
    && isIsoDate(body.date)
    && isOptionalAccountId(body.destinationAccountId);
}

export function isReceivableSourceChange(value: unknown): value is { loanId: string; sourceAccountId: string | null } {
  if (!value || typeof value !== 'object') return false;
  const body = value as { loanId?: unknown; sourceAccountId?: unknown };
  return typeof body.loanId === 'string' && body.loanId.length > 0 && isOptionalAccountId(body.sourceAccountId);
}

export function isScenarios(value: unknown): value is unknown[] {
  return Array.isArray(value) && value.length === 3 && value.every(row => row === null || (row && typeof row === 'object' && typeof (row as { name?: unknown }).name === 'string' && ((row as { name: string }).name.length <= 28) && typeof (row as { savedAt?: unknown }).savedAt === 'string' && isBudgetState((row as { state?: unknown }).state)));
}
