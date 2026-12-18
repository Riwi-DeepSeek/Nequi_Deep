# Nequi Deep

Prototipo académico de banca en línea inspirado en Nequi. Permite registrarse, iniciar sesión, consultar cuentas y movimientos, y realizar operaciones entre cuentas mediante una API simulada basada en JSON Server y lógica personalizada.

> **Uso académico.** Este proyecto es un ejercicio de formación. No es el sitio oficial de Nequi ni está afiliado a esa entidad. Todos los usuarios, cuentas y montos son **ficticios**. No se deben ingresar datos personales, bancarios ni credenciales reales.

## Stack tecnológico

| Categoría | Herramienta |
|---|---|
| Estructura | HTML5 semántico |
| Estilos | Tailwind CSS 4.3.5 y CSS propio |
| Lógica | JavaScript ES6+, ES Modules |
| API simulada | JSON Server 0.17.4 |
| Alertas | SweetAlert2 |
| Gestión del proyecto | Jira (proyecto `SCRUM`) |
| Control de versiones | Git y GitHub |

## Requisitos

- **Node.js 20 o superior.** Se verifica con `node -v`.
- npm, incluido con Node.js.
- Git.
- Bash para ejecutar las pruebas de autenticación. En Windows se puede utilizar Git Bash.

## Instalación y ejecución

Clonar el repositorio e instalar las dependencias:

```bash
git clone https://github.com/Riwi-DeepSeek/Nequi_Deep.git
cd Nequi_Deep
git checkout develop
npm install
```

Para ejecutar el proyecto se necesitan dos servicios: el servidor de la API y un servidor para visualizar las páginas HTML.

### 1. Iniciar la API

```bash
npm start
```

Este comando inicia el servidor personalizado mediante `npm run api`, utilizando el archivo `server/api.cjs`.

La API se ejecuta de manera predeterminada en el puerto `3000`.

El servidor conserva las rutas CRUD de JSON Server e incorpora lógica personalizada para las operaciones del proyecto.

### 2. Visualizar las páginas

Las páginas HTML deben servirse mediante un servidor web local. No se recomienda abrirlas directamente con `file://`, porque el proyecto utiliza módulos JavaScript y peticiones HTTP.

La URL de la API se configura en:

```text
js/config.js
```

Ejemplo:

```js
export const API_URL = "http://localhost:3000";
```

### 3. Compilar los estilos

Para compilar Tailwind y mantener el proceso vigilando los cambios:

```bash
npm run css
```

Para realizar una compilación única:

```bash
npm run css:build
```

## Comandos disponibles

| Comando | Descripción |
|---|---|
| `npm install` | Instala las dependencias del proyecto. |
| `npm start` | Inicia el servidor personalizado. |
| `npm run api` | Ejecuta `server/api.cjs`. |
| `npm run css` | Compila Tailwind y vigila los cambios. |
| `npm run css:build` | Compila Tailwind una sola vez. |
| `npm run test:auth` | Ejecuta las pruebas CRUD de usuarios. |
| `npm run test:operations` | Ejecuta las pruebas de depósitos y retiros. |
| `npm run test:transfers` | Ejecuta las pruebas de transferencias. |
| `npm run test:accounts` | Ejecuta las pruebas de gestión de cuentas. |
| `npm run test:history` | Ejecuta las pruebas del historial. |
| `npm test` | Ejecuta las cinco suites de pruebas en secuencia. |

### Consideraciones sobre los datos

JSON Server puede escribir los cambios realizados por la aplicación en `db.json` cuando trabaja con ese archivo.

Antes de realizar un commit, revisar si existen modificaciones:

```bash
git diff -- db.json
```

Si se generaron cambios de prueba que no deben conservarse, verificar primero su contenido antes de restaurar el archivo.

## Versiones de dependencias

Las dependencias principales se encuentran declaradas en `package.json` y sus versiones instaladas quedan registradas en `package-lock.json`.

| Paquete | Versión |
|---|---|
| `json-server` | 0.17.4 |
| `tailwindcss` | 4.3.5 |
| `@tailwindcss/cli` | 4.3.5 |

La versión de JSON Server se mantiene en `0.17.4` debido a que la capa de acceso a datos utiliza características de esa versión, como filtros, ordenamiento y paginación.

Entre los parámetros utilizados se encuentran:

- `_sort`
- `_order`
- `_page`
- `_limit`
- `date_gte`
- `date_lte`
- `X-Total-Count`

No se debe actualizar JSON Server sin revisar previamente la compatibilidad con el código del proyecto.

Para consultar la versión instalada:

```bash
npx json-server --version
```

El archivo `.npmrc` contiene la configuración `save-exact=true`, que permite guardar las versiones exactas de los paquetes agregados mediante npm.

