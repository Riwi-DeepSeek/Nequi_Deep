const test = require("node:test");

const assert = require("node:assert/strict");

const fs = require("node:fs");

const os = require("node:os");

const path = require("node:path");

const { once } = require("node:events");

const createApi = require("../server/api.cjs");


// ======================================================
// PRUEBAS DE GESTIÓN DE CUENTAS
// ======================================================

test("SCRUM-84: cuentas y operaciones", async t => {

    // Crear base de datos temporal
    const dir = fs.mkdtempSync(
        path.join(os.tmpdir(), "nequi84-")
    );

    const file = path.join(dir, "db.json");

    fs.writeFileSync(
        file,
        JSON.stringify({
            users: [
                { id: 1 },
                { id: 2 },
            ],

            accounts: [],

            transactions: [],

            pockets: [],
        })
    );


    // Iniciar servidor temporal
    const server = createApi(file).listen(
        0,
        "127.0.0.1"
    );

    await once(server, "listening");


    // Limpiar recursos al finalizar
    t.after(() => {
        server.close();

        fs.rmSync(dir, {
            recursive: true,
            force: true,
        });
    });


    const base =
        "http://127.0.0.1:" + server.address().port;


    // ==================================================
    // FUNCIONES AUXILIARES
    // ==================================================

    const read = () => {
        return JSON.parse(
            fs.readFileSync(file, "utf8")
        );
    };


    async function send(method, route, body, expected) {
        const response = await fetch(base + route, {
            method,

            headers: {
                "Content-Type": "application/json",
            },

            body: JSON.stringify(body),
        });

        const data = await response.json();

        assert.equal(
            response.status,
            expected,
            JSON.stringify(data)
        );

        return data;
    }


    // ==================================================
    // 1. VALIDAR APERTURAS INCORRECTAS
    // ==================================================

    const open = {
        userId: 1,
        type: "savings",
    };

    await send(
        "POST",
        "/accounts",
        {
            ...open,
            type: "otro",
        },
        400
    );

    await send(
        "POST",
        "/accounts",
        {
            ...open,
            userId: 99,
        },
        404
    );

    assert.equal(read().accounts.length, 0);


    // ==================================================
    // 2. CREAR CUENTA DE AHORROS
    // ==================================================

    const a = await send(
        "POST",
        "/accounts",
        {
            ...open,

            // El backend debe ignorar estos valores
            balance: 999,
            status: "blocked",
            number: "123",
        },
        201
    );


    // ==================================================
    // 3. CREAR CUENTA CORRIENTE
    // ==================================================

    const b = await send(
        "POST",
        "/accounts",
        {
            ...open,
            type: "checking",
        },
        201
    );


    // ==================================================
    // 4. COMPROBAR DATOS GENERADOS
    // ==================================================

    assert.match(a.number, /^4[0-9]{9}$/);

    assert.notEqual(a.number, b.number);

    assert.equal(a.balance, 0);

    assert.equal(a.status, "active");

    assert.equal(b.type, "checking");


    // ==================================================
    // 5. PREPARAR SALDOS DE PRUEBA
    // ==================================================

    const route = "/accounts/" + a.id;

    const block = {
        userId: 1,
        status: "blocked",
    };

    await send(
        "PATCH",
        route,
        { balance: 100 },
        200
    );

    await send(
        "PATCH",
        "/accounts/" + b.id,
        { balance: 100 },
        200
    );


    // ==================================================
    // 6. RECHAZAR MODIFICACIONES INCORRECTAS
    // ==================================================

    await send(
        "PATCH",
        route,
        { status: "blocked" },
        400
    );

    await send(
        "PUT",
        route,
        a,
        405
    );


    // ==================================================
    // 7. RECHAZAR CUENTA AJENA
    // ==================================================

    await send(
        "PATCH",
        route + "/status",
        {
            ...block,
            userId: 2,
        },
        403
    );


    // ==================================================
    // 8. RECHAZAR ESTADO INVÁLIDO
    // ==================================================

    await send(
        "PATCH",
        route + "/status",
        {
            ...block,
            status: "otro",
        },
        400
    );


    // ==================================================
    // 9. RECHAZAR CUENTA INEXISTENTE
    // ==================================================

    await send(
        "PATCH",
        "/accounts/999/status",
        block,
        404
    );


    // ==================================================
    // 10. BLOQUEAR CUENTA
    // ==================================================

    const locked = await send(
        "PATCH",
        route + "/status",
        {
            ...block,
            balance: 0,
        },
        200
    );

    // El bloqueo debe conservar el saldo
    assert.equal(locked.balance, 100);

    assert.equal(locked.status, "blocked");

    const before = read();


    // ==================================================
    // 11. REPETIR BLOQUEO
    // ==================================================

    await send(
        "PATCH",
        route + "/status",
        block,
        200
    );


    // ==================================================
    // 12. IMPEDIR CAMBIOS DIRECTOS DE SALDO
    // ==================================================

    await send(
        "PATCH",
        route,
        { balance: 0 },
        409
    );


    // ==================================================
    // 13. IMPEDIR DEPÓSITOS Y RETIROS
    // ==================================================

    for (const type of ["deposit", "withdrawal"]) {
        await send(
            "POST",
            "/operations",
            {
                userId: 1,
                accountId: a.id,
                type,
                amount: 10,
                operationId: "prueba-" + type,
            },
            409
        );
    }


    // ==================================================
    // 14. IMPEDIR TRANSFERENCIAS DESDE CUENTA BLOQUEADA
    // ==================================================

    const transfer = {
        userId: 1,
        fromAccountId: a.id,
        toAccountNumber: b.number,
        amount: 10,
        operationId: "transfer-84",
    };

    await send(
        "POST",
        "/transfers",
        transfer,
        409
    );


    // ==================================================
    // 15. IMPEDIR RECEPCIÓN DE TRANSFERENCIAS
    // ==================================================

    await send(
        "POST",
        "/transfers",
        {
            ...transfer,
            fromAccountId: b.id,
            toAccountNumber: a.number,
        },
        409
    );


    // Ninguna operación rechazada debe modificar los datos
    assert.deepEqual(read(), before);


    // ==================================================
    // 16. DESBLOQUEAR CUENTA
    // ==================================================

    await send(
        "PATCH",
        route + "/status",
        {
            userId: 1,
            status: "active",
        },
        200
    );


    // ==================================================
    // 17. PERMITIR TRANSFERENCIA TRAS DESBLOQUEO
    // ==================================================

    await send(
        "POST",
        "/transfers",
        transfer,
        201
    );


    // ==================================================
    // 18. COMPROBAR SALDOS Y MOVIMIENTOS
    // ==================================================

    assert.deepEqual(
        read().accounts.map(account => account.balance),
        [90, 110]
    );

    assert.equal(
        read().transactions.length,
        2
    );


    // Verificar que otras colecciones se conserven
    assert.deepEqual(
        read().pockets,
        []
    );
});