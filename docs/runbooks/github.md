# Runbook · GitHub

## 1. El repo (hecho)

- **Repo:** `Romann240/la-estrella-mistica`, privado.
- **`main`** se creó con un commit inicial (`chore: commit inicial`) para que las ramas tengan de dónde salir.
- Se trabaja en ramas `back/*`, `front/*` y `contracts/*`, siempre desde `main` (ver [`CLAUDE.md`](../../CLAUDE.md)).

No hay que hacer nada más acá.

## 2. Protección de `main`

**Cuándo:** después de mergear el PR del 02, cuando la CI ya corrió al menos una vez (si no, GitHub no ofrece el check `ci` para elegirlo).

**Qué tiene que quedar:**

- A `main` se entra solo por PR.
- El check `ci` en verde es obligatorio. Es el job que agrupa `checks`, `integration` y `e2e` del workflow `.github/workflows/ci.yml`.
- Sin push directo, sin force push y sin borrar la rama.
- `CODEOWNERS` asigna la revisión por carpeta.

### Antes de empezar: dos salvedades

1. **Plan de GitHub.** En un repo **privado** de una cuenta personal, las reglas de protección y los rulesets **solo están disponibles con GitHub Pro** (o con una organización en Team). Con el plan gratuito, la pantalla aparece pero las reglas no se aplican. Si no tenés Pro, la decisión es A VALIDAR: pasar a Pro, o seguir sin protección hasta tenerlo y respetar las reglas a mano.
2. **Revisión de Code Owners con una sola persona.** GitHub no deja aprobar el PR propio. Si marcás "Require review from Code Owners", **ningún PR se puede mergear** mientras seas el único dueño. Por eso `CODEOWNERS` queda escrito (asigna la revisión automáticamente) pero la exigencia se activa recién cuando haya dos personas (A VALIDAR).

### Pasos (con un ruleset)

Desde la web, con una cuenta administradora del repo:

1. Abrí `https://github.com/Romann240/la-estrella-mistica/settings/rules`.
2. Tocá **New ruleset** y después **New branch ruleset**.
3. **Ruleset name:** `main`. **Enforcement status:** **Active**.
4. **Bypass list:** dejala vacía.
5. **Target branches:** **Add target** → **Include default branch** (es `main`).
6. En **Branch rules**, marcá:
   - **Restrict deletions.**
   - **Block force pushes.**
   - **Require a pull request before merging**, con **Required approvals: 0**. Dejá **sin** marcar "Require review from Code Owners" (ver la salvedad 2).
   - **Require status checks to pass**: marcá **Require branches to be up to date before merging**, tocá **Add checks** y elegí `ci` (puede aparecer como `ci` con el ícono de GitHub Actions).
7. Tocá **Create**.

Si preferís la pantalla clásica (`/settings/branches` → **Add classic branch protection rule**, patrón `main`), las opciones equivalentes son: "Require a pull request before merging" (0 aprobaciones), "Require status checks to pass before merging" con `ci` y "Require branches to be up to date", "Do not allow bypassing the above settings", y sin "Allow force pushes" ni "Allow deletions".

### Cómo verificar

1. En una rama local cualquiera:

   ```bash
   git push origin HEAD:main
   ```

   Tiene que fallar con un error de rama protegida (`GH013` o `protected branch`).
2. Abrí un PR de prueba: el botón **Merge** tiene que quedar bloqueado hasta que el check `ci` termine en verde.

### Cuando haya dos personas

1. Cambiá los dueños en `.github/CODEOWNERS` (back y front por separado) en un PR.
2. En el ruleset, subí **Required approvals** a 1 y marcá **Require review from Code Owners**.

### Volver atrás

En `settings/rules`, abrí el ruleset `main` y cambiá **Enforcement status** a **Disabled** (o borralo).

## 3. Abrir un PR en borrador desde la web

El CLI `gh` no está instalado, así que los PR se abren desde la web.

1. Pusheá la rama:

   ```bash
   git push -u origin <rama>
   ```

2. Abrí el link de comparación (cambiá `<rama>` por el nombre real):

   ```
   https://github.com/Romann240/la-estrella-mistica/compare/main...<rama>?expand=1
   ```

   También aparece un botón **Compare & pull request** en la página del repo durante un rato después del push.
3. Revisá que la base sea `main` y la comparación sea tu rama.
4. Poné el **título** que pide el prompt (Conventional Commits, en español).
5. En la descripción, pegá el resumen de la entrega de Claude Code: qué se hizo, cómo se probó y si toca contratos.
6. Abrí el desplegable del botón verde **Create pull request** y elegí **Create draft pull request**.
7. Cuando esté listo para mergear (CI en verde y revisado), tocá **Ready for review** y después **Merge**.

**Mantener la rama al día** (todos los días):

```bash
git fetch origin
```

```bash
git merge origin/main
```
