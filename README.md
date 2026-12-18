# Nequi Deep

Prototipo académico de banca en línea inspirado en Nequi. Permite registrarse, iniciar sesión, consultar cuentas y movimientos, y operar entre cuentas, sobre una API simulada con JSON Server.

> **Uso académico.** Este proyecto es un ejercicio de formación. No es el sitio oficial de Nequi ni está afiliado a esa entidad. Todos los usuarios, cuentas y montos son **ficticios**; no se debe ingresar ningún dato real.

## Stack

| Categoría | Herramienta |
|---|---|
| Estructura | HTML5 semántico |
| Estilos | TailwindCSS 4.3.5 y CSS propio |
| Lógica | JavaScript (ES6+, ES Modules) con `fetch` y `async/await`, sin frameworks |
| API simulada | JSON Server **0.17.4** |
| Alertas | SweetAlert2 |
| Gestión | Jira (clave `SCRUM`) y Git + GitHub |

## Requisitos

- [Node.js](https://nodejs.org/) **20 o superior** (lo exige TailwindCSS 4). Se verifica con `node -v`.
- npm (viene con Node.js).
- Git.
- Para ejecutar las pruebas: `bash`. En Windows basta con Git Bash.

## Instalación y ejecución

```bash
git clone https://github.com/Riwi-DeepSeek/Nequi_Deep.git
cd Nequi_Deep
git checkout develop
npm install
```

Se necesitan **dos cosas en marcha**: la API y un servidor para las páginas.

**1. Levantar la API (JSON Server):**

### Ejecutar la API

```bash
npm start
```

La API utiliza JSON Server 0.17.4 mediante el archivo
server/api.cjs.

Se conservan las rutas CRUD del proyecto y se añade
POST /operations para depósitos y retiros.

El servidor se ejecuta de manera predeterminada en el
puerto 3000.

Si se modifica db.json manualmente, se debe reiniciar
el servidor para cargar los cambios externos.

### Pruebas automatizadas

```bash
npm run test:auth
```

Ejecuta las pruebas CRUD de autenticación.

```bash
npm run test:operations
```

Ejecuta las pruebas de integración de depósitos y retiros
utilizando una base de datos temporal.

```bash
npm test
```

Ejecuta ambas baterías de pruebas.

### Comandos disponibles

| Comando | Qué hace |
|---|---|
| `npm install` | Instala las dependencias con las versiones fijadas |
| `npm start` | Levanta JSON Server en el puerto 3000 (equivale a `npm run api`) |
| `npm run api` | Levanta JSON Server con `db.json` y recarga al detectar cambios (`--watch`) |
| `npm run css` | Compila Tailwind de `css/input.css` a `css/output.css` y queda vigilando cambios |
| `npm run css:build` | Compila Tailwind una sola vez |
| `npm test` | Ejecuta las pruebas de autenticación (`tests/auth-crud.sh`) |

> Con `--watch`, JSON Server **escribe en `db.json`** cada vez que la aplicación crea o modifica datos. Antes de hacer commit, revisa con `git diff db.json` y restaura el archivo con `git checkout db.json` si quedaron datos de prueba.

## Versiones fijadas

Las dependencias están fijadas a una **versión exacta** en `package.json` (sin `^` ni `~`), y `package-lock.json` guarda el árbol completo:

| Paquete | Versión |
|---|---|
| `json-server` | **0.17.4** |
| `tailwindcss` | 4.3.5 |
| `@tailwindcss/cli` | 4.3.5 |

**Por qué JSON Server queda en 0.17.4:** el comportamiento de los filtros, el orden y la paginación cambia entre versiones, y la capa `js/api.js` depende de la sintaxis de esta (`_sort`, `_order`, `_page`, `_limit`, `date_gte`, `date_lte` y el encabezado `X-Total-Count`). Actualizarlo sin revisar `api.js` rompería el historial y los filtros.

Para verificar la versión instalada:

```bash
npx json-server --version
```

El archivo `.npmrc` tiene `save-exact=true`, así que cualquier paquete que se agregue con `npm install` queda también con versión exacta. No cambies la versión de JSON Server sin avisar al equipo.

## Estructura del proyecto

```
Nequi_Deep/
├── css/
│   ├── input.css            # Tailwind, paleta y estilos de marca
│   └── output.css           # CSS compilado
├── docs/
│   ├── contrato-datos.md    # Colecciones, campos, relaciones y endpoints
│   ├── identidad-visual.md  # Guía de marca
│   └── pruebas-auth.md      # Pruebas de autenticación
├── js/
│   ├── config.js            # URL del backend (único lugar)
│   ├── api.js               # Todas las peticiones al backend
│   ├── components/          # Componentes reutilizables de formularios
│   ├── services/            # Lógica de negocio (autenticación)
│   ├── pages/               # Código de cada pantalla
│   └── utils/               # Validaciones y utilidades
├── pages/                   # Vistas HTML
├── server/
├── api.cjs
└── accounts.cjs
├── tests/
│   └── auth-crud.sh         # Pruebas de usuarios contra JSON Server
├── db.json                  # Datos semilla ficticios
└── package.json
```

Las pantallas no llaman a `fetch`: usan las funciones de `js/api.js`, directamente o a través de `js/services/`.

## Cambiar de backend

La URL del backend está en un único lugar: `js/config.js`.

```js
export const API_URL = "http://localhost:3000";
```

Para conectar otro backend (o levantar JSON Server en otro puerto) cambia solo esa línea.
Todas las peticiones viven en `js/api.js`; las pantallas nunca usan `fetch` directamente,
sino las funciones de ese archivo (por ejemplo `getAccountsByUser(1)`).

## Modelo de datos

`db.json` tiene tres colecciones. El detalle de campos, tipos, relaciones y endpoints está en [docs/contrato-datos.md](docs/contrato-datos.md).

| Colección | Contenido | Relación |
|---|---|---|
| `users` | Clientes: nombre, documento, fecha de nacimiento, correo, teléfono, contraseña | — |
| `accounts` | Cuentas de ahorros o corriente, con saldo y estado (`active` o `blocked`) | `userId` → `users.id` |
| `transactions` | Depósitos, retiros y transferencias enviadas o recibidas | `accountId` → `accounts.id` |

### Transferencias entre cuentas — SCRUM-73

Las transferencias se realizan mediante una única petición
`POST /transfers` al servidor personalizado de JSON Server.

El backend permite transferencias entre cuentas propias
y cuentas de terceros.

#### Validaciones

- El usuario debe existir.
- La cuenta de origen debe pertenecer al usuario indicado.
- Ambas cuentas deben existir y estar activas.
- La cuenta de origen y destino deben ser diferentes.
- El número de cuenta destino debe contener 10 dígitos.
- El monto debe ser un entero positivo en pesos colombianos.
- La cuenta de origen debe disponer de saldo suficiente.
- La descripción opcional admite hasta 60 caracteres.

#### Registro de movimientos

Cada transferencia genera dos movimientos relacionados.

| Movimiento | Tipo |
|---|---|
| Débito de origen | transfer_sent |
| Crédito de destino | transfer_received |

Ambos movimientos comparten el monto y la fecha de operación.

El movimiento de entrada utiliza el identificador de la
operación original acompañado del sufijo `-in`.

#### Manejo de fallos parciales

JSON Server no garantiza transacciones atómicas.

Para reducir el riesgo de inconsistencias, el servidor prepara
los nuevos saldos y los dos movimientos en memoria.

Posteriormente intenta guardar el nuevo estado mediante
una única escritura.

Si la escritura genera una excepción, se restaura el
estado anterior en memoria y se devuelve un error HTTP 500.

Ante una pérdida de conexión, el navegador conserva la
operación en sessionStorage y permite reintentar utilizando
el mismo operationId dentro de la misma sesión.

Si ambos movimientos ya existen y son consistentes, el
servidor devuelve el comprobante original sin modificar
nuevamente los saldos.

Si falta un movimiento o existen registros incompatibles,
el servidor devuelve HTTP 409 y solicita revisión.

#### Limitaciones

La estrategia reduce el riesgo de fallos parciales,
pero no ofrece garantías transaccionales completas ante
interrupciones del proceso, corrupción del archivo o
escrituras concurrentes desde varios servidores.

Una implementación bancaria real requeriría autenticación
verificada por el servidor y una base de datos con soporte
para transacciones ACID.

#### Pruebas

Ejecutar `npm run test:transfers` para validar las
transferencias.

Ejecutar `npm test` para comprobar todos los módulos.

## Usuarios de prueba

Todos son ficticios y comparten la contraseña `Demo1234*`.

| Usuario | Correo | Para probar |
|---|---|---|
| Laura Gómez | laura@correo.com | Dos cuentas y transferencia entre cuentas propias |
| Carlos Ramírez | carlos@correo.com | Una cuenta bloqueada |
| Valentina Torres | valentina@correo.com | Transferencias a terceros |
| Santiago Rojas | santiago@correo.com | Usuario sin cuentas |

Para probar la validación de mayoría de edad, escribe estas fechas de nacimiento en el registro. Estos usuarios no existen en `db.json`, porque a un menor no se le crea cuenta:

| Caso | Fecha de nacimiento | Resultado esperado |
|---|---|---|
| Menor de edad | `2012-03-20` | Rechazado |
| Cumple 18 mañana | el día de mañana, hace 18 años | Rechazado |
| Cumple 18 hoy | el día de hoy, hace 18 años | Aceptado |

Los dos últimos casos dependen del día en que se pruebe. Estos comandos (Git Bash o Linux) calculan la fecha:

```bash
date -d "tomorrow - 18 years" +%F   # cumple 18 mañana
date -d "18 years ago" +%F          # cumple 18 hoy
```

### Gestión de cuentas bancarias

La gestión de cuentas utiliza rutas personalizadas de
JSON Server definidas en server/accounts.cjs.

Permite crear cuentas de ahorros y corrientes, generar
números bancarios únicos y gestionar los estados active
y blocked.

Las cuentas bloqueadas conservan su saldo y no permiten
realizar operaciones financieras.

### Pruebas de gestión de cuentas

```bash
npm run test:accounts
```

Ejecuta pruebas de apertura, bloqueo, desbloqueo,
conservación de saldos e integración con depósitos,
retiros y transferencias.

Las pruebas utilizan una base de datos temporal independiente.

### Ejecutar todas las pruebas

```bash
npm test
```

Incluye autenticación, depósitos, retiros, transferencias
y gestión de cuentas.

## Convenciones de trabajo

### Ramas

| Rama | Uso |
|---|---|
| `main` | Versión estable |
| `develop` | Integración: aquí se unen los cambios del equipo |
| `feature/SCRUM-XX-descripcion` | Una rama por tarea o subtarea, creada desde `develop` |

`SCRUM-XX` es la clave de la tarjeta en Jira y la descripción va en minúsculas, con guiones. Ejemplo: `feature/SCRUM-96-pruebas-crud-auth`.

### Flujo

```bash
git checkout develop
git pull origin develop
git checkout -b feature/SCRUM-XX-descripcion
# trabajar y hacer commits
git push -u origin feature/SCRUM-XX-descripcion
```

1. Abrir un Pull Request hacia `develop` (nunca hacia `main`).
2. Pedir *code review* a otro integrante.
3. Hacer el merge cuando esté aprobado y mover la tarjeta en Jira a *Listo*.
4. Actualizar `develop` local con `git pull origin develop` antes de crear la siguiente rama.

### Commits

Cada mensaje empieza con la clave de Jira y describe el cambio:

```
SCRUM-96: documentar y automatizar pruebas CRUD de autenticación
```

## Documentación

- Contrato de datos y endpoints: [docs/contrato-datos.md](docs/contrato-datos.md)
- Pruebas de autenticación: [docs/pruebas-auth.md](docs/pruebas-auth.md)
- Guía de identidad visual: [docs/identidad-visual.md](docs/identidad-visual.md)

## Limitaciones del prototipo

- Las contraseñas se almacenan en texto plano en db.json.
- El inicio de sesión utiliza POST /sessions.
- Las sesiones se almacenan temporalmente en memoria.
- El historial valida la identidad del usuario desde
  el servidor.
- Los demás módulos conservan sus propios controles.
- El proyecto utiliza exclusivamente datos ficticios.

## Consulta de movimientos — SCRUM-88

El proyecto permite consultar movimientos asociados
a las cuentas del usuario autenticado.

### Funcionalidades

- Consulta de movimientos propios.
- Filtros por cuenta.
- Filtros por tipo.
- Filtros por rango de fechas.
- Paginación de diez registros.
- Orden descendente por fecha.
- Consulta histórica de cuentas bloqueadas.
- Validación de sesión desde el servidor.

### Ejecución

Iniciar el servidor personalizado mediante npm start.

Al reiniciar el servidor, el usuario debe iniciar
sesión nuevamente.

### Pruebas

Ejecutar npm run test:history para validar el módulo.

Ejecutar npm test para comprobar todas las pruebas.