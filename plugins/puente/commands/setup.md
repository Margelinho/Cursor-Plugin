---
description: Revisa que Node, git y cursor-agent estén listos; con --init prepara el repo (AGENTS.md y configuración)
argument-hint: '[--init] [--modelos]'
allowed-tools: Bash(node:*), Read, Edit
---

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/puente.mjs" setup $ARGUMENTS
```

Muestra el resultado. Si falta cursor-agent, da el comando de instalación que aparece y recuerda abrir una terminal nueva y ejecutar `cursor-agent login` (abre el navegador para iniciar sesión, lo hace la persona). No lo instales tú sin permiso.

Si se creó `AGENTS.md`, ofrece completarlo: lee el repo (README, dependencias, estructura) y propone el contenido. Edítalo solo si la persona acepta.
