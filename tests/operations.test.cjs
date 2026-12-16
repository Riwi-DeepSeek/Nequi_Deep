const { test } = require("node:test");

const assert = require("node:assert/strict");

const fs = require("node:fs");

const os = require("node:os");

const path = require("node:path");

const createApi = require("../server/api.cjs");


// ======================================================
// PRUEBAS DE DEPÓSITOS Y RETIROS
// ======================================================

test("SCRUM-85", async t => {

    // Crear carpeta temporal
    const dir = fs.mkdtempSync(
        path.join(os.tmpdir(), "nequi-")
    );

    const file = path.join(dir, "db.json");


    // Crear base de datos exclusiva para pruebas
    fs.writeFileSync(
        file,
        JSON.stringify({
            users: [
                { id: 1 },
                { id: 2 },
            ],

            accounts: [
                {
                    id: 1,
                    userId: 1,
                    status: "active",
                    balance: 100,
                },
                {
                    id: 2,
                    userId: 1,
                    status: "blocked",
                    balance: 100,
                },
                {
                    id: 3,
                    userId: 2,
                    status: "active",
                    balance: 100,
                },
            ],

            transactions: [],
        })
    );


    // Iniciar servidor temporal
    const server = createApi(file).listen(
        0,
        "127.0.0.1"
    );

    await require("node:events").once(
        server,
        "listening"
    );


    // Limpiar los archivos al terminar
    t.after(() => {
        server.close();

        fs.rmSync(dir, {
            recursive: true,
            force: true,
        });
    });


    // Obtener dirección del servidor temporal
    const url =
        "http://127.0.0.1:" + server.address().port;


    // Leer la base de datos temporal
    const read = () => {
        return JSON.parse(
            fs.readFileSync(file, "utf8")
        );
    };


    // Función auxiliar para realizar operaciones
    const post = (changes = {}) => {
        return fetch(url + "/operations", {
            method: "POST",

            headers: {
                "Content-Type": "application/json",
            },

            body: JSON.stringify({
                userId: 1,
                accountId: 1,
                type: "deposit",
                amount: 50,
                operationId: "prueba-001",
                ...changes,
            }),
        });
    };


    // Guardar estado inicial
    const initial = read();


    // ==================================================
    // 1. MONTOS INVÁLIDOS
    // ==================================================

    for (const amount of [
        0,
        -1,
        1.5,
        "",
        "20",
        null,
        1e20,
    ]) {
        const response = await post({ amount });

        assert.equal(response.status, 400);
    }


    // ==================================================
    // 2. CUENTAS BLOQUEADAS
    // ==================================================

    for (const type of ["deposit", "withdrawal"]) {
        const response = await post({
            type,
            accountId: 2,
        });

        assert.equal(response.status, 409);
    }


    // ==================================================
    // 3. CUENTA DE OTRO USUARIO
    // ==================================================

    assert.equal(
        (await post({ accountId: 3 })).status,
        403
    );


    // ==================================================
    // 4. CUENTA INEXISTENTE
    // ==================================================

    assert.equal(
        (await post({ accountId: 99 })).status,
        404
    );


    // ==================================================
    // 5. SALDO INSUFICIENTE
    // ==================================================

    const insufficientBalance = await post({
        type: "withdrawal",
        amount: 101,
    });

    assert.equal(insufficientBalance.status, 409);


    // Ningún error anterior debe modificar la base de datos
    assert.deepEqual(read(), initial);


    // ==================================================
    // 6. DEPÓSITO Y SOLICITUD DUPLICADA
    // ==================================================

    const pair = await Promise.all([
        post(),
        post(),
    ]);

    assert.deepEqual(
        pair.map(response => response.status).sort(),
        [200, 201]
    );

    assert.deepEqual(
        await pair[0].json(),
        await pair[1].json()
    );


    // El depósito debe ejecutarse una sola vez
    assert.equal(
        read().accounts[0].balance,
        150
    );

    assert.equal(
        read().transactions.length,
        1
    );


    // ==================================================
    // 7. MISMO ID CON UN MONTO DIFERENTE
    // ==================================================

    assert.equal(
        (await post({ amount: 51 })).status,
        409
    );


    // ==================================================
    // 8. RETIRAR EL SALDO COMPLETO
    // ==================================================

    const result = await post({
        type: "withdrawal",
        amount: 150,
        operationId: "prueba-002",
    });

    assert.equal(result.status, 201);

    const receipt = await result.json();

    assert.equal(receipt.balanceAfter, 0);

    assert.equal(receipt.type, "withdrawal");

    assert.equal(receipt.targetAccount, null);

    assert.equal(
        read().transactions.length,
        2
    );


    // ==================================================
    // 9. VERIFICAR SALDO FINAL MEDIANTE LA API
    // ==================================================

    const account = await (
        await fetch(url + "/accounts/1")
    ).json();

    assert.equal(account.balance, 0);
});