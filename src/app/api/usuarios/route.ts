import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

async function verifyAdminCaller(req: Request) {
  const authHeader = req.headers.get('authorization') || '';
  const token = authHeader.replace(/^Bearer\s+/i, '').trim();
  if (!token) return null;

  const userClient = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: userData } = await userClient.auth.getUser(token);
  if (!userData.user) return null;

  const adminClient = createClient(supabaseUrl, supabaseServiceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: perfil } = await adminClient
    .from('perfiles')
    .select('rol')
    .eq('id', userData.user.id)
    .maybeSingle();

  if (perfil?.rol !== 'admin') return null;
  return { userId: userData.user.id, adminClient };
}

export async function POST(req: Request) {
  try {
    if (!supabaseServiceRoleKey) {
      return NextResponse.json(
        { error: 'Falta configurar SUPABASE_SERVICE_ROLE_KEY en .env.local' },
        { status: 500 }
      );
    }

    const caller = await verifyAdminCaller(req);
    if (!caller) {
      return NextResponse.json(
        { error: 'Solo el Administrador del sistema puede crear usuarios.' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { email, password, nombre, rol } = body as {
      email?: string;
      password?: string;
      nombre?: string;
      rol?: 'admin' | 'anotador';
    };

    if (!email || !password || password.length < 6) {
      return NextResponse.json(
        { error: 'Ingresa un correo válido y una contraseña de al menos 6 caracteres.' },
        { status: 400 }
      );
    }

    const finalRol = rol === 'admin' ? 'admin' : 'anotador';

    const { data: created, error: createErr } =
      await caller.adminClient.auth.admin.createUser({
        email: email.trim(),
        password,
        email_confirm: true,
      });

    if (createErr || !created.user) {
      throw createErr || new Error('No se pudo crear el usuario');
    }

    const { error: perfilErr } = await caller.adminClient.from('perfiles').insert({
      id: created.user.id,
      email: email.trim(),
      nombre_completo: (nombre || '').trim(),
      rol: finalRol,
    });

    if (perfilErr) {
      await caller.adminClient.auth.admin.deleteUser(created.user.id);
      throw perfilErr;
    }

    return NextResponse.json({ success: true, id: created.user.id });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error al crear usuario';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(req: Request) {
  try {
    if (!supabaseServiceRoleKey) {
      return NextResponse.json(
        { error: 'Falta configurar SUPABASE_SERVICE_ROLE_KEY en .env.local' },
        { status: 500 }
      );
    }

    const caller = await verifyAdminCaller(req);
    if (!caller) {
      return NextResponse.json(
        { error: 'Solo el Administrador del sistema puede eliminar usuarios.' },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'Falta el id del usuario' }, { status: 400 });
    }
    if (id === caller.userId) {
      return NextResponse.json(
        { error: 'No puedes eliminar tu propio usuario Administrador.' },
        { status: 400 }
      );
    }

    const { error } = await caller.adminClient.auth.admin.deleteUser(id);
    if (error) throw error;

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error al eliminar usuario';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
