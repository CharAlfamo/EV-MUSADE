# Plan de trabajo EV-MUSADE

Basado en la especificación funcional y en el código del repositorio (revisado el 3 de diciembre de 2026). La etapa de limpieza se hizo en la rama `limpieza-musade`; las secciones 1 a 3 describen el estado anterior. Incluye la comparación con la estructura actual de Supabase.

## 1. Punto de partida

**Ya sirve o está encaminado**
- Inicio de sesión, registro de invitados y recuperación de contraseña (falta cambiar la marca).
- Menú y diseño general.
- Calendario mensual del dashboard (sin citas ni eventos todavía).
- API de usuarios, creación de usuarios y bitácora, que ya usan `ADMINISTRADORA`.
- API inicial de expedientes (listar los últimos 50 y crear con cuatro campos). Solo permite `ADMINISTRADORA`.

**Falta o está mal**
- El menú apunta a `/expedientes`, pero la página no existe. Tampoco existe `/portal-citas`.
- Varias rutas de API no verifican la sesión y `proxy.ts` deja pasar todo `/api`.
- `proxy.ts` aún consulta morosidad y el resumen de colaboradores.
- Firebase apunta al proyecto anterior (`sandia-con-chile`).
- El correo del código de verificación sale de `noreply@thegreatestdev.org`. Confirmar si ese dominio se va a usar.

## 2. Qué se elimina

| Función | Archivos |
|---|---|
| Colaboradores | `app/(panel)/colaboradores`, `components/colaboradores`, `api/colaboradores`, `api/colaborador`, `api/admin/colaboradores`, `lib/colaboradorDeactivation.ts` |
| Tareas y entregables | `app/(panel)/tareas`, `app/tareasporhacer`, `api/admin/tareas`, `api/entregables`, `api/admin/google-drive-task-folders` |
| Premios y chilli points | `app/(panel)/premios`, `api/rewards`, `api/admin/premios`, `api/admin/chilli-points`, `lib/chilli-points.ts`, `RewardsSection.tsx` |
| Cursos | `api/cursos`, `api/admin/cursos` |
| Organizaciones y planes | `api/admin/organizaciones`, `api/admin/asignar-plan-organizacion`, `api/admin/planes-contenido`, `api/admin/servicios`, `api/admin/usuarios/[id]/organizaciones`, `api/admin/google-drive-org-folders`, `PlanesEntregablesSection.tsx` |
| Facturas y morosidad | `app/morosidad`, `api/mis-facturas`, `api/estado-cuenta`, `api/pago-info`, `api/admin/pagos`, `factura-template.ts`, `rejection-alert-template.ts` |
| Salud mental del personal | `api/bienestar`, `SaludMentalModal.tsx` |
| Dashboard anterior | Todo en `app/(panel)/dashboard` menos `page.tsx`, y `api/admin/dashboard` |
| Reportes anteriores | `api/reportes` |
| Archivos del Drive anterior | `app/(panel)/archivos`, `api/google-drive/*`, `folders.ts`, `createTaskFolderStructure.ts`, `count-entregables.ts` |
| Notificaciones push | `lib/firebase`, `api/fcm`, `firebase-messaging-sw.js` (la especificación no las pide) |
| Otros | `DatabaseSection.tsx`, `HostingSection.tsx`, documentos viejos en `docs/` |

**Google Drive:** también se quitan `lib/google-drive/auth.ts` y `api/oauth2`. No tenían control de acceso y usaban una tabla que no existe; se harán de nuevo en la etapa de documentos.

Antes de borrar cada bloque se revisan sus referencias. Después se quitan las dependencias que queden sin uso.

## 3. Qué se adapta

- `proxy.ts`: dejar solo sesión y cambio obligatorio de contraseña.
- Una sola función de permisos para todas las rutas, en lugar de repetir `requireAdmin`.
- `configuracion`: quitar integraciones y sistema del proyecto anterior.
- `signup` y `api/registro`: se conservan; ya crean la cuenta `USUARIO_INVITADO` para pedir citas.
- `change-password`: actualiza columnas que no existen (`must_change_password`, `temp_password_hash`).
- Código por correo: ningún flujo lleva a `verify-email-mfa` y falta la tabla `mfa_email_codes`. Decidir si se activa o se quita.
- Correos, colores y textos: cambiar la marca Sandía Shake por Musade.

### Permisos propuestos

