const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { once } = require("node:events");

const createApi = require("../server/api.cjs");

const {
    hashPassword,
} = require("../server/passwords.cjs");

// ======================================================
// PRUEBAS DE TRANSFERENCIAS (SCRUM-73)
// ======================================================

test("SCRUM-73", async t => {

    // Base de datos exclusiva para pruebas
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "nequi-"));
    const file = path.join(dir, "db.json");

    fs.writeFileSync(file, JSON.stringify({
        users: [
            {
                id: 1,
                email: "a@test.co",
                passwordHash: await hashPassword("demo"),
            },
            {
                id: 2,
            },
        ],
        accounts: [
            { id: 1, userId: 1, number: "4000000001", status: "active", balance: 100 },
            { id: 2, userId: 1, number: "4000000002", status: "active", balance: 0 },
            { id: 3, userId: 2, number: "4000000003", status: "active", balance: 50 },
            { id: 4, userId: 2, number: "4000000004", status: "blocked", balance: 0 },
        ],
        transactions: [],
    }));

    const server = createApi(file).listen(0, "127.0.0.1");
    await once(server, "listening");

    t.after(() => {
        server.close();
        fs.rmSync(dir, { recursive: true, force: true });
    });

    const url = `http://127.0.0.1:${server.address().port}`;

    const send = async (body, endpoint = url) => {

        const response = await fetch(`${endpoint}/transfers`, {
            method: "POST",

            headers: {
                "Content-Type": "application/json",
            },

            body: JSON.stringify(body),
        });

        return {
            status: response.status,
            data: await response.json(),
        };
    };

    const balances = async () => {
        const accounts = await (await fetch(`${url}/accounts`)).json();
        return Object.fromEntries(accounts.map(account => [account.id, account.balance]));
    };

    // SCRUM-88: autenticar usuario de pruebas

    const login = await fetch(
        url + "/sessions",
        {
            method: "POST",

            headers: {
                "Content-Type": "application/json",
            },

            body: JSON.stringify({
                email: "a@test.co",
                password: "demo",
            }),
        }
    );

