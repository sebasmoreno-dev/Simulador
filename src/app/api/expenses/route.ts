import { NextRequest } from 'next/server';
import { getUserClient, isExpenseList, jsonError, readJson, ApiError } from '@/lib/supabase/server';

export async function PUT(request: NextRequest) {
  try {
    const { db } = await getUserClient(request);
    const body = await readJson(request);
    if (!body || !isExpenseList(body.expenses)) throw new ApiError('La lista de gastos no es válida.');
    const { error } = await db.rpc('replace_expenses', { items: body.expenses.map((entry: { id: string; date: string; amount: number; concept: string; categoryId: string; itemId: string }) => ({ id: entry.id, date: entry.date, amount: entry.amount, concept: entry.concept.trim(), category_id: entry.categoryId, item_id: entry.itemId })) });
    if (error) throw error;
    return Response.json({ saved: true });
  } catch (error) { return jsonError(error); }
}
