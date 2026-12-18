const test = require("node:test");
const assert = require("node:assert/strict");

const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");

const { once } = require("node:events");

const createApi = require("../server/api.cjs");

const {
    hashPassword,
} = require("../server/passwords.cjs");

// ======================================================
// PRUEBAS SCRUM-88
// ======================================================

test(
    "SCRUM-88: historial privado, filtros y páginas",
    async t => {


        // ----------------------------------------------
        // CREAR DIRECTORIO TEMPORAL
        // ----------------------------------------------

        const dir = fs.mkdtempSync(
            path.join(os.tmpdir(), "history-")
        );

        const file = path.join(
            dir,
            "db.json"
        );


        // ----------------------------------------------
        // CREAR MOVIMIENTOS
        // ----------------------------------------------

        const transactions = Array.from(
            { length: 11 },
            (_, i) => ({
                id: i + 1,
                accountId: 1,
                type: "deposit",
                date: "2026-12-17T04:59:59Z",
            })
        );


        transactions.push(
            {
                id: 12,
                accountId: 2,
                type: "withdrawal",
                date: "2026-12-17T05:00:00Z",
            },
            {
                id: 13,
                accountId: 3,
                type: "deposit",
                date: "2026-12-18T05:00:00Z",
            }
        );


        // ----------------------------------------------
        // BASE DE DATOS TEMPORAL
        // ----------------------------------------------

        fs.writeFileSync(
            file,
            JSON.stringify({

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
                    {
                        id: 1,
                        userId: 1,
                    },
                    {
                        id: 2,
                        userId: 1,
                        number: "4000000002",
                        status: "blocked",
                    },
                    {
                        id: 3,
                        userId: 2,
                    },
                ],

                transactions,
            })
        );


        // ----------------------------------------------
        // INICIAR SERVIDOR TEMPORAL
        // ----------------------------------------------

        const server = createApi(file).listen(
            0,
            "127.0.0.1"
        );

        await once(server, "listening");


        t.after(() => {

            server.close();

            fs.rmSync(dir, {
                recursive: true,
                force: true,
            });
        });


        const url =
            "http://127.0.0.1:" +
            server.address().port;


        // ----------------------------------------------
        // 1. RECHAZAR CONSULTAS SIN SESIÓN
        // ----------------------------------------------

        assert.equal(
            (
                await fetch(url + "/transactions")
            ).status,
            401
        );


        // ----------------------------------------------
        // 2. INICIAR SESIÓN
        // ----------------------------------------------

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


        const headers = {
            Authorization: "Bearer " + token,
        };


        const get = query => fetch(
            url + "/transactions" + query,
            { headers }
        );


        // ----------------------------------------------
        // 3. CONSULTAR MOVIMIENTOS PROPIOS
        // ----------------------------------------------

        const first = await get("");

        assert.equal(
            first.headers.get("X-Total-Count"),
            "12"
        );

        const rows = await first.json();


        // ----------------------------------------------
        // 4. PAGINAR DE DIEZ EN DIEZ
        // ----------------------------------------------

        assert.equal(rows.length, 10);


        // ----------------------------------------------
        // 5. ORDEN DESCENDENTE
        // ----------------------------------------------

        assert.equal(rows[0].id, 12);


        // ----------------------------------------------
        // 6. NÚMERO DE CUENTA RELACIONADA
        // ----------------------------------------------

        assert.equal(
            rows[0].accountNumber,
            "4000000002"
        );


        // ----------------------------------------------
        // 7. CONSULTAR CUENTA BLOQUEADA
        // ----------------------------------------------

        assert.equal(
            (
                await get("?accountId=2")
            ).headers.get("X-Total-Count"),
            "1"
        );


        // ----------------------------------------------
        // 8. OCULTAR CONTRASEÑA
        // ----------------------------------------------

        const profile = await (
            await fetch(
                url + "/users/1",
                { headers }
            )
        ).json();

        assert.equal(
            "password" in profile,
            false
        );


        // ----------------------------------------------
        // 9. VALIDAR CAMBIO DE CONTRASEÑA
        // ----------------------------------------------

        const patch = currentPassword => fetch(
            url + "/users/1",
            {
                method: "PATCH",

                headers: {
                    ...headers,
                    "Content-Type": "application/json",
                },

                body: JSON.stringify({
                    currentPassword,
                    password: "Nueva123!",
                }),
            }
        );


        assert.equal(
            (await patch("incorrecta")).status,
            403
        );

        assert.equal(
            (await patch("demo")).status,
            200
        );


        // ----------------------------------------------
        // 10. SEGUNDA PÁGINA
        // ----------------------------------------------

        const second = await get("?_page=2");

        const secondRows = await second.json();

        assert.deepEqual(
            secondRows.map(row => row.id),
            [2, 1]
        );


        // ----------------------------------------------
        // 11. RECHAZAR CUENTAS AJENAS
        // ----------------------------------------------

        assert.equal(
            (
                await get("?accountId=1&accountId=3")
            ).status,
            403
        );


        // ----------------------------------------------
        // 12. FILTRAR POR TIPO Y FECHA
        // ----------------------------------------------

        const filtered = await get(
            "?type=deposit&from=2026-12-16&to=2026-12-16"
        );

        assert.equal(
            filtered.headers.get("X-Total-Count"),
            "11"
        );


        // ----------------------------------------------
        // 13. HISTORIAL VACÍO
        // ----------------------------------------------

        assert.deepEqual(
            await (
                await get("?type=transfer_sent")
            ).json(),
            []
        );


        // ----------------------------------------------
        // 14. RECHAZAR PARÁMETROS INVÁLIDOS
        // ----------------------------------------------

        for (const q of [
            "userId=2",
            "type=fake",
            "from=2026-02-30",
            "_page=0",
            "_limit=11",
            "from=2026-12-17&to=2026-12-16",
        ]) {

            assert.equal(
                (await get("?" + q)).status,
                400,
                q
            );
        }


        // ----------------------------------------------
        // 15. RESTRINGIR CONSULTAS GENÉRICAS
        // ----------------------------------------------

        for (const route of [
            "/db",
            "/transactions/13",
            "/accounts/3/transactions",
            "/accounts?_embed=transactions",
        ]) {

            assert.equal(
                (await fetch(url + route)).status,
                403
            );
        }


        // ----------------------------------------------
        // 16. CERRAR SESIÓN
        // ----------------------------------------------

        await fetch(
            url + "/sessions",
            {
                method: "DELETE",
                headers,
            }
        );

        assert.equal(
            (await get("")).status,
            401
        );
    }
);