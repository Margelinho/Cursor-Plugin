# Reglas del proyecto

Este archivo lo leen Cursor y Claude antes de trabajar. Mantenlo corto: solo lo que no cambia.

## Proyecto
- Qué es: <describe el proyecto en una línea>
- Lenguajes y versiones: <ej. Python 3.11, Odoo 17, Node 20>
- Carpetas importantes: <ej. custom_addons/, scripts/, docs/>

## Entorno
- Windows con PowerShell 5.1. Los comandos de ejemplo deben funcionar ahí.
- Instalar paquetes de Python con `python -m pip install ...` (pip.exe está bloqueado).

## Reglas
- No modificar ni leer `.env` ni archivos con credenciales.
- No hacer commit ni push: eso lo decide la persona.
- No agregar dependencias nuevas sin que el pedido lo diga.
- Mantener el estilo del código existente.
- Al terminar, decir qué archivos cambiaste y cómo verificarlo.

## Cómo verificar
- <ej. `python -m pytest`, `python scripts/analisis.py`, actualizar el módulo en Odoo>
