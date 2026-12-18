# Contrato de datos y endpoints

Prototipo académico de banca en línea inspirado en Nequi. Todos los datos son ficticios.

Este documento fija los nombres de campos, las relaciones y los endpoints que el equipo usa. Si algo cambia en `db.json`, se actualiza aquí en el mismo Pull Request.

## 1. Convenciones generales

| Tema | Convención |
|---|---|
| Backend | JSON Server **0.17.4** (versión fijada en `package.json`) |
| URL base | Se define una sola vez en `js/config.js` (`API_URL`) |
| Acceso desde las pantallas | Solo mediante las funciones de `js/api.js`; nunca con `fetch` directo |
| `id` | Número entero autoincremental. Lo asigna JSON Server al crear; **no se envía en el `POST`** |
| Fechas con hora | ISO 8601 en UTC, por ejemplo `2026-01-10T10:00:00Z` |
| Fecha de nacimiento | Solo fecha, formato `YYYY-MM-DD` |
| Montos | Número entero en pesos colombianos (COP), sin decimales de formato |
| Documento, teléfono y número de cuenta | Siempre **texto** (`string`), para no perder ceros a la izquierda |

## 2. Colecciones

### 2.1 `users`

| Campo | Tipo | Obligatorio | Descripción |
|---|---|---|---|
| `id` | number | auto | Identificador del usuario |
| `name` | string | sí | Nombre completo |
| `document` | string | sí | Documento de identidad. **Único** y no editable después del registro |
| `birthDate` | string | sí | `YYYY-MM-DD`. No puede ser futura y la persona debe tener 18 años o más |
| `email` | string | sí | Correo. **Único** |
| `phone` | string | sí | Teléfono |
| `passwordHash` | string | sí | Resultado de scrypt con salt aleatorio individual. Campo exclusivo del servidor. |
| `role` | string | sí | `client` (valor usado hoy) |
| `createdAt` | string | sí | Fecha de creación en ISO 8601 UTC |

Ejemplo:

```json
{
  "id": 1,
  "name": "Laura Gómez",
  "document": "1000000001",
  "birthDate": "1998-05-14",
  "email": "laura@correo.com",
  "phone": "3000000001",
  "passwordHash": "scrypt-v1:<salt>:<hash>"
  "role": "client",
  "createdAt": "2026-01-10T10:00:00Z"
}
```

### 2.2 `accounts`

| Campo | Tipo | Obligatorio | Descripción |
|---|---|---|---|
| `id` | number | auto | Identificador interno de la cuenta |
| `userId` | number | sí | Dueño de la cuenta. Referencia a `users.id` |
| `number` | string | sí | Número de cuenta de 10 dígitos. **Único**. Lo genera la aplicación al abrir la cuenta |
| `type` | string | sí | `savings` (ahorros) o `checking` (corriente) |
| `balance` | number | sí | Saldo actual. Nunca negativo. Una cuenta nueva empieza en `0` |
| `status` | string | sí | `active` o `blocked`. Una cuenta bloqueada no permite depósitos, retiros ni transferencias |
| `createdAt` | string | sí | Fecha de creación en ISO 8601 UTC |

Ejemplo:

```json
{
  "id": 1,
  "userId": 1,
  "number": "4001234567",
  "type": "savings",
  "balance": 1620000,
  "status": "active",
  "createdAt": "2026-01-10T10:05:00Z"
}
```

### 2.3 `transactions`

| Campo | Tipo | Obligatorio | Descripción |
|---|---|---|---|
| `id` | number | auto | Identificador del movimiento |
| `accountId` | number | sí | Cuenta a la que pertenece el movimiento. Referencia a `accounts.id` |
| `type` | string | sí | `deposit`, `withdrawal`, `transfer_sent` o `transfer_received` |
| `amount` | number | sí | Monto del movimiento. Siempre positivo; el signo lo da el `type` |
| `description` | string | sí | Texto descriptivo |
| `targetAccount` | string o null | sí | Número de la **cuenta contraparte** en una transferencia (ver abajo). `null` en depósitos y retiros |
| `balanceAfter` | number | sí | Saldo de `accountId` justo después del movimiento |
| `date` | string | sí | Fecha y hora en ISO 8601 UTC |