## Estructura del proyecto

La estructura general del repositorio es la siguiente:

```text
Nequi_Deep/
├── css/
│   ├── input.css
│   └── output.css
├── docs/
│   ├── contrato-datos.md
│   ├── identidad-visual.md
│   ├── informe-pruebas-integrales.md
│   ├── pruebas-auth.md
│   └── pruebas-registro-login.md
├── js/
│   ├── components/
│   ├── pages/
│   ├── services/
│   ├── utils/
│   ├── api.js
│   └── config.js
├── pages/
├── server/
│   ├── accounts.cjs
│   ├── api.cjs
│   └── history.cjs
├── tests/
│   ├── auth-crud.sh
│   ├── accounts.test.cjs
│   ├── history.test.cjs
│   ├── operations.test.cjs
│   ├── registro.mjs
│   └── transfers.test.cjs
├── db.json
├── package.json
└── package-lock.json
```

### Organización de carpetas

| Carpeta o archivo | Responsabilidad |
|---|---|
| `css/` | Contiene los estilos de entrada y el CSS compilado. |
| `docs/` | Almacena la documentación técnica y funcional. |
| `js/components/` | Contiene componentes reutilizables. |
| `js/pages/` | Contiene la lógica asociada a las pantallas. |
| `js/services/` | Organiza los servicios y la lógica de negocio. |
| `js/utils/` | Contiene funciones auxiliares y validaciones. |
| `server/` | Contiene la lógica personalizada del backend. |
| `tests/` | Contiene los archivos de pruebas. |
| `pages/` | Contiene las vistas HTML. |
| `db.json` | Almacena los datos ficticios del proyecto. |

Las peticiones al backend se centralizan en `js/api.js`. Las pantallas utilizan las funciones de acceso a datos y los servicios correspondientes.

## Configuración del backend

La URL del backend se centraliza en `js/config.js`.

Ejemplo:

```js
export const API_URL = "http://localhost:3000";
```

Para cambiar el puerto o conectar otro backend compatible, se debe revisar esta configuración y verificar que las rutas utilizadas por `js/api.js` sean compatibles.

## Modelo de datos

El archivo `db.json` contiene seis colecciones:

| Colección | Descripción general |
|---|---|
| `users` | Usuarios registrados en el sistema. |
| `accounts` | Cuentas bancarias asociadas a usuarios. |
| `transactions` | Movimientos y operaciones financieras. |
| `goals` | Registros relacionados con metas de ahorro. |
| `mattresses` | Registros del módulo de colchones. |
| `pockets` | Registros del módulo de bolsillos. |

El detalle de los campos, tipos de datos, relaciones, reglas y endpoints se encuentra en el documento [Contrato de datos](docs/contrato-datos.md).

### Relaciones principales

- Un usuario puede tener una o varias cuentas.
- Las cuentas se relacionan con los usuarios mediante `userId`.
- Los movimientos se relacionan con las cuentas mediante `accountId`.

Las demás relaciones y estructuras deben consultarse en el contrato de datos.

## Gestión de autenticación

La lógica de autenticación del frontend se organiza en:

```text
js/services/authService.js
```

Las operaciones de acceso a datos se encuentran en:

```text
js/api.js
```

Entre las funciones identificadas están:

- `getUserByEmail()`: consulta un usuario por correo.
- `getUserByDocument()`: consulta un usuario por documento.
- `getUserByCredentials()`: consulta las credenciales de acceso.
- `createUser()`: registra un usuario.

El servicio de autenticación realiza consultas independientes para verificar posibles duplicados de correo y documento antes de crear un usuario.

El correo se normaliza mediante `trim()` y `toLowerCase()` durante el inicio de sesión.

### Manejo de sesión

La sesión del frontend utiliza `sessionStorage`.

Esto permite conservar temporalmente información de sesión durante la navegación, sin mantenerla como almacenamiento permanente del navegador.

La información almacenada en el frontend no debe considerarse, por sí sola, una garantía de autenticación o autorización del lado del servidor.

### Documentación de autenticación

Las pruebas CRUD de usuarios se describen en:

[Pruebas de autenticación](docs/pruebas-auth.md)

Este documento diferencia las pruebas realizadas directamente contra JSON Server de las funcionalidades del servicio de autenticación del frontend.

## Operaciones de depósitos y retiros

El proyecto dispone de lógica personalizada para las operaciones financieras de depósitos y retiros.

La implementación y las pruebas correspondientes se encuentran organizadas en el backend y en:

```text
tests/operations.test.cjs
```

Para ejecutar las pruebas:

```bash
npm run test:operations
```

## Transferencias entre cuentas — SCRUM-73

