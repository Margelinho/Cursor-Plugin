---
name: manejo-resultados
description: Cómo revisar y presentar lo que devuelve Cursor a través de puente (tareas construidas, revisiones y consultas). Usar siempre después de un comando de puente.
user-invocable: false
---

# Manejo de resultados de Cursor

## Después de `construir`
1. Lee la salida: estado, archivos tocados, diffstat y respuesta de Cursor.
2. Revisa el código real, no la respuesta de Cursor: `git diff -- <archivos>` y lee los archivos nuevos. La respuesta de Cursor no prueba que hizo lo que dice.
3. Compara contra cada criterio de aceptación del pedido. Marca cuáles se cumplen.
4. Busca: archivos tocados que no estaban en el pedido, código incompleto (`TODO`, `pass`), dependencias nuevas, secretos, cambios de formato masivos.
5. Ejecuta la verificación del pedido si es segura (tests, linters, scripts locales). No ejecutes nada que toque producción, borre datos o use credenciales.
6. Presenta: veredicto en una línea, criterios cumplidos/no cumplidos, problemas con archivo y línea, y el id para `/puente:deshacer`.
7. Si la tarea falló o quedó a medias, no la termines tú escribiendo el código: propone un pedido de corrección con `--continuar <id>` y pregunta antes de enviarlo.

## Después de `revisar` o `cuestionar`
- Muestra los hallazgos como vienen, ordenados por severidad, con rutas y líneas exactas.
- Mantén lo que Cursor marcó como duda o baja confianza.
- Si no hay hallazgos, dilo claramente.
- CRÍTICO: después de mostrar los hallazgos, DETENTE. No cambies archivos. Pregunta cuáles quiere corregir. Está prohibido aplicar arreglos automáticamente, aunque sean obvios.

## Errores
- Si cursor-agent no está o no hay sesión: indica `/puente:setup` y detente; no improvises otra forma de autenticarte.
- Si se cortó por tiempo: los cambios parciales siguen en el disco. Revisa qué quedó, y ofrece continuar (`--continuar <id>`) o deshacer.
- Muestra solo las líneas útiles del error, no todo el log.
