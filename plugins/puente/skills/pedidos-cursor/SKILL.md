---
name: pedidos-cursor
description: Cómo escribir un pedido claro y completo para que Cursor (cursor-agent) construya una tarea sin adivinar. Usar antes de delegar con puente, o cuando Claude quiere proponer delegar a Cursor una tarea de código bien delimitada.
---

# Pedidos para Cursor

Cursor solo sigue indicaciones: no tiene memoria de la conversación ni del proyecto, salvo lo que diga `AGENTS.md`. Cada pedido debe poder ejecutarse sin preguntar nada.

## Plantilla

```markdown
# Tarea: <título corto>

## Objetivo
<qué debe quedar funcionando, en 1–3 frases>

## Rama
Trabaja en la rama `<rama>`, que ya está activa. No cambies de rama ni crees ramas nuevas.

## Contexto
<lo mínimo que necesita saber: cómo funciona hoy, funciones o modelos relacionados, decisiones ya tomadas>

## Archivos
- Modificar: `ruta/a.py` (qué cambiar)
- Crear: `ruta/nuevo.py`
- No tocar: `ruta/otra/` , `.env`

## Pasos
1. ...
2. ...

## Criterios de aceptación
- [ ] ...
- [ ] ...

## Verificación
<comando exacto para comprobarlo, ej. `python -m pytest tests/test_x.py`>

## Al terminar
Resume en español qué archivos cambiaste y cualquier duda o supuesto que tomaste. No hagas commit.
```

## Reglas

- **Tamaño:** máximo ~5 pasos, ~10 archivos y 2 capas (por ejemplo modelo + vista). Si es más, divide en varias tareas y revisa entre cada una.
- **Concreto:** rutas exactas, nombres de funciones, campos y tipos. Nada de "mejora el código".
- **Decisiones tomadas:** si ya elegiste librería, nombre o enfoque, dilo. Cursor no debe elegir arquitectura.
- **Rama y versiones:** di siempre en qué rama se trabaja y las versiones que importan (por ejemplo Odoo 16, Python 3.10). Cursor no las deduce.
- **Límites explícitos:** qué no tocar, sin dependencias nuevas salvo que lo pidas, sin commit ni push.
- **No repitas `AGENTS.md`:** Cursor ya lo lee. Solo agrega lo específico de la tarea.
- **Sin secretos:** nunca pegues tokens, contraseñas ni el contenido de `.env` en el pedido.
- **Para continuar una tarea** (`--continuar <id>`), el pedido puede ser corto: solo lo que falta o lo que hay que corregir.
- **Idioma:** el pedido en español; nombres de código como estén en el proyecto.

## Cuándo no delegar

- Cambios de 1–3 líneas: más rápido hacerlo directo (si la persona quiere).
- Tareas donde todavía no está claro qué hacer: primero piensa o usa `/puente:preguntar`.
- Operaciones con datos reales, servidores de producción o credenciales.
