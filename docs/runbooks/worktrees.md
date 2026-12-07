# Runbook · Worktrees

Una persona hace front y back: hay **un worktree por rol**, cada uno con su carpeta y su ventana de VS Code. **Nunca dos sesiones de Claude Code sobre la misma carpeta.**

| Carpeta | Rol | Desde |
| --- | --- | --- |
| `C:\lla_estrella_mistica_web\la-estrella-mistica` | Clon principal. Queda en `main`; no se trabaja ahí | 01 |
| `C:\la_estrella_mistica\wt-back` | Back: `apps/api`, `libs/api/*`, infra, CI, `docs/domain/` y las ramas `contracts/*` | 03 |
| `C:\la_estrella_mistica\wt-front` | Front: `apps/tienda`, `apps/panel`, `libs/ui/*` y `libs/data-access` | 03-FRONT |

Los worktrees comparten el historial de git con el clon (un solo `.git`), pero cada uno tiene sus `node_modules`, su caché de Nx y su `.env`.

## Cuándo

**Después de mergear el PR del 02** en GitHub, con Docker Desktop abierto. Los comandos se corren en Git Bash, de a uno.

## 1. Crear los worktrees

Desde el clon, con `main` al día:

```bash
cd /c/lla_estrella_mistica_web/la-estrella-mistica
```

```bash
git switch main
```

```bash
git pull
```

Se crean con `--detach` porque `main` ya está tomada por el clon (git no deja la misma rama en dos worktrees):

```bash
git worktree add --detach /c/la_estrella_mistica/wt-back origin/main
```

```bash
git worktree add --detach /c/la_estrella_mistica/wt-front origin/main
```

## 2. Instalar y copiar el `.env` en cada uno

Los contenedores de Docker son **uno solo para los dos worktrees** (`name: estrella` en `compose.yaml`), así que los dos usan **el mismo `.env`**. No corras `pnpm dev:env` en los worktrees: generaría contraseñas nuevas que no coinciden con el volumen de Postgres.

Si el clon todavía no tiene `.env`:

```bash
cd /c/lla_estrella_mistica_web/la-estrella-mistica && pnpm dev:env
```

Back:

```bash
cd /c/la_estrella_mistica/wt-back
```

```bash
pnpm install --frozen-lockfile
```

```bash
cp /c/lla_estrella_mistica_web/la-estrella-mistica/.env .env
```

Front:

```bash
cd /c/la_estrella_mistica/wt-front
```

```bash
pnpm install --frozen-lockfile
```

```bash
cp /c/lla_estrella_mistica_web/la-estrella-mistica/.env .env
```

## 3. Verificar

```bash
git worktree list
```

Tiene que mostrar las tres carpetas: el clon en `[main]` y los dos worktrees `(detached HEAD)`.

En `wt-back`:

```bash
docker compose up -d --wait
```

```bash
pnpm exec nx run-many -t lint typecheck test
```

```bash
pnpm test:integration
```

En `wt-front`:

```bash
pnpm exec playwright install chromium
```

```bash
pnpm exec nx run-many -t lint typecheck test -p tienda panel ui-kit ui-tokens data-access
```

## 4. Uso diario

- **Abrí una ventana de VS Code por worktree** (`code /c/la_estrella_mistica/wt-back`) y arrancá Claude Code adentro de esa carpeta.
- **Cada prompt empieza en una rama nueva desde `origin/main`.** En el worktree:

  ```bash
  git fetch origin
  ```

  ```bash
  git switch -c back/03-esquema origin/main
  ```

  (en el front, `front/<prompt>-<tema>`).
- **Mantener la rama al día:** `git fetch origin` y `git merge origin/main`, todos los días.
- **Docker Compose se levanta y se baja desde `wt-back`.** Si se corre desde las dos carpetas, Compose recrea el contenedor de Postgres porque cambia la ruta del script de inicio (los datos no se pierden, están en el volumen).
- **Puertos:** el back sirve la API (`pnpm exec nx serve api`, puerto 3000) y el front sirve la tienda o el panel (`nx serve tienda` en el 4200, `nx serve panel` en el 4300). `pnpm dev` levanta las tres apps: no lo corras en los dos worktrees a la vez.
- **Después de un `git merge origin/main` que cambia `pnpm-lock.yaml`:** `pnpm install --frozen-lockfile` en ese worktree.

## 5. Limpiar

Cuando un worktree no se usa más (primero commiteá o descartá sus cambios):

```bash
cd /c/lla_estrella_mistica_web/la-estrella-mistica
```

```bash
git worktree remove /c/la_estrella_mistica/wt-front
```

Si la carpeta se borró a mano:

```bash
git worktree prune
```

Las ramas ya mergeadas se borran aparte:

```bash
git branch -d front/03-tokens
```

**Volver atrás:** un worktree se vuelve a crear con el paso 1 en cualquier momento. No guarda nada que no esté en git, salvo `node_modules`, la caché de Nx y el `.env`.