Significado de `type`:

| `type` | Efecto sobre el saldo | `targetAccount` |
|---|---|---|
| `deposit` | suma | `null` |
| `withdrawal` | resta | `null` |
| `transfer_sent` | resta | número de la cuenta **destino** |
| `transfer_received` | suma | número de la cuenta **origen** |

Cada transferencia genera **dos** movimientos con la misma `date` y el mismo `amount`: un `transfer_sent` en la cuenta origen y un `transfer_received` en la cuenta destino. En una transferencia entre cuentas propias también se generan los dos.

Ejemplo:

```json
{
  "id": 10,
  "accountId": 3,
  "type": "transfer_sent",
  "amount": 350000,
  "description": "Pago arriendo compartido",
  "targetAccount": "4001234567",
  "balanceAfter": 1650000,
  "date": "2026-02-20T18:30:00Z"
}
```

### 2.4 `goals`

Metas de ahorro. El dinero de una meta sale del saldo de una cuenta y solo vuelve a ella cuando la meta se borra: no hay retiros parciales.

| Campo | Tipo | Obligatorio | Descripción |
|---|---|---|---|
| `id` | number | auto | Identificador de la meta |
| `userId` | number | sí | Dueño de la meta. Referencia a `users.id` |
| `accountId` | number | sí | Cuenta con la que se creó. Al borrar la meta, el dinero vuelve aquí. Referencia a `accounts.id` |
| `name` | string | sí | Nombre de la meta, máximo 40 caracteres |
| `amount` | number | sí | Dinero guardado. Empieza en el monto inicial (puede ser `0`) y solo aumenta |
| `endDate` | string o null | sí | Fecha de fin `YYYY-MM-DD`, opcional (`null` si no tiene). No puede ser anterior al día en que se crea |
| `createdAt` | string | sí | Fecha de creación en ISO 8601 UTC |

Ejemplo:

```json
{
  "id": 1,
  "userId": 1,
  "accountId": 1,
  "name": "Viaje a Cartagena",
  "amount": 300000,
  "endDate": "2027-06-30",
  "createdAt": "2026-12-15T21:00:00Z"
}
```

Cada vez que entra dinero a una meta se registra un `withdrawal` en la cuenta de origen con la descripción `Ahorro en meta: <nombre>`. Al borrarla se registra un `deposit` con `Devolución de meta: <nombre>`. Así el historial cuadra con el saldo sin crear tipos nuevos.

### 2.5 `mattresses` (Colchón)

Plata guardada aparte del saldo disponible. Cada usuario tiene **un solo** colchón; se crea en $0 la primera vez que guarda plata.

| Campo | Tipo | Obligatorio | Descripción |
|---|---|---|---|
| `id` | number | auto | Identificador |
| `userId` | number | sí | Dueño. Referencia a `users.id` |
| `name` | string | sí | Siempre `"Colchón"` |
| `amount` | number | sí | Plata guardada (entero ≥ 0) |
| `createdAt` | string | sí | Fecha de creación en ISO 8601 UTC |

Al meter plata se registra un `withdrawal` en la cuenta elegida con `Guardado en Colchón`; al sacarla, un `deposit` con `Sacado de Colchón`.

### 2.6 `pockets` (Bolsillos)

Separan la plata por temas. Máximo 5 por usuario.

| Campo | Tipo | Obligatorio | Descripción |
|---|---|---|---|
| `id` | number | auto | Identificador |
| `userId` | number | sí | Dueño. Referencia a `users.id` |
| `name` | string | sí | Nombre, máximo 25 caracteres, sin repetirse entre los bolsillos del usuario |
| `amount` | number | sí | Plata guardada (entero ≥ 0). Empieza en 0 |
| `createdAt` | string | sí | Fecha de creación en ISO 8601 UTC |

Al meter plata se registra un `withdrawal` con `Guardado en bolsillo: <nombre>`; al sacarla, un `deposit` con `Sacado del bolsillo: <nombre>`.

## 3. Relaciones

```
users (1) ──── (N) accounts (1) ──── (N) transactions
        users.id = accounts.userId      accounts.id = transactions.accountId

users (1) ──── (N) goals (N) ──── (1) accounts
        users.id = goals.userId         accounts.id = goals.accountId
```

