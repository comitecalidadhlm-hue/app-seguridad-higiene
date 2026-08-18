# App Seguridad e Higiene

Primera base del sistema de gestión para consultoras de Seguridad e Higiene.

## Stack gratuito
- Next.js + TypeScript
- Supabase (plan gratuito para inicio)
- Google Sheets mediante Apps Script/webhook

## Incluido en esta primera entrega
- Login con Supabase Auth
- Estructura para perfiles: técnico, dueño, administrador
- Dashboard inicial
- Módulo inicial de clientes
- Base de datos para clientes, establecimientos, trabajos y visitas
- Utilidad preparada para sincronizar datos con Google Sheets

## Puesta en marcha
1. Crear un proyecto gratuito en Supabase.
2. Ejecutar `sql/schema.sql` en el SQL Editor de Supabase.
3. Copiar `.env.example` como `.env.local` y completar las claves.
4. Ejecutar `npm install`.
5. Ejecutar `npm run dev`.

## Próxima etapa
- Alta/edición real de clientes y establecimientos.
- Permisos por rol (RLS).
- Visitas desde celular.
- Actividades, alertas y cobranzas.
- Generación y vista previa de PDF.
- Sincronización completa con Google Sheets.
