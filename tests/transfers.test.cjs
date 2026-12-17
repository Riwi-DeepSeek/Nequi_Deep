const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { once } = require("node:events");

const createApi = require("../server/api.cjs");


// ======================================================
// PRUEBAS DE TRANSFERENCIAS (SCRUM-73)
// ======================================================

test("SCRUM-73", async t => {

    // Base de datos exclusiva para pruebas
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "nequi-"));
    const file = path.join(dir, "db.json");

    fs.writeFileSync(file, JSON.stringify({
        users: [{ id: 1 }, { id: 2 }],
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

    const send = async (body) => {
        const response = await fetch(`${url}/transfers`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
        });
        return { status: response.status, data: await response.json() };
    };

    const balances = async () => {
        const accounts = await (await fetch(`${url}/accounts`)).json();
        return Object.fromEntries(accounts.map(account => [account.id, account.balance]));
    };

    const base = {
        userId: 1,
        fromAccountId: 1,
        toAccountNumber: "4000000003",
        amount: 30,
        operationId: "transfer-0001",
    };


    await t.test("transfiere a otra persona y registra dos movimientos", async () => {
        const { status, data } = await send(base);

        assert.equal(status, 201);
        assert.equal(data.type, "transfer_sent");
        assert.equal(data.balanceAfter, 70);
        assert.equal(data.targetAccount, "4000000003");
        assert.deepEqual(await balances(), { 1: 70, 2: 0, 3: 80, 4: 0 });

        const movements = await (await fetch(`${url}/transactions`)).json();
        assert.equal(movements.length, 2);
        assert.equal(movements[1].type, "transfer_received");
        assert.equal(movements[1].targetAccount, "4000000001");
    });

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
            [{ amount: 1000, operationId: "transfer-1001" }, 409, "Saldo insuficiente."],
            [{ toAccountNumber: "4000000001", operationId: "transfer-1002" }, 409, "No puedes transferir a la misma cuenta."],
            [{ toAccountNumber: "4999999999", operationId: "transfer-1003" }, 404, "No encontramos una cuenta con ese número."],
            [{ toAccountNumber: "4000000004", operationId: "transfer-1004" }, 409, "La cuenta destino no puede recibir dinero."],
            [{ fromAccountId: 3, operationId: "transfer-1005" }, 403, "Solo puedes transferir desde tus propias cuentas."],
            [{ amount: 0, operationId: "transfer-1006" }, 400, "Ingresa pesos enteros mayores a cero."],
            [{ toAccountNumber: "123", operationId: "transfer-1007" }, 400, "Datos de transferencia inválidos."],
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
