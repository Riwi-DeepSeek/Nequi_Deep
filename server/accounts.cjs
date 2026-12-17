const { randomInt } = require("node:crypto");


// ======================================================
// REGISTRAR RUTAS DE CUENTAS
// ======================================================

module.exports = function registerAccounts(app, db) {


    // ==================================================
    // GUARDAR CAMBIOS EN LA BASE DE DATOS
    // ==================================================

    function save(res, state, accounts, result, code) {
        try {
            db.setState({
                ...state,
                accounts,
            }).write();

        } catch {
            // Restaurar el estado anterior en memoria
            db.setState(state);

            return res.status(500).json({
                message: "No se pudo guardar la cuenta.",
            });
        }

        return res.status(code).json(result);
    }


    // ==================================================
    // CREAR CUENTA BANCARIA
    // POST /accounts
    // ==================================================

    app.post("/accounts", (req, res) => {
        const { userId, type } = req.body || {};

        const state = db.getState();


        // Validar usuario y tipo de cuenta
        if (
            !Number.isSafeInteger(userId) ||
            userId < 1 ||
            !["savings", "checking"].includes(type)
        ) {
            return res.status(400).json({
                message: "Usuario o tipo de cuenta inválido.",
            });
        }


        // Comprobar existencia del usuario
        const userExists = state.users.some(
            user => user.id === userId
        );

        if (!userExists) {
            return res.status(404).json({
                message: "Usuario inexistente.",
            });
        }


        // Obtener números de cuenta existentes
        const used = new Set(
            state.accounts.map(account =>
                String(account.number)
            )
        );


        // Generar número único de 10 dígitos
        let number;

        for (let attempt = 0; attempt < 10; attempt++) {
            const candidate = String(
                randomInt(4000000000, 5000000000)
            );

            if (!used.has(candidate)) {
                number = candidate;
                break;
            }
        }


        // Generar identificador interno
        const id = state.accounts.reduce(
            (max, account) => {
                return Math.max(max, account.id);
            },
            0
        ) + 1;

        if (!number || !Number.isSafeInteger(id)) {
            return res.status(500).json({
                message: "No se pudo generar la cuenta.",
            });
        }


        // Construir nueva cuenta
        const account = {
            id,
            userId,
            number,
            type,
            balance: 0,
            status: "active",
            createdAt: new Date().toISOString(),
        };


        // Guardar cuenta
        return save(
            res,
            state,
            [...state.accounts, account],
            account,
            201
        );
    });


    // ==================================================
    // BLOQUEAR Y DESBLOQUEAR CUENTAS
    // PATCH /accounts/:id/status
    // ==================================================

    app.patch("/accounts/:id/status", (req, res) => {
        const { userId, status } = req.body || {};

        const id = Number(req.params.id);


        // Validar información recibida
        if (
            !Number.isSafeInteger(id) ||
            id < 1 ||
            !Number.isSafeInteger(userId) ||
            userId < 1 ||
            !["active", "blocked"].includes(status)
        ) {
            return res.status(400).json({
                message: "Datos de estado inválidos.",
            });
        }


        // Consultar cuenta
        const state = db.getState();

        const account = state.accounts.find(
            account => account.id === id
        );

        if (!account) {
            return res.status(404).json({
                message: "Cuenta inexistente.",
            });
        }


        // Validar propietario
        if (
            account.userId !== userId ||
            !state.users.some(user => user.id === userId)
        ) {
            return res.status(403).json({
                message: "La cuenta no pertenece al usuario.",
            });
        }


        // Evitar actualizaciones innecesarias
        if (account.status === status) {
            return res.status(200).json(account);
        }


        // Modificar únicamente el estado
        const updated = {
            ...account,
            status,
        };


        const accounts = state.accounts.map(currentAccount => {
            if (currentAccount.id === id) {
                return updated;
            }

            return currentAccount;
        });


        // Guardar cambios
        return save(
            res,
            state,
            accounts,
            updated,
            200
        );
    });


    // ==================================================
    // CONTROLAR ACTUALIZACIONES DE SALDO
    // PATCH /accounts/:id
    // ==================================================

    app.patch("/accounts/:id", (req, res, next) => {
        const body = req.body || {};


        // Permitir únicamente modificaciones de saldo
        if (
            Object.keys(body).length !== 1 ||
            !Number.isSafeInteger(body.balance) ||
            body.balance < 0
        ) {
            return res.status(400).json({
                message:
                    "Usa la ruta de estado para bloquear o desbloquear.",
            });
        }


        // Consultar cuenta
        const account = db.getState().accounts.find(
            account => account.id === Number(req.params.id)
        );


        // Impedir modificaciones de cuentas bloqueadas
        if (account && account.status !== "active") {
            return res.status(409).json({
                message: "Cuenta bloqueada.",
            });
        }


        // Continuar hacia JSON Server
        return next();
    });


    // ==================================================
    // IMPEDIR REEMPLAZO COMPLETO DE CUENTAS
    // ==================================================

    app.put("/accounts/:id", (req, res) => {
        return res.status(405).json({
            message: "No se permite reemplazar la cuenta.",
        });
    });

};