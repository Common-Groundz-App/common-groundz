// Caller checks for functions that read with the service role.
//
// These functions bypass row-level security, so who may run them has to be
// decided here, in code, before any data is read.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

export type CallerCheck =
  | { ok: true; userId: string | null; isService: boolean }
  | { ok: false; status: 401 | 403 | 500; error: string };

/**
 * Allows an admin (signed-in user with the `admin` role) or another backend
 * function presenting the service role key. Everyone else is refused.
 */
export async function requireAdminOrService(req: Request): Promise<CallerCheck> {
  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';

  const authHeader = req.headers.get('Authorization') ?? '';
  const token = authHeader.replace(/^Bearer\s+/i, '').trim();
  if (!token) return { ok: false, status: 401, error: 'Authorization header required' };

  if (serviceKey && token === serviceKey) {
    return { ok: true, userId: null, isService: true };
  }

  const options = { auth: { autoRefreshToken: false, persistSession: false } };
  const authClient = createClient(supabaseUrl, anonKey, options);
  const { data, error: authError } = await authClient.auth.getUser(token);
  const user = data?.user;
  if (authError || !user) return { ok: false, status: 401, error: 'Invalid authentication' };

  const admin = createClient(supabaseUrl, serviceKey, options);
  const { data: roleRows, error: roleError } = await admin
    .from('user_roles')
    .select('role')
    .eq('user_id', user.id)
    .eq('role', 'admin')
    .limit(1);
  if (roleError) return { ok: false, status: 500, error: 'Failed to verify admin status' };
  if (!roleRows || roleRows.length === 0) {
    return { ok: false, status: 403, error: 'Admin access required' };
  }

  return { ok: true, userId: user.id, isService: false };
}

/** True when the caller presents the service role key (another backend function). */
export function isServiceCaller(req: Request): boolean {
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '').trim();
  return serviceKey !== '' && token === serviceKey;
}

/**
 * Allows a signed-in user acting on their own account, an admin, or another
 * backend function presenting the service role key. A signed-in user naming
 * someone else's account is refused.
 */
export async function requireSelfAdminOrService(
  req: Request,
  targetUserId: string,
): Promise<CallerCheck> {
  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';

  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '').trim();
  if (!token) return { ok: false, status: 401, error: 'Authorization header required' };
  if (isServiceCaller(req)) return { ok: true, userId: null, isService: true };

  const options = { auth: { autoRefreshToken: false, persistSession: false } };
  const authClient = createClient(supabaseUrl, anonKey, options);
  const { data, error: authError } = await authClient.auth.getUser(token);
  const user = data?.user;
  if (authError || !user) return { ok: false, status: 401, error: 'Invalid authentication' };

  if (user.id === targetUserId) return { ok: true, userId: user.id, isService: false };

  const admin = createClient(supabaseUrl, serviceKey, options);
  const { data: roleRows, error: roleError } = await admin
    .from('user_roles')
    .select('role')
    .eq('user_id', user.id)
    .eq('role', 'admin')
    .limit(1);
  if (roleError) return { ok: false, status: 500, error: 'Failed to verify admin status' };
  if (!roleRows || roleRows.length === 0) {
    return { ok: false, status: 403, error: 'Not allowed for another account' };
  }
  return { ok: true, userId: user.id, isService: false };
}
