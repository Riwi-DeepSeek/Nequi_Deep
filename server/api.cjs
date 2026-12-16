const jsonServer = require("json-server");


// ======================================================
// CREAR SERVIDOR
// ======================================================

function createApi(file) {
    const app = jsonServer.create();

    const router = jsonServer.router(file);

    const db = router.db;

    // Configuración predeterminada de JSON Server
    app.use(jsonServer.defaults({
        logger: false,
    }));

    // Permitir recibir cuerpos JSON
    app.use(jsonServer.bodyParser);


    // ==================================================
    // DEPÓSITOS Y RETIROS
    // ==================================================

    app.post("/operations", (req, res) => {
        const {
            userId,
            accountId,
            type,
            amount,
            operationId,
        } = req.body || {};


        // ----------------------------------------------
        // FUNCIONES AUXILIARES
        // ----------------------------------------------

        const fail = (status, message) => {
            return res.status(status).json({
                message,
            });
        };

        const positive = value => {
            return Number.isSafeInteger(value) && value > 0;
        };


        // ----------------------------------------------
        // VALIDAR DATOS RECIBIDOS
        // ----------------------------------------------

        if (
            !positive(userId) ||
            !positive(accountId) ||
            !["deposit", "withdrawal"].includes(type) ||
            typeof operationId !== "string" ||
            !/^[a-zA-Z0-9_-]{8,80}$/.test(operationId)
        ) {
            return fail(
                400,
                "Datos de operación inválidos."
            );
        }


        // ----------------------------------------------
        // VALIDAR MONTO
        // ----------------------------------------------

        if (!positive(amount)) {
            return fail(
                400,
                "Ingresa pesos enteros mayores a cero."
            );
        }


        // ----------------------------------------------
        // CONSULTAR DATOS ACTUALES
        // ----------------------------------------------

        const state = db.getState();

        const account = state.accounts.find(
            account => account.id === accountId
        );


        // ----------------------------------------------
        // VALIDAR EXISTENCIA DE LA CUENTA
        // ----------------------------------------------

        if (!account) {
            return fail(
                404,
                "La cuenta no existe."
            );
        }


        // ----------------------------------------------
        // VALIDAR PROPIETARIO
        // ----------------------------------------------

        if (
            account.userId !== userId ||
            !state.users.some(user => user.id === userId)
        ) {
            return fail(
                403,
                "Solo puedes operar tus propias cuentas."
            );
        }


        // ----------------------------------------------
        // EVITAR OPERACIONES DUPLICADAS
        // ----------------------------------------------

        const previous = state.transactions.find(
            transaction =>
                transaction.operationId === operationId
        );

        if (previous) {
            if (
                previous.accountId !== accountId ||
                previous.type !== type ||
                previous.amount !== amount
            ) {
                return fail(
                    409,
                    "Ese identificador corresponde a otra operación."
                );
            }

            // Devolver el comprobante anterior
            // sin modificar nuevamente el saldo
            return res.status(200).json(previous);
        }


        // ----------------------------------------------
        // VALIDAR ESTADO DE LA CUENTA
        // ----------------------------------------------

        if (account.status !== "active") {
            return fail(
                409,
                "Cuenta no habilitada."
            );
        }


        // ----------------------------------------------
        // VALIDAR SALDO ALMACENADO
        // ----------------------------------------------

        if (
            !Number.isSafeInteger(account.balance) ||
            account.balance < 0
        ) {
            return fail(
                409,
                "Saldo de la cuenta inválido."
            );
        }


        // ----------------------------------------------
        // CALCULAR NUEVO SALDO
        // ----------------------------------------------

        const deposit = type === "deposit";

        const balanceAfter =
            account.balance + (deposit ? amount : -amount);


        // ----------------------------------------------
        // VALIDAR SALDO SUFICIENTE
        // ----------------------------------------------

        if (balanceAfter < 0) {
            return fail(
                409,
                "Saldo insuficiente."
            );
        }

        if (!Number.isSafeInteger(balanceAfter)) {
            return fail(
                400,
                "Monto demasiado alto."
            );
        }


        // ----------------------------------------------
        // GENERAR ID DEL MOVIMIENTO
        // ----------------------------------------------

        const id = state.transactions.reduce(
            (max, transaction) => {
                return Math.max(max, transaction.id);
            },
            0
        ) + 1;

        if (!positive(id)) {
            return fail(
                500,
                "Identificador de movimiento inválido."
            );
        }


        // ----------------------------------------------
        // CONSTRUIR MOVIMIENTO Y COMPROBANTE
        // ----------------------------------------------

        const receipt = {
            id,
            operationId,
            accountId,
            type,
            amount,
            balanceAfter,

            description: deposit
                ? "Depósito"
                : "Retiro",

            targetAccount: null,

            date: new Date().toISOString(),
        };


        // ----------------------------------------------
        // PREPARAR NUEVO ESTADO DE LA BASE DE DATOS
        // ----------------------------------------------

        const next = {
            ...state,

            accounts: state.accounts.map(currentAccount => {
                if (currentAccount.id === accountId) {
                    return {
                        ...currentAccount,
                        balance: balanceAfter,
                    };
                }

                return currentAccount;
            }),

            transactions: [
                ...state.transactions,
                receipt,
            ],
        };


        // ----------------------------------------------
        // GUARDAR SALDO Y MOVIMIENTO
        // ----------------------------------------------

        try {
            db.setState(next).write();

        } catch {
            // Restaurar el estado anterior en memoria
            db.setState(state);

            return fail(
                500,
                "No se pudo guardar la operación."
            );
        }


        // ----------------------------------------------
        // RESPONDER OPERACIÓN EXITOSA
        // ----------------------------------------------

        return res.status(201).json(receipt);
    });


    // Conservar las rutas existentes de JSON Server
    app.use(router);

    return app;
}


// ======================================================
// EXPORTAR SERVIDOR PARA PRUEBAS
// ======================================================

module.exports = createApi;


// ======================================================
// INICIAR SERVIDOR
// ======================================================

if (require.main === module) {
    const port = Number(process.env.PORT || 3000);

    const database = process.env.DB_FILE || "db.json";

    createApi(database).listen(
        port,
        "127.0.0.1",
        () => {
            console.log("API lista en el puerto", port);
        }
    );
}