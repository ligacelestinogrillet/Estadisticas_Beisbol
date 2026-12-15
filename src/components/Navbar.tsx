'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BarChart3,
  Award,
  Users,
  ClipboardList,
  FileBarChart2,
  Settings,
  UserCog,
  LogIn,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

const publicAndAnotadorItems = [
  { href: '/', label: 'Estadísticas', icon: BarChart3 },
  { href: '/lideres', label: 'Líderes', icon: Award },
  { href: '/juegos', label: 'Cargar Juego', icon: ClipboardList },
  { href: '/reportes', label: 'Reportes', icon: FileBarChart2 },
];

const adminOnlyItems = [
  { href: '/equipos', label: 'Equipos y Roster', icon: Users },
  { href: '/configuracion', label: 'Categorías', icon: Settings },
  { href: '/usuarios', label: 'Usuarios', icon: UserCog },
];

export function Navbar() {
  const pathname = usePathname();
  const { isScorekeeper, isAdmin, user, nombreCompleto, signOut } = useAuth();

  const visibleItems = isAdmin
    ? [...publicAndAnotadorItems, ...adminOnlyItems]
    : publicAndAnotadorItems;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-700 text-white font-bold shadow-sm">
            ⚾
          </div>
          <div>
            <div className="text-sm font-bold leading-tight text-slate-900">
              Estadísticas Béisbol Menor
            </div>
            <div className="text-xs text-slate-500">Criollitos de Venezuela</div>
          </div>
        </Link>

        <nav className="flex flex-wrap items-center gap-1">
          {visibleItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                  active
                    ? 'bg-blue-700 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          {isScorekeeper ? (
            <div className="flex items-center gap-2">
              <span
                className={`hidden sm:inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium border ${
                  isAdmin
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                {isAdmin ? 'Admin' : 'Anotador'}:{' '}
                {(nombreCompleto || user?.email || '').split('@')[0]}
              </span>
              <button
                onClick={signOut}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                <LogOut className="h-3.5 w-3.5" />
                Salir
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
            >
              <LogIn className="h-3.5 w-3.5" />
              Iniciar Sesión
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
