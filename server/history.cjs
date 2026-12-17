const { randomUUID } = require("node:crypto");


// ======================================================
// SCRUM-88 — HISTORIAL DE MOVIMIENTOS
// ======================================================

// Tipos de movimientos permitidos

const types = [
    "deposit",
    "withdrawal",
    "transfer_sent",
    "transfer_received",
];


// ======================================================
// VALIDAR FECHAS EN HORARIO COLOMBIANO
// ======================================================

function day(value) {

    // Validar formato YYYY-MM-DD

    if (
        typeof value !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(value)
    ) {
        return NaN;
    }

    // Colombia utiliza UTC-5

    const ms = Date.parse(
        value + "T00:00:00-05:00"
    );

    // Comprobar que la fecha exista realmente

    return Number.isFinite(ms) &&
        new Date(ms).toISOString().startsWith(value)
        ? ms
        : NaN;
}


// ======================================================
// REGISTRAR RUTAS DEL HISTORIAL
// ======================================================

module.exports = function history(app, db, router) {

    // Almacenar sesiones temporales en memoria

    const sessions = new Map();


    // ==================================================
    // INICIAR SESIÓN
    // POST /sessions
    // ==================================================

    app.post("/sessions", (req, res) => {

        const {
            email,
            password,
        } = req.body || {};


        // Buscar usuario mediante sus credenciales

        const user = db.getState().users.find(u =>
            typeof email === "string" &&
            email &&
            typeof password === "string" &&
            password &&
            u.email === email &&
            u.password === password
        );


        // Credenciales incorrectas

        if (!user) {
            return res.status(401).json({
                message: "Correo o contraseña incorrectos.",
            });
        }


        // Generar identificador de sesión

        const token = randomUUID();


        // Duración de la sesión de ocho horas

        sessions.set(token, {
            id: user.id,
            expires: Date.now() + 8 * 3600000,
        });


        // Devolver únicamente información pública

        const {
            id,
            name,
            role,
        } = user;

        res.set("Cache-Control", "no-store").json({
            id,
            name,
            email,
            role,
            token,
        });
    });


    // ==================================================
    // IDENTIFICAR AL USUARIO AUTENTICADO
    // ==================================================

    app.use((req, res, next) => {

        const token = req.get("Authorization")
            ?.match(/^Bearer (\S+)$/)?.[1];

        const session = sessions.get(token);


        // Validar existencia y vencimiento

        if (
            session &&
            session.expires > Date.now()
        ) {

            req.owner = db.getState().users.find(
                user => user.id === session.id
            );

        } else {

            sessions.delete(token);
        }

        req.sessionToken = token;

        next();
    });


    // ==================================================
    // CERRAR SESIÓN
    // DELETE /sessions
    // ==================================================

    app.delete("/sessions", (req, res) => {

        sessions.delete(req.sessionToken);

        res.json({
            ok: true,
        });
    });


    // ==================================================
    // CONSULTAR MOVIMIENTOS
    // GET /transactions
    // ==================================================

    app.get("/transactions", (req, res) => {


        // Función auxiliar para responder errores

        const fail = (status, message) => {
            return res.status(status).json({
                message,
            });
        };


        // ----------------------------------------------
        // VALIDAR AUTENTICACIÓN
        // ----------------------------------------------

        if (!req.owner) {
            return fail(
                401,
                "Inicia sesión nuevamente."
            );
        }


        // ----------------------------------------------
        // VALIDAR PARÁMETROS PERMITIDOS
        // ----------------------------------------------

        const q = req.query;

        const allowed = [
            "accountId",
            "type",
            "from",
            "to",
            "_page",
            "_limit",
            "_sort",
            "_order",
        ];

        if (
            Object.keys(q).some(
                key => !allowed.includes(key)
            )
        ) {
            return fail(
                400,
                "Filtro inválido."
            );
        }


        // ----------------------------------------------
        // OBTENER CUENTAS DEL USUARIO
        // ----------------------------------------------

        const {
            accounts,
            transactions,
        } = db.getState();


        const own = new Set(
            accounts
                .filter(account =>
                    account.userId === req.owner.id
                )
                .map(account =>
                    String(account.id)
                )
        );


        // ----------------------------------------------
        // VALIDAR PROPIEDAD DE LAS CUENTAS
        // ----------------------------------------------

        const ids = q.accountId === undefined
            ? [...own]
            : [q.accountId].flat();


        if (
            ids.some(id => !own.has(id))
        ) {
            return fail(
                403,
                "Cuenta no autorizada."
            );
        }


        // ----------------------------------------------
        // VALIDAR FECHAS Y TIPO DE MOVIMIENTO
        // ----------------------------------------------

        const from = q.from === undefined
            ? -Infinity
            : day(q.from);

        const until = q.to === undefined
            ? Infinity
            : day(q.to) + 86400000;


        if (
            !(from < until) ||
            (
                q.type !== undefined &&
                !types.includes(q.type)
            )
        ) {
            return fail(
                400,
                "Tipo o fechas inválidas."
            );
        }


        // ----------------------------------------------
        // VALIDAR PAGINACIÓN
        // ----------------------------------------------

        const page = Number(q._page ?? 1);

        const limit = Number(q._limit ?? 10);


        if (
            ![q._page, q._limit].every(value =>
                value === undefined ||
                (
                    typeof value === "string" &&
                    /^[1-9]\d*$/.test(value)
                )
            ) ||
            !Number.isSafeInteger(page * limit) ||
            limit > 10
        ) {
            return fail(
                400,
                "Paginación inválida."
            );
        }


        // ----------------------------------------------
        // FILTRAR Y ORDENAR MOVIMIENTOS
        // ----------------------------------------------

        const rows = transactions
            .filter(transaction => {

                const date = Date.parse(
                    transaction.date
                );

                return (
                    ids.includes(
                        String(transaction.accountId)
                    ) &&
                    (
                        !q.type ||
                        transaction.type === q.type
                    ) &&
                    date >= from &&
                    date < until
                );
            })
            .sort((a, b) =>
                Date.parse(b.date) -
                Date.parse(a.date) ||
                b.id - a.id
            );


        // ----------------------------------------------
        // CONFIGURAR RESPUESTA
        // ----------------------------------------------

        res.set(
            "Cache-Control",
            "no-store"
        );

        res.set(
            "Access-Control-Expose-Headers",
            "X-Total-Count"
        );

        res.set(
            "X-Total-Count",
            String(rows.length)
        );


        // ----------------------------------------------
        // OBTENER NÚMEROS DE CUENTA
        // ----------------------------------------------

        const numbers = new Map(
            accounts.map(account => [
                account.id,
                account.number,
            ])
        );


        // ----------------------------------------------
        // DEVOLVER MOVIMIENTOS PAGINADOS
        // ----------------------------------------------

        res.json(
            rows
                .slice(
                    (page - 1) * limit,
                    page * limit
                )
                .map(transaction => ({
                    ...transaction,

                    accountNumber: numbers.get(
                        transaction.accountId
                    ),
                }))
        );
    });


    // ==================================================
    // EVITAR EXPONER CONTRASEÑAS
    // ==================================================

    router.render = (req, res) => {

        const data = JSON.stringify(
            res.locals.data,
            (key, value) =>
                key === "password"
                    ? undefined
                    : value
        );

        res.type("json").send(data);
    };


    // ==================================================
    // RESTRINGIR RUTAS GENÉRICAS DE JSON SERVER
    // ==================================================

    app.use((req, res, next) => {

        if (req.get("X-HTTP-Method-Override")) {
            return res.sendStatus(403);
        }


        // Permitir crear movimientos de cuentas propias

        if (
            req.method === "POST" &&
            req.path === "/transactions"
        ) {

            if (!req.owner) {
                return res.sendStatus(401);
            }

            const own = db.getState().accounts.some(
                account =>
                    account.userId === req.owner.id &&
                    account.id === req.body?.accountId
            );

            if (!own) {
                return res.sendStatus(403);
            }

            return next();
        }


        // Evitar consultas alternativas de movimientos

        if (
            req.path.includes("%") ||
            /^\/db\/?$/i.test(req.path) ||
            /\/transactions(\/|$)/i.test(req.path) ||
            "_embed" in req.query ||
            "_expand" in req.query
        ) {
            return res.sendStatus(403);
        }

        next();
    });


    // ==================================================
    // PROTEGER ACTUALIZACIÓN DE USUARIOS
    // ==================================================

    app.use("/users", (req, res, next) => {

        // Evitar consultas de contraseña desde la URL

        if (
            Object.keys(req.query).some(
                key => key.startsWith("password")
            )
        ) {
            return res.sendStatus(400);
        }


        // Mantener consultas y registro

        if (
            ["GET", "HEAD"].includes(req.method) ||
            (
                req.method === "POST" &&
                req.path === "/"
            )
        ) {
            return next();
        }


        // Cada usuario modifica su propio perfil

        if (
            !req.owner ||
            req.method !== "PATCH" ||
            req.path !== "/" + req.owner.id
        ) {
            return res.sendStatus(403);
        }


        const allowedFields = [
            "name",
            "phone",
            "password",
            "currentPassword",
        ];


        if (
            Object.keys(req.body).some(
                key => !allowedFields.includes(key)
            )
        ) {
            return res.sendStatus(400);
        }


        // Verificar contraseña actual

        if (
            "password" in req.body &&
            req.body.currentPassword !==
                req.owner.password
        ) {
            return res.status(403).json({
                message: "La contraseña actual es incorrecta.",
            });
        }


        // Evitar guardar la contraseña anterior

        delete req.body.currentPassword;

        next();
    });
};