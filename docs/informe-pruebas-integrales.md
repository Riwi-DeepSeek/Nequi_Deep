# SCRUM-91 – Informe de pruebas integrales y revisión de hallazgos

**Proyecto:** Nequi_Deep  
**Actividad:** Ejecución de pruebas integrales y registro de errores  
**Fecha de revisión:** 18 de diciembre de 2026  
**Rama de trabajo:** `fix/SCRUM-91-auditoria-integracion`

## 1. Objetivo

Verificar el comportamiento de las pruebas automatizadas disponibles y realizar una revisión estática de los componentes de autenticación, cuentas, operaciones, transferencias e historial, identificando posibles riesgos y oportunidades de mejora.

## 2. Resultado de las pruebas automatizadas

Se ejecutó el comando:

```bash
npm test
```

Resultados obtenidos:

| Suite | Correctas | Fallidas |
|---|---:|---:|
| Autenticación | 23 | 0 |
| Operaciones | 1 | 0 |
| Transferencias | 8 | 0 |
| Cuentas | 1 | 0 |
| Historial | 1 | 0 |
| **Total** | **34** | **0** |

**Resultado:** las cinco suites finalizaron sin pruebas fallidas.

### Observación de ejecución

Durante la finalización de las pruebas de autenticación apareció el mensaje `Terminated: 15` asociado al proceso temporal de JSON Server. Las siguientes suites se ejecutaron correctamente. Se recomienda revisar el mecanismo de cierre del proceso para evitar mensajes de finalización inesperados.

## 3. Componentes revisados

- `server/api.cjs`
- `server/accounts.cjs`
- `server/history.cjs`
- `js/services/authService.js`
- `js/api.js`

Se revisaron las rutas de autenticación, cuentas, depósitos, retiros, transferencias e historial de movimientos.

## 4. Controles positivos identificados

Durante la revisión se identificaron los siguientes controles:

- Generación de tokens de sesión mediante `randomUUID()`.
- Expiración de sesiones después de ocho horas.
- Envío del token mediante el encabezado `Authorization: Bearer`.
- No almacenamiento de contraseñas en la sesión del navegador.
- Validación de propiedad de cuentas en las rutas de historial.
- Validación de montos y saldos.
- Prevención de saldos negativos.
- Prevención de transferencias duplicadas mediante `operationId`.
- Registro conjunto de los movimientos de salida y entrada de una transferencia.
- Restauración del estado anterior cuando falla una escritura de operaciones o transferencias.

## 5. Matriz de hallazgos

| ID | Hallazgo | Archivo | Prioridad preliminar |
|---|---|---|---|
| H-01 | Las operaciones validan el `userId` recibido, pero no muestran comprobación explícita contra el usuario autenticado (`req.owner`). | `server/api.cjs` | Alta |
| H-02 | La creación de cuentas utiliza el `userId` recibido sin comprobar explícitamente la sesión autenticada. | `server/accounts.cjs` | Alta |
| H-03 | El cambio de estado de cuentas no muestra comprobación explícita contra el propietario autenticado. | `server/accounts.cjs` | Alta |
| H-04 | La ruta PATCH de cuentas permite modificar directamente el saldo y continuar hacia JSON Server. | `server/accounts.cjs` | Alta |
| H-05 | Las consultas GET de usuarios están permitidas sin autenticación explícita. | `server/history.cjs` | Media |
| H-06 | El registro de usuarios está permitido sin autenticación; debe verificarse la validación de campos y roles en el backend. | `server/history.cjs` | Media |
| H-07 | Las sesiones se almacenan en memoria y se pierden cuando se reinicia el servidor. | `server/history.cjs` | Media |
| H-08 | Las rutas de transferencias validan la propiedad mediante el `userId` recibido, sin mostrar comparación explícita con `req.owner.id`. | `server/api.cjs` | Alta |
| H-09 | Las consultas genéricas de cuentas no muestran controles explícitos de autorización en los middlewares revisados. | `server/accounts.cjs` y `server/history.cjs` | Alta |

**Nota:** las prioridades son preliminares. Los hallazgos corresponden a revisión estática y deben validarse técnicamente antes de clasificarlos como vulnerabilidades confirmadas.

## 6. Limitaciones de la revisión

- Las pruebas automatizadas finalizaron sin fallos, pero no cubren necesariamente todos los escenarios de autorización.
- La suite de autenticación utiliza una copia de `db.json` con JSON Server; no equivale a una prueba integral de todas las rutas personalizadas del backend.
- No se realizaron pruebas de penetración ni intentos controlados de suplantación de identidad.
- No se modificó código durante esta actividad.
- No se verificó el comportamiento funcional de todos los módulos del proyecto.

## 7. Recomendaciones al equipo de desarrollo

1. Validar la identidad autenticada en todas las rutas que modifican cuentas y movimientos.
2. Restringir la modificación directa de saldos.
3. Revisar la exposición de información personal y financiera en consultas GET.
4. Validar en el backend los campos permitidos durante el registro.
5. Evaluar la persistencia y gestión de sesiones.
6. Ampliar las pruebas automatizadas para incluir solicitudes sin token, con token inválido y con identificadores de otros usuarios.
7. Revisar el cierre del servidor temporal utilizado por las pruebas de autenticación.

## 8. Conclusión

Las pruebas automatizadas ejecutadas reportaron 34 resultados correctos y ninguno fallido. La revisión estática permitió identificar controles positivos en autenticación, validación financiera, historial y transferencias, así como posibles debilidades relacionadas con autorización y exposición de información.

Los hallazgos quedan documentados para su validación y eventual corrección por parte de los responsables técnicos del proyecto.

**Estado de la actividad:** revisión estática y ejecución de pruebas completadas. Pendiente de validación y atención de hallazgos por el equipo de desarrollo.