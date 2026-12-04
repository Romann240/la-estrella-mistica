# Runbook · GitHub

## 1. El repo (hecho)

- **Repo:** `Romann240/la-estrella-mistica`, privado.
- **`main`** se creó con un commit inicial (`chore: commit inicial`) para que las ramas tengan de dónde salir.
- Se trabaja en ramas `back/*`, `front/*` y `contracts/*`, siempre desde `main` (ver [`CLAUDE.md`](../../CLAUDE.md)).

No hay que hacer nada más acá.

## 2. Protección de `main`

**Se activa después del merge del 02**, cuando exista la CI con el check `ci`. Si se activa antes, ningún PR se puede mergear porque el check requerido no existe.

Desde la web, con una cuenta con permisos de administrador del repo:

1. Abrí `https://github.com/Romann240/la-estrella-mistica/settings/branches`.
2. En **Branch protection rules**, tocá **Add rule** (o **Add classic branch protection rule**). Si GitHub te ofrece **Rulesets**, sirve igual: creá un ruleset para la rama `main` con las mismas opciones.
3. **Branch name pattern:** `main`.
4. Marcá:
   - **Require a pull request before merging.**
   - **Require status checks to pass before merging**, y buscá y agregá el check `ci`.
   - **Require branches to be up to date before merging.**
   - **Require review from Code Owners** (cuando exista `CODEOWNERS`, que crea el 02).
   - **Do not allow bypassing the above settings.**
5. Dejá **sin** marcar "Allow force pushes" y "Allow deletions".
6. Guardá con **Create** o **Save changes**.

**Cómo verificar:** `git push origin main` desde una rama local tiene que fallar con un error de rama protegida.

> Como hay una sola persona en el equipo, "Require approvals" con 1 aprobación bloquearía tus propios PR (GitHub no deja aprobar el PR propio). El detalle final (aprobaciones, CODEOWNERS y el nombre exacto del check) es A COMPLETAR EN EL 02.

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
