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

    // Registrar sesiones e historial — SCRUM-88
    require("./history.cjs")(app, db, router);

    // Registrar rutas de gestión de cuentas — SCRUM-84
    require("./accounts.cjs")(app, db);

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


    // ==================================================
    // TRANSFERENCIAS (SCRUM-73)
    // ==================================================
    //
    // Mueve plata de una cuenta propia a otra cuenta (propia o de otra
    // persona) en UNA sola escritura: o se guardan los dos saldos y los
    // dos movimientos, o no se guarda nada.
    //
    // Igual que en /operations, el operationId evita cobrar dos veces
    // si el cliente reintenta una transferencia de resultado incierto.

    app.post("/transfers", (req, res) => {
        const {
            userId,
            fromAccountId,
            toAccountNumber,
            amount,
            operationId,
            description,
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
            !positive(fromAccountId) ||
            typeof toAccountNumber !== "string" ||
            !/^[0-9]{10}$/.test(toAccountNumber) ||
            typeof operationId !== "string" ||
            !/^[a-zA-Z0-9_-]{8,80}$/.test(operationId)
        ) {
            return fail(
                400,
                "Datos de transferencia inválidos."
            );
        }

        if (!positive(amount)) {
            return fail(
                400,
                "Ingresa pesos enteros mayores a cero."
            );
        }

        // La descripción es opcional: máximo 60 caracteres
        const note = typeof description === "string"
            ? description.trim()
            : "";

        if (note.length > 60) {
            return fail(
                400,
                "La descripción puede tener máximo 60 caracteres."
            );
        }


        // ----------------------------------------------
        // CONSULTAR DATOS ACTUALES
        // ----------------------------------------------

        const state = db.getState();

        const origin = state.accounts.find(
            account => account.id === fromAccountId
        );

        if (!origin) {
            return fail(
                404,
                "La cuenta de origen no existe."
            );
        }

        if (
            origin.userId !== userId ||
            !state.users.some(user => user.id === userId)
        ) {
            return fail(
                403,
                "Solo puedes transferir desde tus propias cuentas."
            );
        }


        // ----------------------------------------------
        // VALIDAR INTEGRIDAD DE LA TRANSFERENCIA
        // Y EVITAR OPERACIONES DUPLICADAS
        // ----------------------------------------------

        // Buscar todos los movimientos de salida asociados
        const sentRows = state.transactions.filter(
            tx => tx.operationId === operationId
        );

        // Buscar todos los movimientos de entrada asociados
        const credits = state.transactions.filter(
            tx => tx.operationId === operationId + "-in"
        );

        const previous = sentRows[0];
        const credit = credits[0];

        // Consultar la cuenta destino
        const target = state.accounts.find(
            account => account.number === toAccountNumber
        );

        // Si existe algún movimiento, revisar su integridad
        if (previous || credit) {

            // Verificar que el identificador corresponda
            // a los mismos datos financieros
            if (
                previous && (
                    previous.type !== "transfer_sent" ||
                    previous.accountId !== fromAccountId ||
                    previous.targetAccount !== toAccountNumber ||
                    previous.amount !== amount
                )
            ) {
                return fail(
                    409,
                    "Ese identificador corresponde a otra operación."
                );
            }

            // Comprobar que exista exactamente un débito
            // y un crédito asociados a la transferencia
            if (
                sentRows.length !== 1 ||
                credits.length !== 1 ||
                !target ||
                credit.type !== "transfer_received" ||
                credit.accountId !== target.id ||
                credit.targetAccount !== origin.number ||
                credit.amount !== previous.amount ||
                credit.date !== previous.date
            ) {
                return fail(
                    409,
                    "Transferencia en revisión. No vuelvas a enviar el dinero."
                );
            }

            // Transferencia registrada correctamente.
            // Devolver el comprobante sin modificar los saldos.
            return res.status(200).json(previous);
        }


        // ----------------------------------------------
        // VALIDAR CUENTA DESTINO
        // ----------------------------------------------

        if (!target) {
            return fail(
                404,
                "No encontramos una cuenta con ese número."
            );
        }

        if (target.id === origin.id) {
            return fail(
                409,
                "No puedes transferir a la misma cuenta."
            );
        }

        if (origin.status !== "active") {
            return fail(
                409,
                "Tu cuenta de origen no está habilitada."
            );
        }

        if (target.status !== "active") {
            return fail(
                409,
                "La cuenta destino no puede recibir dinero."
            );
        }


        // ----------------------------------------------
        // CALCULAR NUEVOS SALDOS
        // ----------------------------------------------

        if (
            !Number.isSafeInteger(origin.balance) ||
            !Number.isSafeInteger(target.balance)
        ) {
            return fail(
                409,
                "Saldo de la cuenta inválido."
            );
        }

        const originAfter = origin.balance - amount;
        const targetAfter = target.balance + amount;

        if (originAfter < 0) {
            return fail(
                409,
                "Saldo insuficiente."
            );
        }

        if (!Number.isSafeInteger(targetAfter)) {
            return fail(
                400,
                "Monto demasiado alto."
            );
        }


        // ----------------------------------------------
        // CONSTRUIR LOS DOS MOVIMIENTOS
        // ----------------------------------------------

        const lastId = state.transactions.reduce(
            (max, transaction) => {
                return Math.max(max, transaction.id);
            },
            0
        );

        const date = new Date().toISOString();

        const sameOwner = origin.userId === target.userId;

        const sent = {
            id: lastId + 1,
            operationId,
            accountId: origin.id,
            type: "transfer_sent",
            amount,
            balanceAfter: originAfter,
            description: note || (sameOwner
                ? "Transferencia entre mis cuentas"
                : "Transferencia enviada"),
            targetAccount: target.number,
            date,
        };

        const received = {
            id: lastId + 2,
            operationId: `${operationId}-in`,
            accountId: target.id,
            type: "transfer_received",
            amount,
            balanceAfter: targetAfter,
            description: note || (sameOwner
                ? "Transferencia entre mis cuentas"
                : "Transferencia recibida"),
            targetAccount: origin.number,
            date,
        };


        // ----------------------------------------------
        // PREPARAR NUEVO ESTADO Y GUARDAR UNA SOLA VEZ
        // ----------------------------------------------

        const next = {
            ...state,

            accounts: state.accounts.map(account => {
                if (account.id === origin.id) {
                    return { ...account, balance: originAfter };
                }

                if (account.id === target.id) {
                    return { ...account, balance: targetAfter };
                }

                return account;
            }),

            transactions: [
                ...state.transactions,
                sent,
                received,
            ],
        };

        try {
            db.setState(next).write();

        } catch {
            // Restaurar el estado anterior en memoria
            db.setState(state);

            return fail(
                500,
                "No se pudo guardar la transferencia."
            );
        }


        // ----------------------------------------------
        // RESPONDER CON EL COMPROBANTE DEL QUE ENVÍA
        // ----------------------------------------------

        return res.status(201).json(sent);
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

    // Puerto asignado por Render o puerto local
    const port = Number(process.env.PORT || 3000);

    // Archivo utilizado como base de datos
    const database = process.env.DB_FILE || "db.json";

    // Permitir conexiones externas únicamente en Render
    const host = process.env.RENDER === "true"
        ? "0.0.0.0"
        : "127.0.0.1";

    // Iniciar servidor
    createApi(database).listen(
        port,
        host,
        () => {
            console.log("Servidor iniciado correctamente");
            console.log("Host:", host);
            console.log("Puerto:", port);
        }
    );
}