import { NextRequest } from 'next/server';
import { getUserClient, isScenarios, jsonError, readJson, ApiError } from '@/lib/supabase/server';

export async function PUT(request: NextRequest) {
  try {
    const { db, user } = await getUserClient(request);
    const body = await readJson(request);
    if (!body || !isScenarios(body.scenarios)) throw new ApiError('Los escenarios enviados no tienen un formato válido.');
    const { error } = await db.from('scenarios').upsert({ user_id: user.id, slots: body.scenarios, updated_at: new Date().toISOString() });
    if (error) throw error;
    return Response.json({ saved: true });
  } catch (error) { return jsonError(error); }
}
