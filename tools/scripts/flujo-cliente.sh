#!/usr/bin/env sh
# Flujo del cliente con curl: registro, código en Mailpit, verificación e ingreso.
set -e
API=http://localhost:3000/api/v1
JAR="${JAR:-./cookies-estrella.txt}"
EMAIL="${EMAIL:-cliente.ejemplo@example.com}"
rm -f "$JAR"

# 1. Token CSRF (cookie XSRF-TOKEN) y el mismo valor en el header de cada POST.
curl -s -c "$JAR" -b "$JAR" "$API/auth/csrf" -o /dev/null
CSRF=$(awk '$6 == "XSRF-TOKEN" { print $7 }' "$JAR")

# 2. Registro (abre la sesión em_sid; el email queda sin verificar).
curl -s -c "$JAR" -b "$JAR" -H "X-XSRF-TOKEN: $CSRF" -H 'Content-Type: application/json' \
  -d "{\"fullName\":\"Persona Ejemplo\",\"email\":\"$EMAIL\",\"phone\":\"11 4321-0000\",\"password\":\"contraseña-de-ejemplo\"}" \
  "$API/auth/customer/register"; echo

# 3. El código, del último email que recibió Mailpit (http://localhost:8025).
sleep 1
CODE=$(curl -s http://localhost:8025/api/v1/message/latest | sed -n 's/.*"Subject":"[^"]*: \([0-9]\{6\}\)".*/\1/p')
echo "código: $CODE"

# 4. Verificación del email.
curl -s -c "$JAR" -b "$JAR" -H "X-XSRF-TOKEN: $CSRF" -H 'Content-Type: application/json' \
  -d "{\"code\":\"$CODE\"}" "$API/auth/customer/verify-email"; echo

# 5. Salir y volver a entrar con email y contraseña.
curl -s -c "$JAR" -b "$JAR" -H "X-XSRF-TOKEN: $CSRF" -X POST "$API/auth/customer/logout" -o /dev/null -w 'logout: %{http_code}\n'
curl -s -c "$JAR" -b "$JAR" -H "X-XSRF-TOKEN: $CSRF" -H 'Content-Type: application/json' \
  -d "{\"email\":\"$EMAIL\",\"password\":\"contraseña-de-ejemplo\"}" "$API/auth/customer/login"; echo

# 6. La cuenta con la sesión.
curl -s -b "$JAR" "$API/me"; echo