- Un usuario puede tener 0 o más cuentas. Hay un usuario de prueba sin cuentas.
- Una cuenta pertenece a un solo usuario y puede tener 0 o más movimientos.
- `transactions.targetAccount` **no** es una llave por `id`: guarda el `number` de la otra cuenta. Para encontrar esa cuenta se usa `getAccountByNumber`.
- Los movimientos de un usuario se obtienen en dos pasos: primero sus cuentas (`getAccountsByUser`) y luego los movimientos de esos `accountId`.

## 4. Endpoints y funciones de `api.js`

La URL base es `API_URL` (por defecto `http://localhost:3000`).

### Usuarios

| Función | Método y ruta | Devuelve |
|---|---|---|
| `getUserById(id)` | `GET /users/:id` | Usuario, o error 404 |
| `getUserByEmail(email)` | `GET /users?email=...` | Usuario o `null` |
| `getUserByDocument(document)` | `GET /users?document=...` | Usuario o `null` |
| `getUserByCredentials(email, password)` | `POST /sessions` | Usuario público o error 401 |
| `createUser(user)` | `POST /users` | Usuario creado, con su `id` |
| `updateUser(id, changes)` | `PATCH /users/:id` | Usuario actualizado |

### Cuentas

| Función | Método y ruta | Devuelve |
|---|---|---|
| `getAccountsByUser(userId)` | `GET /accounts?userId=...` | Lista de cuentas (puede ser vacía) |
| `getAccountById(id)` | `GET /accounts/:id` | Cuenta, o error 404 |
| `getAccountByNumber(number)` | `GET /accounts?number=...` | Cuenta o `null` |
| `createAccount(account)` | `POST /accounts` | Cuenta creada con número único, saldo cero y estado activo |
| `changeAccountStatus(id, userId, status)` | `PATCH /accounts/:id/status` | Cuenta con el estado actualizado |
| `updateAccount(id, changes)` | `PATCH /accounts/:id` | Actualización de saldo de una cuenta activa |

### Movimientos

| Función | Método y ruta | Devuelve |
|---|---|---|
| `getTransactionsByAccount(accountId)` | `GET /transactions?accountId=...&_page=...&_limit=10` | Movimientos propios de una cuenta |
| `getLatestTransactions(accountIds, limit = 5)` | `GET /transactions?accountId=...&_limit=5` | Últimos movimientos autorizados |
| `getTransactionsPage({ accountIds, type, from, to, page, limit })` | `GET /transactions` | `{ transactions, total, page, limit }` |
| `createTransaction(transaction)` | `POST /transactions` | Movimiento creado, con su `id` |

### Metas

| Función | Método y ruta | Devuelve |
|---|---|---|
| `getGoalsByUser(userId)` | `GET /goals?userId=...&_sort=createdAt&_order=desc` | Lista de metas, de la más nueva a la más antigua |
| `getGoalById(id)` | `GET /goals/:id` | Meta, o error 404 |
| `createGoal(goal)` | `POST /goals` | Meta creada, con su `id` |
| `updateGoal(id, changes)` | `PATCH /goals/:id` | Meta actualizada |
| `deleteGoal(id)` | `DELETE /goals/:id` | Objeto vacío |

### Colchón y bolsillos

| Función | Método y ruta | Devuelve |
|---|---|---|
| `getMattressByUser(userId)` | `GET /mattresses?userId=...` | Colchón o `null` |
| `createMattress(mattress)` / `updateMattress(id, changes)` | `POST /mattresses` / `PATCH /mattresses/:id` | Colchón |
| `getPocketsByUser(userId)` | `GET /pockets?userId=...&_sort=createdAt&_order=asc` | Lista de bolsillos |
| `getPocketById(id)` | `GET /pockets/:id` | Bolsillo, o error 404 |
| `createPocket` / `updatePocket` / `deletePocket` | `POST` / `PATCH` / `DELETE /pockets` | Bolsillo (o vacío al borrar) |

Notas de `getTransactionsPage`:

- `type`, `from` y `to` son opcionales y se pueden combinar.
- `from` y `to` se pasan como `YYYY-MM-DD` (lo que entrega un `<input type="date">`).
- `limit` por defecto es `ITEMS_PER_PAGE` (10, definido en `config.js`).
- `total` sale del encabezado `X-Total-Count` y sirve para calcular el número de páginas.

