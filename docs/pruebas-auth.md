
# Pruebas de operaciones de autenticación

Prototipo académico de banca en línea inspirado en Nequi. Todos los datos utilizados son ficticios.

Este documento describe las pruebas de las operaciones CRUD de usuarios utilizadas por los procesos de registro e inicio de sesión (M1). Complementa el [contrato de datos](contrato-datos.md).

## 1. Cómo ejecutar las pruebas

Desde la raíz del proyecto, con las dependencias instaladas mediante `npm install`, ejecutar:

```bash
npm run test:auth
```

También se pueden ejecutar directamente con:

```bash
bash tests/auth-crud.sh
```

El script levanta su propio JSON Server en el puerto **3999**, utilizando una copia temporal de `db.json`.

Características de la ejecución:

- No modifica el archivo `db.json` original.
- No interfiere con el servidor principal que utiliza el puerto 3000.
- Detiene el proceso temporal y elimina los archivos creados al finalizar.
- Termina con código 0 si todas las pruebas pasan y con un código distinto de 0 si alguna falla.

El resultado esperado debe verificarse ejecutando el script. No se considera un resultado comprobado hasta realizar la ejecución.

## 2. Alcance de las pruebas

Las pruebas de `tests/auth-crud.sh` verifican operaciones CRUD de usuarios directamente contra JSON Server.

**Importante:** estas pruebas no ejecutan el flujo completo de autenticación del servidor personalizado ni prueban las pantallas del frontend.

| Operación | Petición | Alcance |
|---|---|---|
| Consultar usuarios | `GET /users` | Listado de usuarios semilla. |
| Buscar por correo | `GET /users?email=...` | Verificación de existencia. |
| Buscar por documento | `GET /users?document=...` | Verificación de existencia. |
| Consultar credenciales | `GET /users?email=...&password=...` | Comportamiento del filtro de JSON Server. |
| Registrar usuario | `POST /users` | Creación de un registro. |
| Consultar usuario por ID | `GET /users/:id` | Consulta de un usuario. |
| Actualizar perfil | `PATCH /users/:id` | Modificación de información. |

Las operaciones anteriores describen el comportamiento del servidor JSON Server utilizado por el script de pruebas. No deben interpretarse como una descripción completa de los mecanismos de autenticación o autorización del sistema.

## 3. Casos probados

El script contempla los siguientes escenarios:

### Lectura

- Listado de usuarios semilla.
- Consulta de credenciales correctas.
- Consulta con contraseña incorrecta.
- Consulta con correo inexistente.
- Respuesta HTTP de una consulta sin coincidencias.
- Detección de correos existentes y libres.
- Detección de documentos existentes y libres.
- Diferencia entre correos en mayúsculas y minúsculas.
- Combinación de filtros de correo y documento.
- Respuesta 404 para un usuario inexistente.

### Creación

- Registro de un usuario con información válida.
- Asignación de identificador al nuevo usuario.
- Consulta de correos que contienen el signo `+`.
- Diferencias entre parámetros codificados y sin codificar.
- Consulta posterior del usuario creado.
- Detección de correo y documento después del registro.

### Validación de duplicados

JSON Server no impone automáticamente restricciones de unicidad para los campos de correo y documento.

Por ello, el script comprueba que puede aceptar registros duplicados. La prevención de duplicados debe realizarse mediante la lógica correspondiente de la aplicación.

### Actualización

- Modificación del teléfono de un usuario existente.
- Respuesta 404 al intentar actualizar un usuario inexistente.

## 4. Registro e inicio de sesión en el frontend

El proyecto cuenta con una capa de servicios de autenticación en `js/services/authService.js`.

De acuerdo con la implementación identificada:

- El registro utiliza `getUserByEmail` y `getUserByDocument` para consultar posibles duplicados.
- La creación del usuario se realiza mediante `createUser`.
- El inicio de sesión utiliza `getUserByCredentials`.
- Antes de consultar las credenciales, el correo se normaliza mediante `trim()` y `toLowerCase()`.
- La sesión se almacena en `sessionStorage`.

La función `getUserByCredentials` pertenece a la capa de acceso a datos de `js/api.js`. Su petición y el mecanismo exacto de autenticación deben consultarse en la implementación actual antes de documentar una ruta HTTP específica.

## 5. Manejo de sesión

El servicio de autenticación utiliza `sessionStorage` para conservar temporalmente la información de sesión.

Esto significa que la información almacenada en esa sesión del navegador no está diseñada para mantenerse después de cerrar la pestaña o finalizar la sesión del navegador.

La autenticación y autorización deben distinguirse:

- El frontend puede conservar información para identificar la sesión de navegación.
- La autorización de operaciones protegidas debe verificarse en el servidor.
- No se deben considerar los datos almacenados en el navegador como prueba suficiente de identidad o permisos.

## 6. Limitaciones

- Las contraseñas de los datos ficticios se almacenan en texto plano en `db.json`.
- El script `tests/auth-crud.sh` consulta credenciales mediante filtros de JSON Server; no prueba el mecanismo completo de autenticación.
- Las pruebas CRUD no verifican las pantallas de registro e inicio de sesión.
- Las pruebas CRUD no comprueban por sí solas la autorización de las rutas del servidor personalizado.
- El proyecto es un prototipo académico y no debe utilizarse con información personal, financiera o credenciales reales.

## 7. Ejecución de pruebas

Para ejecutar exclusivamente las pruebas CRUD de autenticación:

```bash
npm run test:auth
```

Para ejecutar las cinco suites configuradas en `package.json`:

```bash
npm test
```

El comando `npm test` ejecuta, en secuencia:

1. `test:auth`
2. `test:operations`
3. `test:transfers`
4. `test:accounts`
5. `test:history`

Los resultados deben registrarse a partir de una ejecución real.