Las transferencias se realizan mediante una petición `POST /transfers` al servidor personalizado, de acuerdo con la implementación documentada por el equipo.

El backend contempla transferencias entre cuentas propias y cuentas de terceros.

### Validaciones documentadas

- El usuario debe existir.
- La cuenta de origen debe pertenecer al usuario indicado.
- Ambas cuentas deben existir y estar activas.
- La cuenta de origen y la cuenta destino deben ser diferentes.
- El número de cuenta destino debe contener 10 dígitos.
- El monto debe ser un entero positivo en pesos colombianos.
- La cuenta de origen debe disponer de saldo suficiente.
- La descripción opcional admite hasta 60 caracteres.

### Registro de movimientos

Cada transferencia genera dos movimientos relacionados:

| Movimiento | Tipo |
|---|---|
| Débito de origen | `transfer_sent` |
| Crédito de destino | `transfer_received` |

Ambos movimientos comparten el monto y la fecha de operación.

El movimiento de entrada utiliza el identificador de la operación original acompañado del sufijo `-in`.

### Manejo de fallos parciales

JSON Server no garantiza transacciones atómicas.

La implementación documentada prepara los nuevos saldos y movimientos en memoria y posteriormente intenta guardar el nuevo estado mediante una única escritura.

Si se produce una excepción durante la escritura, el servidor intenta restaurar el estado anterior en memoria y devuelve un error HTTP 500.

Ante una pérdida de conexión, el navegador conserva la operación en `sessionStorage` y permite reintentar utilizando el mismo `operationId` dentro de la misma sesión.

Si ambos movimientos ya existen y son consistentes, el servidor devuelve el comprobante original sin modificar nuevamente los saldos.

Si falta un movimiento o existen registros incompatibles, el servidor devuelve HTTP 409 y solicita revisión.

**Limitaciones:** esta estrategia reduce el riesgo de fallos parciales, pero no ofrece garantías transaccionales completas ante interrupciones del proceso, corrupción del archivo o escrituras concurrentes desde varios servidores.

Una implementación bancaria real requeriría autenticación verificada por el servidor y una base de datos con soporte para transacciones ACID.

### Pruebas de transferencias

```bash
npm run test:transfers
```

## Gestión de cuentas bancarias

La gestión de cuentas utiliza lógica personalizada en:

```text
server/accounts.cjs
```

Permite gestionar cuentas de ahorros y corrientes, generar números bancarios únicos y administrar los estados:

- `active`
- `blocked`

Las cuentas bloqueadas conservan su saldo y no permiten realizar operaciones financieras, según las reglas documentadas del módulo.

### Pruebas de gestión de cuentas

```bash
npm run test:accounts
```

Las pruebas están definidas en:

```text
tests/accounts.test.cjs
```

## Consulta de movimientos — SCRUM-88

El proyecto dispone de un módulo de consulta de movimientos asociados a las cuentas del usuario.

La lógica personalizada del historial se encuentra en:

```text
server/history.cjs
```

### Funcionalidades documentadas

- Consulta de movimientos propios.
- Filtros por cuenta.
- Filtros por tipo de movimiento.
- Filtros por rango de fechas.
- Paginación de diez registros.
- Orden descendente por fecha.
- Consulta histórica de cuentas bloqueadas.
- Validación de sesión desde el servidor.

### Ejecución

Iniciar el servidor mediante:

```bash
npm start
```

Al reiniciar el servidor, el usuario debe iniciar sesión nuevamente, de acuerdo con el comportamiento documentado del proyecto.

### Pruebas del historial

```bash
npm run test:history
```

Las pruebas correspondientes se encuentran en:

```text
tests/history.test.cjs
```

## Usuarios de prueba

Los siguientes usuarios son ficticios y comparten la contraseña de demostración:

`Demo1234*`

| Usuario | Correo | Escenario de prueba |
|---|---|---|
| Laura Gómez | laura@correo.com | Dos cuentas y transferencia entre cuentas propias. |
| Carlos Ramírez | carlos@correo.com | Una cuenta bloqueada. |
| Valentina Torres | valentina@correo.com | Transferencias a terceros. |
| Santiago Rojas | santiago@correo.com | Usuario sin cuentas. |

Estos datos son únicamente para pruebas académicas.

### Validación de mayoría de edad

Para probar la validación de edad durante el registro se pueden utilizar los siguientes escenarios:

| Caso | Fecha de nacimiento | Resultado esperado |
|---|---|---|
| Menor de edad | `2012-03-20` | Rechazado. |
| Cumple 18 años mañana | Fecha calculada para el día siguiente a cumplir 18 años. | Rechazado. |
| Cumple 18 años hoy | Fecha correspondiente a cumplir 18 años en la fecha actual. | Aceptado. |

