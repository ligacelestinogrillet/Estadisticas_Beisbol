import type { Metadata } from 'next';
import './globals.css';
import { AuthProvider } from '@/context/AuthContext';
import { Navbar } from '@/components/Navbar';
import { isSupabaseConfigured } from '@/lib/supabase';

export const metadata: Metadata = {
  title: 'Estadísticas Béisbol Menor | Criollitos de Venezuela',
  description: 'Control de estadísticas ofensivas, pitcheo, líderes y tabla de posición por categoría.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        <AuthProvider>
          <Navbar />
          {!isSupabaseConfigured && (
            <div className="bg-amber-50 border-b border-amber-200 px-4 py-2.5 text-center text-xs text-amber-900">
              <strong>Falta configurar Supabase:</strong> copia <code>.env.example</code> a{' '}
              <code>.env.local</code> con la URL y Anon Key de tu proyecto y ejecuta{' '}
              <code>supabase/schema.sql</code>.
            </div>
          )}
          <main className="mx-auto max-w-7xl px-4 py-6">{children}</main>
        </AuthProvider>
      </body>
    </html>
  );
}
