-- Tabla de códigos de verificación. Solo el servidor (service_role) la usa:
-- RLS activo y sin políticas para que nadie pueda leer códigos desde el navegador.
create table if not exists public.mfa_email_codes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  code varchar(6) not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used boolean not null default false,
  attempts int not null default 0
);

create index if not exists idx_mfa_codes_user
  on public.mfa_email_codes (user_id, used, expires_at);

alter table public.mfa_email_codes enable row level security;
revoke all on public.mfa_email_codes from anon, authenticated;