Los dos últimos casos dependen del día en que se realice la prueba.

En Git Bash o Linux se pueden calcular las fechas con:

```bash
date -d "tomorrow - 18 years" +%F
date -d "18 years ago" +%F
```

## Pruebas automatizadas

El proyecto tiene cinco suites configuradas en `package.json`.

| Suite | Comando | Archivo |
|---|---|---|
| Autenticación CRUD | `npm run test:auth` | `tests/auth-crud.sh` |
| Operaciones | `npm run test:operations` | `tests/operations.test.cjs` |
| Transferencias | `npm run test:transfers` | `tests/transfers.test.cjs` |
| Cuentas | `npm run test:accounts` | `tests/accounts.test.cjs` |
| Historial | `npm run test:history` | `tests/history.test.cjs` |

### Ejecutar todas las pruebas

```bash
npm test
```

Este comando ejecuta las cinco suites en secuencia:

1. Autenticación CRUD.
2. Operaciones.
3. Transferencias.
4. Gestión de cuentas.
5. Historial.

La existencia de un archivo de pruebas no significa que esté incluido en `npm test`. Por ejemplo, `tests/registro.mjs` existe en el repositorio, pero no aparece entre los scripts configurados en `package.json`.

Los resultados de las pruebas deben registrarse a partir de ejecuciones reales. No se deben presentar resultados esperados como si fueran resultados obtenidos.

## Convenciones de trabajo

### Ramas

| Rama | Uso |
|---|---|
| `main` | Versión estable del proyecto. |
| `develop` | Rama de integración de los cambios del equipo. |
| `feature/SCRUM-XX-descripcion` | Rama para desarrollar una tarea o subtarea. |

Las ramas de trabajo deben crearse desde `develop` actualizado.

Ejemplo:

```bash
git checkout develop
git pull origin develop
git checkout -b feature/SCRUM-XX-descripcion
```

### Flujo de trabajo

1. Actualizar la rama `develop`.
2. Crear una rama para la tarea asignada.
3. Realizar los cambios correspondientes.
4. Registrar los cambios mediante commits.
5. Publicar la rama en GitHub.
6. Abrir un Pull Request hacia `develop`.
7. Solicitar revisión de otro integrante.
8. Realizar el merge cuando se cumplan los requisitos de aprobación.
9. Actualizar Jira según el estado real de la tarea.

Los cambios del equipo se integran en `develop`; los Pull Requests no deben dirigirse directamente a `main`.

### Commits

Los mensajes de commit deben incluir la clave de Jira y una descripción breve del cambio.

Ejemplo:

```text
SCRUM-96: documentar y automatizar pruebas CRUD de autenticación
```

## Documentación del proyecto

La documentación técnica y funcional se encuentra en la carpeta `docs/`.

| Documento | Contenido |
|---|---|
| [Contrato de datos](docs/contrato-datos.md) | Colecciones, campos, relaciones y endpoints. |
| [Identidad visual](docs/identidad-visual.md) | Guía de identidad y elementos visuales. |
| [Pruebas de autenticación](docs/pruebas-auth.md) | Pruebas CRUD de usuarios y alcance de autenticación. |
| [Pruebas de registro y login](docs/pruebas-registro-login.md) | Documentación de los procesos de registro e inicio de sesión. |
| [Informe de pruebas integrales](docs/informe-pruebas-integrales.md) | Registro de pruebas, resultados y observaciones del proyecto. |

## Limitaciones del prototipo

- El proyecto utiliza datos ficticios y no debe utilizarse para operaciones bancarias reales.
- El frontend utiliza `sessionStorage` para conservar información temporal de sesión.
- Las pruebas CRUD de autenticación no comprueban por sí solas la autenticación y autorización del servidor.
- JSON Server no proporciona garantías transaccionales completas para operaciones financieras.
- La implementación es académica y no cuenta con las garantías de seguridad, disponibilidad y consistencia de una plataforma bancaria de producción.

---

## Protección de contraseñas

Nequi Deep utiliza scrypt mediante el módulo
node:crypto para almacenar las contraseñas.

Cada usuario dispone de una sal aleatoria individual.

El servidor protege las contraseñas durante el registro
y el cambio de contraseña, y verifica las credenciales
durante el inicio de sesión.

No se requieren dependencias adicionales.

### Migración de datos anteriores

Para migrar una base de datos anterior a esta versión,
detener el servidor y ejecutar:

    node server/migrate-passwords.cjs

Los usuarios que ya tengan un hash válido se conservan.

### Pruebas

    npm run test:auth

Las credenciales de demostración continúan disponibles
exclusivamente para el entorno académico.

**Nequi Deep — Proyecto académico de formación en desarrollo de software.**