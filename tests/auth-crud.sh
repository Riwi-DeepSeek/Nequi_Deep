#!/usr/bin/env bash
# Pruebas básicas de las operaciones de usuarios usadas por registro e inicio de sesión.
# Usa una copia temporal de db.json y su propio JSON Server en el puerto 3999,
# así que no modifica db.json ni choca con "npm run api".
# Uso (desde la raíz del proyecto): bash tests/auth-crud.sh

set -u
PORT=3999
BASE="http://localhost:${PORT}"
TMP_DIR="$(mktemp -d)"
PASS=0
FAIL=0

if curl -s -o /dev/null "${BASE}/users"; then
  echo "El puerto ${PORT} ya está en uso (¿quedó un JSON Server de una ejecución anterior?)."
  echo "Ciérralo y vuelve a intentar. En Windows: cierra los procesos node.exe desde el Administrador de tareas."
  exit 2
fi

cp db.json "${TMP_DIR}/db.json"
node node_modules/json-server/lib/cli/bin.js --port "${PORT}" "${TMP_DIR}/db.json" >"${TMP_DIR}/server.log" 2>&1 &
SERVER_PID=$!
trap 'kill ${SERVER_PID} 2>/dev/null; rm -rf "${TMP_DIR}"' EXIT

READY=0
for _ in $(seq 1 30); do
  if curl -s -o /dev/null "${BASE}/users"; then READY=1; break; fi
  sleep 0.5
done
if [ "${READY}" -ne 1 ]; then
  echo "JSON Server no arrancó. Registro:"
  cat "${TMP_DIR}/server.log"
  exit 2
fi

echo "Usuarios en la copia de db.json (id:documento):"
curl -s "${BASE}/users" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.parse(s).map(u=>u.id+":"+u.document).join("  ")))'
echo

count() {
  node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.parse(s).length))'
}

check() {
  local name="$1" expected="$2" actual="$3"
  if [ "${expected}" = "${actual}" ]; then
    echo "PASS  ${name}"
    PASS=$((PASS + 1))
  else
    echo "FAIL  ${name} (esperado: ${expected}, obtenido: ${actual})"
    FAIL=$((FAIL + 1))
  fi
}

query_count() {
  curl -s -G "${BASE}/users" "$@" | count
}

status() {
  curl -s -o /dev/null -w "%{http_code}" "$@"
}

echo "== Lectura =="
EXPECTED=$(node -p "require('./db.json').users.length")

check "GET /users devuelve los usuarios semilla" "$EXPECTED" "$(curl -s "${BASE}/users" | count)"
check "Login correcto (laura@correo.com / Demo1234*)" 1 "$(query_count --data-urlencode "email=laura@correo.com" --data-urlencode "password=Demo1234*")"
check "Login con contraseña incorrecta devuelve lista vacía" 0 "$(query_count --data-urlencode "email=laura@correo.com" --data-urlencode "password=incorrecta")"
check "Login con correo inexistente devuelve lista vacía" 0 "$(query_count --data-urlencode "email=nadie@correo.com" --data-urlencode "password=Demo1234*")"
check "Código HTTP de un login fallido es 200 (no es error de red)" 200 "$(status -G "${BASE}/users" --data-urlencode "email=laura@correo.com" --data-urlencode "password=incorrecta")"
check "Correo existente se detecta" 1 "$(query_count --data-urlencode "email=carlos@correo.com")"
check "Correo libre no se detecta" 0 "$(query_count --data-urlencode "email=libre@correo.com")"
check "Documento existente se detecta" 1 "$(query_count --data-urlencode "document=1000000004")"
check "Documento libre no se detecta" 0 "$(query_count --data-urlencode "document=1999999999")"
check "El filtro de correo distingue mayúsculas" 0 "$(query_count --data-urlencode "email=LAURA@correo.com")"
check "Combinar correo y documento de usuarios distintos no sirve (Y lógico)" 0 "$(query_count --data-urlencode "email=laura@correo.com" --data-urlencode "document=1000000002")"
check "GET /users/9999 devuelve 404" 404 "$(status "${BASE}/users/9999")"

echo "== Creación =="
NEW_USER='{"name":"Ana Pérez","document":"1000000005","birthDate":"2000-01-20","email":"ana+1@correo.com","phone":"3000000005","password":"Demo1234*","role":"client","createdAt":"2026-12-13T10:00:00Z"}'
check "POST /users crea el usuario (201)" 201 "$(status -X POST "${BASE}/users" -H 'Content-Type: application/json' -d "${NEW_USER}")"
NEXT_ID=$(node -p "Math.max(...require('./db.json').users.map(u => u.id)) + 1")

check "El nuevo usuario recibe el siguiente id" 1 "$(query_count --data-urlencode "id=$NEXT_ID" --data-urlencode "email=ana+1@correo.com")"
check "Correo con signo + se encuentra si se codifica" 1 "$(query_count --data-urlencode "email=ana+1@correo.com")"
check "Correo con signo + SIN codificar no se encuentra (el + se vuelve espacio)" 0 "$(curl -s "${BASE}/users?email=ana+1@correo.com" | count)"
check "El usuario nuevo puede iniciar sesión" 1 "$(query_count --data-urlencode "email=ana+1@correo.com" --data-urlencode "password=Demo1234*")"
check "Tras crearlo, su correo ya figura como duplicado" 1 "$(query_count --data-urlencode "email=ana+1@correo.com")"
check "Tras crearlo, su documento ya figura como duplicado" 1 "$(query_count --data-urlencode "document=1000000005")"

echo "== JSON Server no valida duplicados =="
check "POST con correo repetido igual se acepta (201): el frontend debe consultar antes" 201 "$(status -X POST "${BASE}/users" -H 'Content-Type: application/json' -d "${NEW_USER}")"
check "Ahora hay dos usuarios con el mismo correo" 2 "$(query_count --data-urlencode "email=ana+1@correo.com")"

echo "== Actualización =="
check "PATCH /users/1 actualiza el teléfono (200)" 200 "$(status -X PATCH "${BASE}/users/1" -H 'Content-Type: application/json' -d '{"phone":"3111111111"}')"
check "PATCH /users/9999 devuelve 404" 404 "$(status -X PATCH "${BASE}/users/9999" -H 'Content-Type: application/json' -d '{"phone":"1"}')"

echo
echo "Resultado: ${PASS} correctas, ${FAIL} fallidas"
[ "${FAIL}" -eq 0 ]
exit $?