## 5. Qué envía el cliente al crear

Sin `id` (lo asigna JSON Server).

Registro de usuario (`createUser`):

```json
{
  "name": "Ana Pérez",
  "document": "1000000005",
  "birthDate": "2000-01-20",
  "email": "ana@correo.com",
  "phone": "3000000005",
  "password": "Demo1234*",
  "role": "client",
  "createdAt": "2026-12-11T20:00:00Z"
}
```

Apertura de cuenta (`createAccount`):

```json
{
    "userId": 4,
    "type": "savings"
}
```

El servidor genera automáticamente el identificador interno,
el número bancario único, el saldo inicial de cero, el estado
activo y la fecha de creación.

Movimiento (`createTransaction`): todos los campos de la sección 2.3, excepto `id`.

## 6. Reglas que dependen de los datos

**Registro**
- Antes de `createUser`, llamar a `getUserByEmail` **y** a `getUserByDocument`. Si cualquiera devuelve un usuario, rechazar el registro. Hay que hacer las dos consultas por separado: en JSON Server, `?email=a&document=b` exige que se cumplan ambas a la vez, así que no sirve para detectar duplicados.
- Si la persona es menor de 18 años, **no** se llama a `createUser`.

**Número de cuenta**
- Generar 10 dígitos y comprobar con `getAccountByNumber` que no exista. Si existe, generar otro.

**Operaciones**
- Antes de operar, verificar que la cuenta esté `active` y que el monto sea mayor que 0.
- Retiros y transferencias: el monto no puede superar `balance`.
- No se permite transferir a la misma cuenta de origen.
- Transferencia a terceros: la cuenta destino se busca con `getAccountByNumber`; si devuelve `null`, mostrar error claro. La cuenta destino también debe estar `active`.
- `balanceAfter` de cada movimiento es el saldo de **su** cuenta tras la operación.

**Transferencias entre cuentas — SCRUM-73**

El cliente utiliza el endpoint POST /transfers.

El backend es responsable de validar las cuentas,
comprobar el saldo, actualizar ambos saldos y registrar
los movimientos correspondientes.

Flujo de ejecución:

1. Validar los datos de entrada.
2. Comprobar la existencia y propiedad de la cuenta origen.
3. Consultar los movimientos asociados al operationId.
4. Verificar la integridad de operaciones existentes.
5. Validar la cuenta destino y el estado de ambas cuentas.
6. Comprobar el saldo disponible.
7. Calcular los nuevos saldos.
8. Construir los movimientos transfer_sent y transfer_received.
9. Guardar el estado completo mediante una única escritura.
10. Devolver el comprobante de la transferencia.

Manejo de errores:

- Si falla una validación, no se modifican los saldos.
- Si falla la escritura, se restaura el estado anterior
  en memoria y se devuelve HTTP 500.
- Si se pierde la respuesta, se conserva el operationId
  para permitir un reintento.
- Si ambos movimientos ya existen y son válidos,
  se devuelve HTTP 200 sin repetir la transferencia.
- Si existe una inconsistencia entre movimientos,
  se devuelve HTTP 409 sin modificar los registros.

JSON Server no proporciona garantías transaccionales ACID.
La persistencia mediante una sola escritura reduce los
riesgos de inconsistencias dentro del alcance académico.

**Metas** (lógica en `js/services/goalService.js`)

- Crear: nombre obligatorio, fecha de fin opcional (hoy o después), monto inicial entero ≥ 0 y una cuenta propia `active` con saldo suficiente.
- Agregar dinero: monto entero > 0 desde una cuenta propia `active` con saldo suficiente. No existe la operación de sacar dinero.
- Borrar: el `amount` completo vuelve a `accountId` (que debe estar `active`) y luego se borra la meta.
- Como JSON Server no es atómico, primero se mueve el saldo de la cuenta y luego se escribe la meta; si lo segundo falla, se revierte el saldo.

**Colchón y bolsillos** (lógica en `js/services/mattressService.js`, `pocketService.js` y `moneyBox.js`)

