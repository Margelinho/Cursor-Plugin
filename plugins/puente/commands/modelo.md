---
description: Muestra o cambia el modelo de Cursor por defecto de este proyecto (para construir o para revisar)
argument-hint: '[<modelo>] | [revision <modelo>]'
allowed-tools: Bash(node:*)
---

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/puente.mjs" modelo $ARGUMENTS
```

Atajos: `auto`, `composer`, `rapido`, `sonnet`, `opus`, `gpt`, `gemini`, `grok`. `grok` es `grok-4.7-high-fast`, el modelo por defecto. Cualquier otro id se pasa tal cual. Para ver los modelos de la cuenta: `/puente:setup --modelos`.
