---
description: Revisa con qué cuenta de GitHub, email y llave SSH trabaja este repo antes de hacer push
allowed-tools: Bash(node:*), Bash(git:*)
---

Ejecuta desde el repo:

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/puente.mjs" cuenta
```

Muestra el resultado. Si la cuenta, el email o la llave no coinciden con el dueño del repo, explica el riesgo y da los comandos exactos para corregirlo (por ejemplo `git config --local user.email ...`, o cambiar el remote a un alias de `~/.ssh/config`). No los ejecutes sin permiso. Recuerda que la persona tiene una cuenta personal (Margelinho) y una de empresa.
