-- EV-MUSADE · Ajustes de base de datos para el módulo de expedientes
-- Ejecutar UNA vez, completo, en el SQL Editor de Supabase.
-- Todo va en una transacción: si algo falla, no se aplica nada.
begin;

-- 1. Expedientes: código interno, identificación opcional y estado ---------
create sequence public.expediente_codigo_seq;

alter table public.expedientes
  add column codigo text,
  add column tipo_identificacion text,
  add column identificacion_pendiente boolean not null default false,
  add column fecha_nacimiento_desconocida boolean not null default false,
  add column contacto_emergencia_parentesco text,
  add column estado text not null default 'ACTIVO'
    check (estado in ('ACTIVO', 'CERRADO'));

alter table public.expedientes
  alter column identificacion drop not null,
  alter column fecha_nacimiento drop not null;

-- Completar los expedientes que ya existen (sin generar historial)
alter table public.expedientes disable trigger trg_historial_expediente;

update public.expedientes e
   set codigo = 'MUS-' || to_char(e.creado_en at time zone 'America/Costa_Rica', 'YYYY')
                || '-' || lpad(n.numero::text, 5, '0'),
       identificacion_pendiente = true
  from (select id_expediente, nextval('public.expediente_codigo_seq') as numero
          from (select id_expediente from public.expedientes order by id_expediente) o) n
 where n.id_expediente = e.id_expediente;

alter table public.expedientes enable trigger trg_historial_expediente;

alter table public.expedientes
  alter column codigo set not null,
  add constraint expedientes_codigo_key unique (codigo),
  -- "not valid": se exige a lo nuevo y a lo que se edite, sin borrar datos de prueba
  add constraint expedientes_tipo_identificacion_check check (
    tipo_identificacion in ('CEDULA', 'DIMEX', 'PASAPORTE', 'OTRO', 'SIN_DOCUMENTO')) not valid,
  add constraint expedientes_estado_civil_check check (
    estado_civil in ('SOLTERA', 'CASADA', 'DIVORCIADA', 'VIUDA', 'UNION_LIBRE', 'OTRA')) not valid,
  add constraint expedientes_escolaridad_check check (
    escolaridad in ('SIN_ESCOLARIDAD', 'PRIMARIA_INCOMPLETA', 'PRIMARIA_COMPLETA',
      'SECUNDARIA_INCOMPLETA', 'SECUNDARIA_COMPLETA', 'TECNICA',
      'UNIVERSITARIA_INCOMPLETA', 'UNIVERSITARIA_COMPLETA', 'OTRA', 'NO_INDICA')) not valid,
  add constraint expedientes_vivienda_check check (
    condicion_vivienda in ('PROPIA', 'PRESTADA', 'ALQUILADA')) not valid,
  add constraint expedientes_montos_check check (
    ingreso_salarial_familiar >= 0 and gastos_familiares >= 0) not valid;

-- El código se genera solo y no se puede cambiar
create function public.asignar_codigo_expediente()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.codigo := 'MUS-' || to_char(now() at time zone 'America/Costa_Rica', 'YYYY')
                  || '-' || lpad(nextval('public.expediente_codigo_seq')::text, 5, '0');
  else
    new.codigo := old.codigo;
  end if;
  return new;
end $$;

create trigger trg_codigo_expediente
  before insert or update on public.expedientes
  for each row execute function public.asignar_codigo_expediente();

-- 2. Historial: valor anterior y nuevo ------------------------------------
alter table public.historial_expedientes add column version_nueva jsonb;

create or replace function public.registrar_historial_expediente()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  usuario_actual bigint;
begin
  select id_usuario into usuario_actual
    from public.usuarios where auth_user_id = auth.uid() limit 1;
  usuario_actual := coalesce(usuario_actual, new.actualizado_por);

  new.actualizado_en := now();
  new.actualizado_por := usuario_actual;

  insert into public.historial_expedientes
    (id_expediente, version_anterior, version_nueva, cambiado_por)
  values (old.id_expediente, to_jsonb(old), to_jsonb(new), usuario_actual);

  return new;
end $$;

-- 3. Cierres y reaperturas -------------------------------------------------
create table public.expediente_movimientos (
  id_movimiento bigint generated always as identity primary key,
  id_expediente bigint not null references public.expedientes(id_expediente),
  accion text not null check (accion in ('CIERRE', 'REAPERTURA')),
  fecha date not null,
  motivo text not null check (btrim(motivo) <> ''),
  registrado_por bigint not null references public.usuarios(id_usuario),
  registrado_en timestamptz not null default now()
);

-- 4. Teléfonos y familiares ------------------------------------------------
alter table public.expediente_telefonos
  add column es_principal boolean not null default false,
  add constraint expediente_telefonos_tipo_check check (
    tipo in ('CELULAR', 'CASA', 'TRABAJO', 'OTRO')) not valid;

create unique index expediente_telefono_principal
  on public.expediente_telefonos (id_expediente) where es_principal;

alter table public.expediente_familiares
  add constraint expediente_familiares_valores_check check (
    edad between 0 and 120 and ingreso_salarial >= 0) not valid;

-- 5. Catálogos ---------------------------------------------------------------
alter table public.tipos_violencia add column activo boolean not null default true;
alter table public.grupos_apoyo
  add column estado text not null default 'ABIERTO' check (estado in ('ABIERTO', 'CERRADO'));

-- 6. Intervenciones ----------------------------------------------------------
alter table public.intervenciones
  alter column fecha_intervencion drop default,
  alter column fecha_intervencion type date
    using (fecha_intervencion at time zone 'America/Costa_Rica')::date,
  add column codigo text generated always as ('INT-' || lpad(id_intervencion::text, 6, '0')) stored,
  add column hora_inicio time,
  add column hora_fin time,
  add column id_responsable bigint references public.usuarios(id_usuario),
  add column observaciones text,
  add column actualizado_por bigint references public.usuarios(id_usuario),
  add column actualizado_en timestamptz;

update public.intervenciones set id_responsable = registrado_por;

alter table public.intervenciones
  alter column id_responsable set not null,
  add constraint intervenciones_horas_check check (hora_fin > hora_inicio);

-- 7. Archivos adjuntos ---------------------------------------------------------
create table public.expediente_archivos (
  id_archivo bigint generated always as identity primary key,
  id_expediente bigint not null references public.expedientes(id_expediente),
  nombre_original text not null,
  tipo_mime text not null,
  tamano_bytes bigint not null check (tamano_bytes >= 0),
  ubicacion text not null,
  categoria text,
  descripcion text,
  subido_por bigint not null references public.usuarios(id_usuario),
  subido_en timestamptz not null default now()
);

-- 8. Tablas nuevas: solo accesibles desde el servidor ---------------------------
alter table public.expediente_movimientos enable row level security;
alter table public.expediente_archivos enable row level security;
revoke all on public.expediente_movimientos, public.expediente_archivos from anon, authenticated;
grant all on public.expediente_movimientos, public.expediente_archivos to service_role;
grant usage on sequence public.expediente_codigo_seq to service_role;

commit;