- Meter plata: entero > 0 desde una cuenta propia `active` con saldo suficiente. Primero se descuenta de la cuenta y luego se suma a la cajita; si lo segundo falla, se devuelve el saldo.
- Sacar plata: entero > 0, máximo lo que hay guardado, hacia una cuenta propia `active`. Primero se resta de la cajita y luego se suma a la cuenta; si lo segundo falla, la cajita vuelve a como estaba.
- Un bolsillo solo se puede borrar si está vacío.

## 7. Comportamientos de JSON Server 0.17.4 a tener en cuenta

- Los filtros por igualdad son exactos (`?email=laura@correo.com`) y distinguen mayúsculas.
- Varios parámetros distintos se combinan con **Y** (`?userId=1&type=savings`).
- Repetir el mismo parámetro se combina con **O** (`?accountId=1&accountId=2`).
- Rango de fechas con `date_gte` y `date_lte`. Funciona porque las fechas ISO se comparan como texto.
- Ordenar con `_sort` y `_order`; paginar con `_page` y `_limit`. El total viene en el encabezado `X-Total-Count`.
- Una consulta con filtros que no encuentra nada devuelve `[]` con código 200 (no es un error). Pedir un `id` que no existe (`/users/999`) devuelve 404.
- Con `--watch`, las peticiones de escritura **modifican `db.json`**. Antes de un commit, revisar `git diff db.json`.

## 8. Datos de prueba (`db.json`)

Contraseña de todos los usuarios: `Demo1234*`.

| Usuario | Correo | Documento | Cuentas | Para probar |
|---|---|---|---|---|
| Laura Gómez | laura@correo.com | 1000000001 | `4001234567` (ahorros), `4001234568` (corriente) | Usuario con varias cuentas y transferencia entre cuentas propias |
| Carlos Ramírez | carlos@correo.com | 1000000002 | `4002345678` (ahorros), `4002345679` (corriente, **bloqueada**) | Cuenta bloqueada |
| Valentina Torres | valentina@correo.com | 1000000003 | `4003456789`, `4003456790` | Transferencias a terceros |
| Santiago Rojas | santiago@correo.com | 1000000004 | ninguna | Usuario sin cuentas |

Fechas para probar la mayoría de edad en el formulario de registro (referencia: 11 de diciembre de 2026). Estos usuarios **no** existen en `db.json`, porque un menor no se registra:

| Fecha de nacimiento | Resultado esperado |
|---|---|
| `2012-03-20` | Rechazado: menor de edad |
| `2008-12-12` | Rechazado: cumple 18 mañana |
| `2008-12-11` | Aceptado: cumple 18 hoy |

## 9. Limitaciones del prototipo

- Las contraseñas se guardan y se consultan en texto plano, y `getUserByCredentials` las envía en la URL. Es aceptable solo porque es un ejercicio con datos ficticios; un backend real debe usar contraseñas cifradas y un endpoint de autenticación propio.
- JSON Server no valida los datos ni maneja transacciones: toda validación vive en el frontend.
- No hay autenticación real en la API: cualquier cliente puede leer o modificar cualquier recurso.

## Operaciones financieras — SCRUM-85

### Endpoint

POST /operations

Permite realizar depósitos y retiros sobre cuentas propias
habilitadas mediante una ruta personalizada de JSON Server.

### Cuerpo de la solicitud

```json
{
  "userId": 1,
  "accountId": 1,
  "type": "deposit",
  "amount": 50000,
  "operationId": "operacion-001"
}
```

### Tipos permitidos

| Tipo | Comportamiento |
|---|---|
| deposit | Incrementa el saldo |
| withdrawal | Disminuye el saldo |

### Reglas de negocio

- La cuenta debe existir.
- La cuenta debe pertenecer al usuario indicado.
- La cuenta debe estar activa.
- El monto debe ser un entero positivo en COP.
- El retiro no puede superar el saldo.
- El saldo resultante no puede ser negativo.
- Cada operación genera un movimiento en transactions.
- targetAccount es null para depósitos y retiros.

### Prevención de duplicados

Cada operación utiliza un identificador operationId.

Los reintentos de una misma solicitud deben reutilizar
este identificador.

Cuando el identificador ya existe y los datos coinciden,
el servidor devuelve el comprobante anterior sin realizar
un nuevo movimiento.

