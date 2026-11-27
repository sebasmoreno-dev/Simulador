import { NextRequest } from 'next/server';
import { getUserClient, isBudgetState, jsonError, readJson, ApiError } from '@/lib/supabase/server';

export async function PUT(request: NextRequest) {
  try {
    const { db, user } = await getUserClient(request);
    const state = await readJson(request);
    if (!isBudgetState(state)) throw new ApiError('El presupuesto enviado no tiene un formato válido.');
    const { error } = await db.from('budgets').upsert({ user_id: user.id, state, updated_at: new Date().toISOString() });
    if (error) throw error;
    return Response.json({ saved: true });
  } catch (error) { return jsonError(error); }
}
