# Pruebas de operaciones de autenticación

Prototipo académico de banca en línea inspirado en Nequi. Todos los datos son ficticios.

Este documento registra las pruebas básicas de las operaciones de `users` que necesitan el registro y el inicio de sesión (M1). Complementa el [contrato de datos](contrato-datos.md).

## 1. Cómo ejecutar las pruebas

Desde la raíz del proyecto, con las dependencias instaladas (`npm install`):

```bash
bash tests/auth-crud.sh
```

El script levanta su propio JSON Server en el puerto **3999** con una **copia temporal** de `db.json`. Por eso:

- no modifica `db.json`;
- no choca con `npm run api` (puerto 3000), así que puedes tenerlo encendido;
- termina con código 0 si todo pasa y distinto de 0 si algo falla.

Resultado esperado: `Resultado: 23 correctas, 0 fallidas`.

## 2. Operaciones cubiertas

| Operación | Función de `api.js` | Petición |
|---|---|---|
| Iniciar sesión | `getUserByCredentials(email, password)` | `GET /users?email=...&password=...` |
| Verificar correo duplicado | `getUserByEmail(email)` | `GET /users?email=...` |
| Verificar documento duplicado | `getUserByDocument(document)` | `GET /users?document=...` |
| Registrar usuario | `createUser(user)` | `POST /users` |
| Consultar usuario por id | `getUserById(id)` | `GET /users/:id` |
| Editar perfil | `updateUser(id, changes)` | `PATCH /users/:id` |

## 3. Casos probados

### Lectura (login y duplicados)

| # | Caso | Resultado esperado |
|---|---|---|
| 1 | Listar usuarios | 4 usuarios semilla |
| 2 | Login con correo y contraseña correctos | 1 usuario |
| 3 | Login con contraseña incorrecta | Lista vacía |
| 4 | Login con correo inexistente | Lista vacía |
| 5 | Código HTTP de un login fallido | 200 (no es un error) |
| 6 | Correo existente | Se detecta (1 resultado) |
| 7 | Correo libre | No se detecta (0 resultados) |
| 8 | Documento existente | Se detecta (1 resultado) |
| 9 | Documento libre | No se detecta (0 resultados) |
| 10 | Correo en mayúsculas (`LAURA@correo.com`) | No coincide: el filtro distingue mayúsculas |
| 11 | Correo y documento de usuarios distintos en la misma consulta | Lista vacía: los filtros se combinan con **Y** |
| 12 | `GET /users/9999` | 404 |

### Creación (registro)

| # | Caso | Resultado esperado |
|---|---|---|
| 13 | `POST /users` con datos válidos | 201 y el usuario recibe un `id` nuevo |
| 14 | Correo con signo `+` consultado **codificado** | 1 resultado |
| 15 | Correo con signo `+` consultado **sin codificar** | 0 resultados (el `+` se interpreta como espacio) |
| 16 | Iniciar sesión con el usuario recién creado | 1 usuario |
| 17 | Consultar su correo y su documento después de crearlo | Ya aparecen como duplicados |

### Lo que JSON Server no hace por nosotros

| # | Caso | Resultado |
|---|---|---|
| 18 | `POST /users` con un correo que ya existe | **201: lo acepta** |
| 19 | Consultar ese correo después | 2 usuarios con el mismo correo |

### Actualización (perfil)

| # | Caso | Resultado esperado |
|---|---|---|
| 20 | `PATCH /users/1` con un teléfono nuevo | 200 |
| 21 | `PATCH /users/9999` | 404 |

## 4. Manejo de errores en `api.js`

Probado llamando a las funciones de `js/api.js` directamente:

| Situación | Qué ocurre |
|---|---|
| JSON Server apagado | Lanza `ApiError` con el mensaje «No se pudo conectar con el servidor. Verifica que esté en ejecución.» |
| Recurso inexistente (`getUserById(9999)`) | Lanza `ApiError` con `status` 404 y mensaje «No se pudo cargar el usuario.» |
| Usuario o contraseña incorrectos | **No** lanza error: devuelve `null`. Quien llama decide mostrar el mensaje |
| Correo o documento libre | Devuelve `null` |

Las pantallas pueden mostrar el mensaje directamente:

```js
try {
  const user = await getUserByCredentials(email, password);
  if (!user) {
    Swal.fire("Error", "Correo o contraseña incorrectos.", "error");
    return;
  }
} catch (error) {
  Swal.fire("Error", error.message, "error");
}
```

## 5. Conclusiones para registro y login

Lo que se desprende de las pruebas y debe tener en cuenta quien construya el registro y el login (los puntos por confirmar están en la sección 6):

1. **Duplicados:** hay que consultar `getUserByEmail` y `getUserByDocument` por separado antes de `createUser`. El caso 11 demuestra que combinarlos en una sola petición no sirve, y el caso 18 demuestra que el servidor no rechaza duplicados por sí mismo.
2. **Mayúsculas en el correo:** el caso 10 muestra que `LAURA@correo.com` no encuentra a `laura@correo.com`. Al registrar y al iniciar sesión, el frontend debe pasar el correo a minúsculas y quitar espacios (`email.trim().toLowerCase()`). Si no, un usuario podría registrar el mismo correo con otra capitalización.
3. **Codificación de la URL:** las funciones de `api.js` ya codifican los parámetros con `encodeURIComponent`, así que correos con `+` funcionan. Por eso las pantallas **no deben armar URLs a mano**.
4. **Login fallido no es un error HTTP:** responde 200 con lista vacía. `getUserByCredentials` devuelve `null` en ese caso.
5. **Menores de edad:** si la persona tiene menos de 18 años, no se llama a `createUser`; la validación se hace antes en el frontend.

## 6. Pendiente de confirmar con Juan

- [ ] Que el registro consulta correo y documento por separado antes de crear.
- [ ] Que el correo se normaliza a minúsculas en registro y login.
- [ ] Qué datos guarda la sesión (`localStorage` o `sessionStorage`): se sugiere guardar solo `id` y `name`, no la contraseña.

## 7. Limitaciones

- Las contraseñas se guardan y se consultan en texto plano, y `getUserByCredentials` las envía en la URL. Es aceptable solo porque son datos ficticios.
- Las pruebas verifican el backend simulado y la capa `api.js`; no prueban las pantallas.