# Respuesta a incidentes

[English (referencia)](../incident-response.md) · **Español**

Si las versiones difieren, prevalece el texto en inglés. Los pasos legales (a quién notificar y cuándo)
los decide el propietario con el responsable de protección de datos del municipio y el abogado; este
documento no toma esa decisión.

## 1. Qué es un incidente

| Nivel | Ejemplos | Respuesta en |
| --- | --- | --- |
| **SEV-1** | Datos personales expuestos o posiblemente expuestos (nombres, correos, ubicaciones exactas, fotos de quienes informan); un atacante con acceso de agente o administrador; filtración de la clave service-role; el sitio muestra contenido que no publicamos. | De inmediato, de día o de noche |
| **SEV-2** | Los ciudadanos no pueden informar ni iniciar sesión; el mapa público no funciona; correos de estado enviados a personas equivocadas; una alerta de honeytoken. | 1 hora |
| **SEV-3** | Una función rota con alternativa; páginas lentas; correos con retraso. | Siguiente día laborable |

En caso de duda, elija el nivel más alto.

## 2. Funciones

- **Responsable del incidente**: el primer mantenedor que confirma el incidente. Decide, coordina y lleva el registro.
- **Propietario**: informado de inmediato en SEV-1 y SEV-2. Decide la comunicación pública y la
  notificación a las autoridades y a las personas afectadas.
- **Responsable de protección de datos** del municipio: informado de inmediato en todo SEV-1 con datos personales.

Los contactos están en la lista del propietario, no en este repositorio.

## 3. Primeros 30 minutos

1. **Abrir un registro**: documento privado con horas (UTC), lo observado, lo hecho y quién lo hizo.
2. **Contener sin destruir pruebas**:
   - Clave o secreto filtrado: rotarlo (`docs/runbook.md`, «Rotating secrets»).
   - Cuenta de personal comprometida: Dashboard → Authentication → el usuario → **Ban**; después quitar
     el rol con `public.admin_set_role` (se conserva la auditoría).
   - Abuso desde ciertas direcciones: `SECURITY_RESPONDER_MODE=enforce` o bloqueo en Cloudflare.
   - Despliegue defectuoso: volver a la versión anterior del sitio (`docs/runbook.md`).
   - Correos erróneos: pausarlos (`update private.notification_settings set webhook_url = null;`).
   - **No** borrar registros, filas, cuentas ni archivos; no restaurar todavía una copia de seguridad.
3. **Conservar pruebas**: exportar los registros de Postgres, Auth y Edge Functions y
   `private.security_audit_logs` del periodo. Guardarlos solo en la carpeta privada del incidente.
4. **Evaluar**: qué datos, cuántas personas, desde cuándo, ¿sigue ocurriendo?
5. **Informar** al propietario (y al responsable de protección de datos) solo con hechos.

## 4. Incidentes con datos personales

- Determinar las categorías de datos y las personas afectadas con `docs/data-inventory.md`.
- El propietario, con el responsable de protección de datos y el abogado, decide si notificar a la
  CNDP (Ley 09-08) y a las personas afectadas, cuándo y qué decir. Anotar la decisión y sus motivos en
  el registro, también si se decide no notificar.
- No poner nunca datos personales en chats, tickets, seguimiento de errores ni en este repositorio
  durante la investigación. Referirse a las personas por referencia de informe o id de cuenta.

## 5. Comunicación

- Aviso en el sitio: solo lo que necesitan los usuarios (qué no funciona, qué hacer, próxima actualización).
- No especular sobre causas, atacantes o cifras antes de confirmarlos.
- Plantilla: «Desde [hora], [función] no está disponible. Sus informes están a salvo / Estamos
  comprobando si [datos] se vieron afectados. Próxima actualización a las [hora].»

## 6. Recuperación y cierre

1. Corregir la causa con un cambio normal revisado (migración, función, despliegue). Restaurar una
   copia solo si se perdieron o dañaron datos, y por decisión del propietario.
2. Vigilar disponibilidad, seguimiento de errores y alertas de seguridad durante 24 horas.
3. En cinco días laborables, redactar una revisión sin culpables: cronología, impacto, causa, qué
   funcionó, acciones con responsables y fechas. Añadir una prueba o control que lo habría detectado.
4. Actualizar este documento y el runbook si faltaba un paso o era incorrecto.
