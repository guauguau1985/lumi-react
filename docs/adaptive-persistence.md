# Persistencia adaptativa: diseño y requisitos antes de activar
Estado: propuesta técnica; no autoriza aplicar migraciones en producción.

## Datos mínimos
Una instantánea versionada por cuenta del estudiante: estimación y número de observaciones por habilidad, racha de errores, fecha e intervalo de repaso. No guardar en este módulo nombres, correos, respuestas textuales, ni identificadores de dispositivos. El estado sigue siendo información personal educativa cuando se asocia a una cuenta.

## Hallazgos de revisión
- La migración 20260730025453_lumi_family_release.sql contiene enlaces familiares automáticos basados en correo declarado y políticas de actualización del propio perfil. No se ha verificado si esas reglas siguen vigentes ni si demuestran autorización real del apoderado.
- useLearningProfile carga por device_id y permite habilitar el perfil. No utilizar su flag local ni la presencia de un perfil como prueba suficiente de autorización.
- La sesión experimental debe seguir sin almacenamiento persistente hasta verificar autorización, revocación y separación entre cuentas.

## Diseño propuesto
- Tabla privada de instantáneas con user_id único (FK auth.users, borrado en cascada), versión de esquema, revisión para concurrencia y estado JSONB limitado en tamaño.
- RLS con auth.uid() y autorización parental explícita comprobada en servidor. Sin acceso anónimo, sin escritura directa del cliente a los registros de autorización.
- Un apoderado verificado debe autorizar mediante flujo separado; revisar el enlace familiar existente antes de reutilizarlo. No habilitar lectura parental por mera coincidencia de correo.
- API con control de revisión, rechazo de sobreescrituras obsoletas y validación de esquema y límites en servidor. El codec cliente no sustituye estas comprobaciones.
- Revocación impide nuevas escrituras y lecturas del estado; eliminación del perfil incluye instantáneas. Definir plazo de conservación y mecanismo de eliminación verificable.
- El modo sin autorización mantiene práctica efímera y comunica que el calendario no se conserva.
- No usar service-role en cliente. No enviar el estado al tutor IA sin propósito y autorización definidos.
- Avisos inicialmente dentro de la app; no activar notificaciones externas todavía.

## Criterios de aceptación
1. Con autorización verificada, restaurar el mismo dominio y fecha de repaso después de cerrar sesión y volver a ingresar.
2. Sin autorización o con autorización revocada, negar acceso persistente.
3. Cuenta A no puede leer ni alterar datos de cuenta B; cuenta anónima tampoco.
4. Cambio de cuenta limpia inmediatamente el estado de interfaz.
5. Una escritura obsoleta no sobrescribe un estado posterior.
6. Solicitud de eliminación borra instantáneas y no permite recrearlas sin nueva autorización.
7. Estados inválidos o versiones desconocidas generan error explícito; no sobreescribir con estado vacío.
8. Verificar lo anterior en entorno separado con cuentas ficticias, antes de publicar o recibir datos de menores.