El campo operationId es adicional y opcional para los
movimientos históricos creados antes de SCRUM-85.

### Consistencia de datos

El servidor prepara el nuevo estado de accounts y
transactions antes de realizar una única escritura.

Si la escritura falla, se restaura el estado anterior
en memoria.

El identificador de cada nuevo movimiento es generado
por el servidor utilizando el mayor identificador existente
más uno.

### Respuestas HTTP

| Código | Resultado |
|---|---|
| 200 | Operación previamente registrada |
| 201 | Operación creada |
| 400 | Datos inválidos |
| 403 | Cuenta de otro usuario |
| 404 | Cuenta inexistente |
| 409 | Conflicto de saldo, estado o identificador |
| 500 | Error de persistencia |

### Limitaciones

La aplicación utiliza JSON Server para una demostración
académica con datos ficticios.

La sesión del navegador y las verificaciones de propiedad
no sustituyen un sistema de autenticación de servidor.

Las rutas CRUD predeterminadas siguen disponibles para
los demás módulos del prototipo.

## Transferencias — SCRUM-73

### Endpoint

POST /transfers

Cada transferencia utiliza un operationId único.

Un reintento devuelve HTTP 200 cuando existe exactamente
un movimiento transfer_sent y un movimiento
transfer_received relacionados, con cuentas, monto y
fecha consistentes.

Si el identificador corresponde a otros datos financieros
o los movimientos están incompletos o duplicados, se
devuelve HTTP 409 sin modificar los saldos.

### Cuerpo de la solicitud

```json
{
  "userId": 1,
  "fromAccountId": 1,
  "toAccountNumber": "4003456789",
  "amount": 50000,
  "description": "Pago almuerzo",
  "operationId": "3f1c2b9e-..."
}
```

- `toAccountNumber`: número de 10 dígitos de la cuenta destino.
- `description`: opcional, máximo 60 caracteres.

### Movimientos que crea

| Cuenta | type | targetAccount | operationId |
|---|---|---|---|
| Origen | `transfer_sent` | número de la cuenta destino | el enviado |
| Destino | `transfer_received` | número de la cuenta origen | el enviado + `-in` |

Sin descripción se usa "Transferencia entre mis cuentas" (mismo dueño) o "Transferencia enviada" / "Transferencia recibida".

### Reintentos

Igual que en `/operations`: si el `operationId` ya existe con los mismos datos, se devuelve el comprobante anterior (200) sin mover plata otra vez; con otros datos responde 409.

### Respuestas HTTP

| Código | Resultado |
|---|---|
| 200 | Transferencia previamente registrada |
| 201 | Transferencia creada (devuelve el movimiento `transfer_sent`) |
| 400 | Datos inválidos |
| 403 | La cuenta de origen es de otro usuario |
| 404 | Cuenta de origen o destino inexistente |
| 409 | Saldo insuficiente, misma cuenta, cuenta no activa, identificador incompatible o movimientos inconsistentes |
| 500 | Error de persistencia |

### Vista (transfer.html)

Si la petición queda sin respuesta (servidor caído o más de 15 s), el formulario se bloquea con los datos originales y "Reintentar" reenvía la misma transferencia con el mismo `operationId`. Lo mismo aplica en deposit.html y withdraw.html.

## Gestión de cuentas — SCRUM-84

### Apertura de cuentas

Endpoint `POST /accounts`.

El cliente envía el identificador del usuario y el tipo
de cuenta.

```json
{
  "userId": 1,
  "type": "savings"
}
```

Tipos permitidos:

- savings — Cuenta de ahorros.
- checking — Cuenta corriente.

El servidor genera automáticamente:

- Identificador interno.
- Número único de diez dígitos.
- Saldo inicial de 0 COP.
- Estado active.
- Fecha de creación en formato ISO 8601.

La apertura de una cuenta no genera movimientos financieros.

### Cambio de estado

Endpoint `PATCH /accounts/:id/status`.

```json
{
  "userId": 1,
  "status": "blocked"
}
```

Estados permitidos:

- active — Cuenta habilitada.
- blocked — Cuenta bloqueada.

El cambio de estado conserva el saldo, propietario,
número bancario y fecha de creación.

