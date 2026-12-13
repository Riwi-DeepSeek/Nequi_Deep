## Cambiar de backend

La URL del backend está en un único lugar: `js/config.js`.

```js
export const API_URL = "http://localhost:3000";
```

Para conectar otro backend (o levantar JSON Server en otro puerto) cambia solo esa línea.
Todas las peticiones viven en `js/api.js`; las pantallas nunca usan `fetch` directamente,
sino las funciones de ese archivo (por ejemplo `getAccountsByUser(1)`).

## Documentación

- Contrato de datos y endpoints: [docs/contrato-datos.md](docs/contrato-datos.md)
- Pruebas de autenticación: [docs/pruebas-auth.md](docs/pruebas-auth.md)