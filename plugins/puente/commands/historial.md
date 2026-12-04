---
description: Muestra las últimas tareas que se delegaron a Cursor en este repo
argument-hint: '[cantidad]'
allowed-tools: Bash(node:*)
---

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/puente.mjs" historial $ARGUMENTS
```

Muestra la tabla tal cual. El detalle de cada tarea está en `.puente/tareas/<id>.md`.
