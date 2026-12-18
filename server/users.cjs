// ======================================================
// SCRUM-79 — GESTIÓN DE USUARIOS
// ======================================================

const {
    hashPassword,
    verifyPassword,
} = require("./passwords.cjs");


module.exports = function users(app, db, sessions) {

    app.use("/users", async (req, res, next) => {


        const fail = (status, message) => {
            return res.status(status).json({
                message,
            });
        };


        const body = req.body || {};

        const creating =
            req.method === "POST" &&
            req.path === "/";


        // ==============================================
        // CONSULTAR USUARIOS
        // ==============================================

        if (["GET", "HEAD"].includes(req.method)) {

            const allowed = [
                "id",
                "email",
                "phone",
                "document",
            ];

            if (
                Object.keys(req.query).some(
                    key => !allowed.includes(key)
                )
            ) {
                return fail(
                    400,
                    "Consulta inválida."
                );
            }

            return next();
        }


        // ==============================================
        // VALIDAR AUTORIZACIÓN
        // ==============================================

        if (
            !creating &&
            !(
                req.method === "PATCH" &&
                req.owner &&
                req.path === "/" + req.owner.id
            )
        ) {
            return fail(
                403,
                "Operación no autorizada."
            );
        }


        try {


            // ==========================================
            // CAMPOS PERMITIDOS
            // ==========================================

            const keys = creating

                ? [
                    "name",
                    "document",
                    "birthDate",
                    "phone",
                    "email",
                ]

                : [
                    "name",
                    "phone",
                ];


            const changes = {};


            for (const key of keys) {

                if (
                    !creating &&
                    !(key in body)
                ) {
                    continue;
                }


                if (
                    typeof body[key] !== "string" ||
                    !body[key].trim()
                ) {
                    return fail(
                        400,
                        "Campo inválido: " + key
                    );
                }


                changes[key] = body[key].trim();
            }


            // ==========================================
            // CONFIGURAR NUEVO USUARIO
            // ==========================================

            if (creating) {

                changes.email =
                    changes.email.toLowerCase();

                changes.role = "client";

                changes.createdAt =
                    new Date().toISOString();

            } else if (

                Object.keys(body).some(key =>
                    ![
                        "name",
                        "phone",
                        "password",
                        "currentPassword",
                    ].includes(key)
                )

            ) {
                return fail(
                    400,
                    "Campo no autorizado."
                );
            }


            // ==========================================
            // VALIDAR Y HASHEAR CONTRASEÑA
            // ==========================================

            const oldHash =
                req.owner?.passwordHash;


            if (
                creating ||
                "password" in body
            ) {

                const pass = body.password;


                // Validar requisitos mínimos

                if (
                    typeof pass !== "string" ||
                    [...pass].length < 8 ||
                    [...pass].length > 128 ||
                    !/\p{Lu}/u.test(pass) ||
                    !/\p{Ll}/u.test(pass) ||
                    !/[0-9]/.test(pass) ||
                    !/[\p{P}\p{S}]/u.test(pass)
                ) {
                    return fail(
                        400,
                        "Revisa los requisitos de contraseña."
                    );
                }


                // Si está cambiando la contraseña,
                // verificar primero la contraseña actual

                if (
                    !creating &&
                    !await verifyPassword(
                        body.currentPassword,
                        oldHash
                    )
                ) {
                    return fail(
                        403,
                        "La contraseña actual es incorrecta."
                    );
                }


                // Generar hash de la nueva contraseña

                changes.passwordHash =
                    await hashPassword(pass);
            }


            // ==========================================
            // CONSULTAR ESTADO ACTUAL
            // ==========================================

            const state = db.getState();

            const list = state.users;


            const id = creating

                ? Math.max(
                    0,
                    ...list.map(user => user.id)
                ) + 1

                : req.owner.id;


            const current = list.find(
                user => user.id === id
            );


            // Comprobar que la sesión y la contraseña
            // no cambiaron durante el cálculo del hash

            if (
                !creating &&
                (
                    !current ||
                    current.passwordHash !== oldHash ||
                    !sessions.has(req.sessionToken)
                )
            ) {
                return fail(
                    401,
                    "Vuelve a iniciar sesión."
                );
            }


            // ==========================================
            // EVITAR DATOS DUPLICADOS
            // ==========================================

            if (
                list.some(user =>
                    user.id !== id &&

                    [
                        "email",
                        "document",
                        "phone",
                    ].some(key =>

                        changes[key] !== undefined &&
                        user[key] === changes[key]
                    )
                )
            ) {
                return fail(
                    409,
                    "Correo, documento o celular ya registrado."
                );
            }


            // ==========================================
            // CONSTRUIR USUARIO
            // ==========================================

            const user = {
                ...current,
                ...changes,
                id,
            };


            const updated = creating

                ? [...list, user]

                : list.map(item =>
                    item.id === id
                        ? user
                        : item
                );


            // ==========================================
            // GUARDAR CAMBIOS
            // ==========================================

            try {

                db.setState({
                    ...state,
                    users: updated,
                }).write();

            } catch {

                db.setState(state);

                return fail(
                    500,
                    "No se pudo guardar el usuario."
                );
            }


            // ==========================================
            // INVALIDAR OTRAS SESIONES AL CAMBIAR CLAVE
            // ==========================================

            if (
                !creating &&
                changes.passwordHash
            ) {

                for (const [token, session] of sessions) {

                    if (
                        session.id === id &&
                        token !== req.sessionToken
                    ) {
                        sessions.delete(token);
                    }
                }
            }


            // ==========================================
            // DEVOLVER USUARIO SIN CONTRASEÑAS NI HASH
            // ==========================================

            const {
                passwordHash,
                password,
                currentPassword,
                ...visible
            } = user;


            return res.status(
                creating ? 201 : 200
            ).json(visible);


        } catch {

            return fail(
                500,
                "No se pudo procesar el usuario."
            );
        }
    });
};