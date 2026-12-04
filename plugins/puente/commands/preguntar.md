---
description: Consulta rápida a Cursor en modo solo lectura, para tener una segunda opinión
argument-hint: '[--model <modelo>] <pregunta>'
allowed-tools: Read, Write, Bash(node:*)
---

Pregunta: $ARGUMENTS

Si la pregunta es larga o tiene comillas, guárdala con `Write` en `.puente/pedidos/pregunta-<fecha>.md` y usa `--pedido`. Ejecuta con `timeout: 600000`:

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/puente.mjs" preguntar [--model <modelo>] --pedido ".puente/pedidos/<archivo>.md"
```

Muestra la respuesta de Cursor. Luego da tu opinión en una sección aparte: en qué coincides, en qué no y por qué.