const { token } = await login.json();

    const base = {
        userId: 1,
        fromAccountId: 1,
        toAccountNumber: "4000000003",
        amount: 30,
        operationId: "transfer-0001",
    };

    // ======================================================
    // SCRUM-73: ERROR DE PERSISTENCIA
    // ======================================================

    await t.test(
        "un fallo de escritura conserva los saldos y movimientos",
        async () => {

            // Guardar el estado inicial de la base de pruebas
            const before = JSON.parse(
                fs.readFileSync(file, "utf8")
            );

            const offline = dir + "-offline";

            // Simular que la carpeta de almacenamiento
            // deja de estar disponible
            fs.renameSync(dir, offline);

            try {

                const result = await send(base);

                // El servidor debe informar el error
                assert.equal(result.status, 500);

                // Los saldos deben permanecer intactos
                assert.deepEqual(
                    await balances(),
                    {
                        1: 100,
                        2: 0,
                        3: 50,
                        4: 0,
                    }
                );

                // No deben existir movimientos parciales
                const movements = await (
                    await fetch(
                        url + "/transactions",
                        {
                            headers: {
                                Authorization: "Bearer " + token,
                            },
                        }
                    )
                ).json();

                assert.deepEqual(movements, []);

            } finally {

                // Restaurar la carpeta incluso si falla la prueba
                fs.renameSync(offline, dir);
            }

            // Verificar que el archivo original no cambió
            assert.deepEqual(
                JSON.parse(fs.readFileSync(file, "utf8")),
                before
            );
        }
    );

    await t.test("transfiere a otra persona y registra dos movimientos", async () => {
        const { status, data } = await send(base);

        assert.equal(status, 201);
        assert.equal(data.type, "transfer_sent");
        assert.equal(data.balanceAfter, 70);
        assert.equal(data.targetAccount, "4000000003");
        assert.deepEqual(await balances(), { 1: 70, 2: 0, 3: 80, 4: 0 });

        const movements = JSON.parse(
            fs.readFileSync(file, "utf8")
        ).transactions;
        assert.equal(movements.length, 2);
        assert.equal(movements[1].type, "transfer_received");
        assert.equal(movements[1].targetAccount, "4000000001");
    });

    // ======================================================
    // SCRUM-73: TRANSFERENCIAS INCOMPLETAS
    // ======================================================

    await t.test(
        "rechaza registros incompletos sin modificar la copia",
        async () => {

            // Obtener una transferencia completa
            const state = JSON.parse(
                fs.readFileSync(file, "utf8")
            );

            // Caso 0: únicamente existe el débito
            // Caso 1: únicamente existe el crédito
            for (const index of [0, 1]) {

                const copy = path.join(
                    dir,
                    "partial-" + index + ".json"
                );

                const partial = {
                    ...state,
                    transactions: [
                        state.transactions[index],
                    ],
                };

                // Crear una base de datos inconsistente
                fs.writeFileSync(
                    copy,
                    JSON.stringify(partial)
                );

                // Levantar un servidor independiente
                const api = createApi(copy).listen(
                    0,
                    "127.0.0.1"
                );

                await once(api, "listening");

                try {

                    const endpoint =
                        "http://127.0.0.1:" + api.address().port;

                    // Reintentar la transferencia original
                    const result = await send(base, endpoint);

                    // Debe detectar la inconsistencia
                    assert.equal(result.status, 409);

                    assert.match(
                        result.data.message,
                        /revisión/
                    );

                    // No debe modificar la base inconsistente
                    assert.deepEqual(
                        JSON.parse(
                            fs.readFileSync(copy, "utf8")
                        ),
                        partial
                    );

                } finally {

                    // Cerrar el servidor temporal
                    api.close();
                }
            }
        }
    );

    await t.test("el reintento con el mismo id no transfiere dos veces", async () => {
        const { status, data } = await send(base);

        assert.equal(status, 200);
        assert.equal(data.operationId, "transfer-0001");
        assert.deepEqual(await balances(), { 1: 70, 2: 0, 3: 80, 4: 0 });
    });

    await t.test("el mismo id con otros datos es un conflicto", async () => {
        const { status } = await send({ ...base, amount: 31 });
        assert.equal(status, 409);
    });

    await t.test("entre cuentas propias usa su propia descripción", async () => {
        const { status, data } = await send({
            ...base,
            toAccountNumber: "4000000002",
            amount: 20,
            operationId: "transfer-0002",
        });

        assert.equal(status, 201);
        assert.equal(data.description, "Transferencia entre mis cuentas");
        assert.deepEqual(await balances(), { 1: 50, 2: 20, 3: 80, 4: 0 });
    });

    await t.test("rechaza lo que no se puede hacer", async () => {
        const cases = [

            // Saldo insuficiente
            [
                {
                    amount: 1000,
                    operationId: "transfer-1001",
                },
                409,
                "Saldo insuficiente.",
            ],

            // Transferencia a la misma cuenta
            [
                {
                    toAccountNumber: "4000000001",
                    operationId: "transfer-1002",
                },
                409,
                "No puedes transferir a la misma cuenta.",
            ],

            // Cuenta destino inexistente
            [
                {
                    toAccountNumber: "4999999999",
                    operationId: "transfer-1003",
                },
                404,
                "No encontramos una cuenta con ese número.",
            ],

            // Cuenta destino bloqueada
            [
                {
                    toAccountNumber: "4000000004",
                    operationId: "transfer-1004",
                },
                409,
                "La cuenta destino no puede recibir dinero.",
            ],

            // Cuenta de origen perteneciente a otro usuario
            [
                {
                    fromAccountId: 3,
                    operationId: "transfer-1005",
                },
                403,
                "Solo puedes transferir desde tus propias cuentas.",
            ],

            // Monto igual a cero
            [
                {
                    amount: 0,
                    operationId: "transfer-1006",
                },
                400,
                "Ingresa pesos enteros mayores a cero.",
            ],

            // Formato de cuenta incorrecto
            [
                {
                    toAccountNumber: "123",
                    operationId: "transfer-1007",
                },
                400,
                "Datos de transferencia inválidos.",
            ],

            // Monto negativo
            [
                {
                    amount: -1,
                    operationId: "transfer-1008",
                },
                400,
                "Ingresa pesos enteros mayores a cero.",
            ],

            // Monto decimal
            [
                {
                    amount: 1.5,
                    operationId: "transfer-1009",
                },
                400,
                "Ingresa pesos enteros mayores a cero.",
            ],

            // Cuenta de origen inexistente
            [
                {
                    fromAccountId: 99,
                    operationId: "transfer-1010",
                },
                404,
                "La cuenta de origen no existe.",
            ],
        ];

        for (const [changes, expectedStatus, expectedMessage] of cases) {
            const { status, data } = await send({ ...base, ...changes });
            assert.equal(status, expectedStatus, expectedMessage);
            assert.equal(data.message, expectedMessage);
        }

        // Ningún rechazo movió plata
        assert.deepEqual(await balances(), { 1: 50, 2: 20, 3: 80, 4: 0 });
    });
});