| Módulo | Administradora | Personal Adm. | Psicología | Contabilidad | Visitante |
|---|---|---|---|---|---|
| Expedientes, documentos, intervenciones | Sí | Sí | Sí | No | No |
| Gestión de citas | Sí | Sí | Por confirmar | No | Solo solicitar |
| Grupos, tipos de violencia, eventos | Sí | Por confirmar | Por confirmar | No | No |
| Estadísticas | Sí | Por confirmar | Por confirmar | Por confirmar | No |
| Contabilidad y pagos | Sí | Con autorización | No | Sí | No |
| Usuarios y bitácora | Sí | No | No | No | No |

## 4. Base de datos

**Ya existen**
- Usuarios y bitácora: `usuarios`, `bitacora_acciones`.
- Expedientes: `expedientes`, `historial_expedientes`, `expediente_telefonos`, `expediente_familiares`, `intervenciones`.
- Catálogos: `tipos_violencia`, `expediente_tipos_violencia`, `grupos_apoyo`, `expediente_grupos_apoyo`.
- Citas: `citas`, `pagos_citas`, `disponibilidad_profesionales`, `excepciones_disponibilidad`, `configuracion_citas`, `notificaciones_citas`, `configuracion_google_calendar`.

**Falta agregar**
- En `expedientes`: estado, fecha de cierre y motivo de cierre.
- En `grupos_apoyo`: estado para cerrar el grupo.
- `expediente_archivos`: nombre, tipo, tamaño, referencia en Drive, quién lo subió y cuándo.
- `eventos`.
- Tablas de pagos a trabajadores (`pagos_citas` es solo para los adelantos de citas).
- Almacenamiento seguro de la conexión con Google (el código usa `google_drive_connection`, que no existe).

**Conviene corregir**
- `citas`: impedir traslapes del mismo profesional entre citas activas, y exigir 60 minutos.
- `disponibilidad_profesionales` y `excepciones_disponibilidad`: exigir que el fin sea posterior al inicio.
- `usuarios.temp_password`: es de tipo texto, pero el código guarda verdadero o falso. El texto "false" cuenta como verdadero en JavaScript; pasarlo a `boolean`.
- `pagos_citas.comprobante_url`: guardar la ruta de un archivo privado, no un enlace público.

**Por revisar:** políticas RLS y triggers. El esquema compartido no los muestra, así que no se sabe si el historial se genera solo.

## 5. Etapas

1. **Preparación:** confirmar que las variables de entorno apunten solo a cuentas de Musade y respaldar la base. Trabajar en una rama aparte.
2. **Limpieza:** eliminar lo anterior. Meta: compila y se puede iniciar sesión.
3. **Seguridad y roles:** permisos en menú, páginas, API y base de datos.
4. **Expedientes:** listado, formulario por apartados, consulta, cierre, historial y tipos de violencia.
5. **Intervenciones y grupos de apoyo.**
6. **Citas:** disponibilidad, portal público, comprobante SINPE, confirmación y Google Calendar.
7. **Eventos y calendario del dashboard.**
8. **Documentos en Google Drive.**
9. **Estadísticas.**
10. **Contabilidad:** cuando Musade defina sus procesos.

La bitácora se va conectando en cada etapa. El orden de las etapas 4 a 10 puede cambiar según la fecha de entrega.

## 6. Pendientes por confirmar

**Con vos**
1. ¿Se mantiene la verificación por código al correo?
2. El plan asume que el visitante crea una cuenta para pedir citas, como ya está en la base y en el registro. ¿Es correcto?

**Con Musade**

3. ¿Cuándo se exige el comprobante SINPE y qué datos llena quien solicita la cita?
4. ¿Una solicitud pendiente aparta el horario? La base prevé un plazo de 1440 minutos para el adelanto; confirmar el plazo y el monto.
5. ¿Qué horarios tiene cada profesional y quién los administra? ¿Los avisos van solo por correo, o también por SMS o WhatsApp?
6. ¿Psicología ve todos los expedientes o solo los asignados?
7. ¿Cómo se identifica a una persona sin cédula (menor o extranjera)?
8. ¿El número de participantes de un grupo se escribe o se calcula?
9. ¿Qué campos lleva un evento?
10. ¿Cómo se pagan los trabajadores?
11. ¿Qué cantones forman la "zona de Occidente"?

## 7. Cuidados

- Son datos muy sensibles. Usar solo datos ficticios al desarrollar y confirmar con Musade el consentimiento y manejo de datos según la Ley 8968 de Costa Rica.
- Los archivos de Drive no deben compartirse con enlaces públicos; se descargan por una ruta que verifique permisos.
