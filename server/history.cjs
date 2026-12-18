const { randomUUID } = require("node:crypto");
const {
    verifyPassword,
} = require("./passwords.cjs");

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

    // ==================================================
    // INICIAR SESIÓN CON CONTRASEÑAS HASHEADAS
    // POST /sessions
    // ==================================================

    app.post("/sessions", async (req, res) => {


        const {
            email,
            password,
        } = req.body || {};


        // Buscar usuario únicamente por correo

        const user = db.getState().users.find(
            user => user.email === email
        );


        const hash = user?.passwordHash;


        try {


            // Verificar contraseña mediante scrypt

            if (
                !user ||
                !await verifyPassword(password, hash) ||

                !db.getState().users.some(item =>
                    item.id === user.id &&
                    item.passwordHash === hash
                )
            ) {
                return res.status(401).json({
                    message: "Correo o contraseña incorrectos.",
                });
            }


            // Generar token de sesión

            const token = randomUUID();


            const {
                id,
                name,
                role,
            } = user;


            // Duración de ocho horas

            sessions.set(token, {
                id,
                expires: Date.now() + 8 * 3600000,
            });


            // Devolver información pública

            res.set("Cache-Control", "no-store").json({
                id,
                name,
                email,
                role,
                token,
            });


        } catch {

            res.status(500).json({
                message: "No se pudo iniciar sesión.",
            });
        }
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
    // EVITAR EXPONER CONTRASEÑAS Y HASHES
    // ==================================================

    router.render = (req, res) => {

        const data = JSON.stringify(

            res.locals.data,

            (key, value) =>

                [
                    "password",
                    "passwordHash",
                    "currentPassword",
                ].includes(key)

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

            (
                /\/(users|db)\/?$/i.test(req.path) &&
                req.path.split("/").filter(Boolean).length > 1
            ) ||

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
        // REGISTRO Y ACTUALIZACIÓN DE USUARIOS
        // ==================================================

        require("./users.cjs")(
            app,
            db,
            sessions
        );
    };