# Estadísticas Béisbol Menor — Criollitos de Venezuela

Aplicación web en **Next.js + TypeScript + Tailwind CSS + Supabase** para llevar el control de estadísticas de las 7 categorías de Criollitos de Venezuela:

1. PreParatorio Primer Nivel (PrePre)
2. PreParatorio Segundo Nivel (PreParatorio)
3. PreInfantil
4. Infantil
5. PreJunior
6. Junior
7. Juvenil

## Configuración con tu cuenta de Supabase

1. En [Supabase](https://supabase.com/dashboard), crea un **nuevo proyecto** dentro de tu cuenta.
2. Ve a **SQL Editor**, copia el contenido de `supabase/schema.sql` y ejecútalo.
   - Esto crea las tablas `categorias` (ya precargada con las 7 categorías), `torneos`, `equipos`, `jugadores`, `juegos` y `estadisticas_juego`, además de las políticas RLS (lectura pública para padres/entrenadores, escritura solo para anotadores autenticados).
3. Ve a **Authentication -> Users** y crea el usuario (correo y contraseña) para el anotador o administrador.
4. En la raíz de este proyecto, copia `.env.example` a `.env.local` y coloca la `Project URL` y `anon public key` de **Project Settings -> API**:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://tu-proyecto.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=tu-anon-key
   ```
5. Inicia la aplicación en desarrollo:
   ```bash
   npm run dev
   ```