Las solicitudes repetidas del mismo estado devuelven
la cuenta sin realizar modificaciones adicionales.

### Restricciones financieras

Una cuenta bloqueada no permite:

- Depósitos.
- Retiros.
- Transferencias enviadas.
- Transferencias recibidas.
- Actualizaciones directas de saldo.

### Respuestas HTTP

| Código | Resultado |
|---|---|
| 200 | Estado actualizado |
| 201 | Cuenta creada |
| 400 | Datos inválidos |
| 403 | Propietario incorrecto |
| 404 | Usuario o cuenta inexistente |
| 405 | Reemplazo completo no permitido |
| 409 | Cuenta bloqueada |
| 500 | Error de persistencia |

### Limitaciones

El proyecto utiliza JSON Server como backend simulado.

El identificador proporcionado por la aplicación se
contrasta con el propietario registrado.

Una implementación de producción requeriría autenticación,
autorización y restricciones de integridad adicionales.

## Historial de movimientos — SCRUM-88

### Autenticación

El servidor utiliza sesiones temporales almacenadas
en memoria.

| Método | Endpoint | Función |
|---|---|---|
| POST | /sessions | Iniciar sesión |
| DELETE | /sessions | Cerrar sesión |
| GET | /transactions | Consultar movimientos propios |

Las solicitudes autenticadas utilizan el encabezado
Authorization: Bearer <token>.

Las sesiones tienen una duración máxima de ocho horas
y desaparecen al reiniciar el servidor.

### Consulta de movimientos

El servidor identifica al usuario mediante su sesión
y obtiene las cuentas que le pertenecen.

Se permite consultar movimientos históricos de cuentas
activas y bloqueadas.

### Parámetros

| Parámetro | Obligatorio | Descripción |
|---|---|---|
| accountId | No | Cuenta propia |
| type | No | Tipo de movimiento |
| from | No | Fecha inicial YYYY-MM-DD |
| to | No | Fecha final YYYY-MM-DD |
| _page | No | Página, predeterminada 1 |
| _limit | No | Máximo diez registros |

### Tipos permitidos

- deposit
- withdrawal
- transfer_sent
- transfer_received

### Reglas de negocio

- Únicamente se consultan movimientos propios.
- Los filtros pueden combinarse.
- Las fechas utilizan el horario colombiano UTC-5.
- La fecha inicial no puede superar la fecha final.
- Los resultados se ordenan por fecha e id descendente.
- Cada movimiento incluye su número de cuenta.
- El historial permite diez resultados por página.
- El encabezado X-Total-Count indica el total filtrado.
- Una consulta sin resultados devuelve un arreglo vacío.

### Respuestas HTTP

| Código | Resultado |
|---|---|
| 200 | Consulta correcta |
| 400 | Filtros incorrectos |
| 401 | Sesión inexistente o vencida |
| 403 | Cuenta no autorizada |
| 500 | Error interno |

### Pruebas

Ejecutar npm run test:history.

## Protección de contraseñas — SCRUM-79

Las contraseñas se almacenan mediante el algoritmo
scrypt, incluido en el módulo node:crypto de Node.js.

### Configuración

| Parámetro | Valor |
|---|---|
| Algoritmo | scrypt |
| Versión | scrypt-v1 |
| Salt | 16 bytes aleatorios |
| Resultado | 32 bytes |
| N | 32768 |
| r | 8 |
| p | 3 |
| Codificación | Hexadecimal |

### Registro

El servidor genera una sal aleatoria individual
para cada usuario y calcula el hash correspondiente.

Se almacena exclusivamente el campo passwordHash.

### Inicio de sesión

El servidor recupera la sal del usuario, calcula
el resultado de la contraseña introducida y lo
compara mediante timingSafeEqual.

### Cambio de contraseña

Se comprueba la contraseña actual antes de generar
una nueva sal y un nuevo hash.

Las demás sesiones del usuario se invalidan.

### Migración

El comando node server/migrate-passwords.cjs permite
migrar usuarios existentes que todavía tengan una
contraseña almacenada en texto plano.

La migración debe ejecutarse con el servidor detenido.

### Privacidad

Las respuestas de usuarios excluyen password,
passwordHash y currentPassword.

El proyecto utiliza exclusivamente datos ficticios.