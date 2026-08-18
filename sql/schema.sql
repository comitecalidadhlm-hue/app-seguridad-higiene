create type user_role as enum ('tecnico','dueno','administrador');
create type activity_status as enum ('pendiente','activa','finalizada');

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nombre text not null,
  apellido text,
  telefono text,
  role user_role not null default 'tecnico',
  activo boolean not null default true,
  created_at timestamptz not null default now()
);

create table clients (
  id uuid primary key default gen_random_uuid(),
  razon_social text not null,
  nombre_fantasia text,
  cuit text,
  email text,
  telefono text,
  direccion text,
  localidad text,
  provincia text,
  activo boolean not null default true,
  observaciones text,
  created_at timestamptz not null default now(),
  created_by uuid references profiles(id)
);

create table establishments (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  nombre text not null,
  direccion text,
  localidad text,
  provincia text,
  actividad text,
  cantidad_trabajadores integer,
  superficie_m2 numeric,
  observaciones text,
  activo boolean not null default true,
  created_at timestamptz not null default now()
);

create table jobs (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id),
  establishment_id uuid references establishments(id),
  titulo text not null,
  descripcion text,
  fecha_inicio date,
  fecha_objetivo date,
  fecha_finalizacion date,
  estado activity_status not null default 'pendiente',
  tecnico_id uuid references profiles(id),
  importe numeric(14,2),
  observaciones text,
  created_at timestamptz not null default now(),
  created_by uuid references profiles(id)
);

create table visits (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id),
  establishment_id uuid not null references establishments(id),
  job_id uuid references jobs(id),
  tecnico_id uuid not null references profiles(id),
  fecha_programada timestamptz,
  fecha_inicio timestamptz,
  fecha_fin timestamptz,
  motivo text,
  observaciones text,
  cerrada boolean not null default false,
  created_at timestamptz not null default now()
);
