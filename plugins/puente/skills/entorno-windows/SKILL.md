---
name: entorno-windows
description: Reglas del entorno de Margel (Windows, PowerShell 5.1, Python, Git con dos cuentas de GitHub). Usar al escribir comandos o pedidos que se ejecutarán en su PC.
user-invocable: false
---

# Entorno de trabajo

- **Sistema:** Windows, laptop Dell. Terminal principal: PowerShell 5.1 (también la terminal de Cursor). Claude Code en Windows ejecuta Bash a través de Git Bash.
- **PowerShell 5.1:** no soporta `&&` ni `||`; encadena con `;` o en líneas separadas. Usa `Get-Content`, `Set-Clipboard`, `Test-Path`, `Move-Item`. Cuidado con comillas dobles dentro de JSON.
- **Python:** usar siempre `python -m pip install ...`. `pip.exe` está bloqueado por una política de control de aplicaciones.
- **Git con dos cuentas:** una personal (**Margelinho**, para proyectos propios y de la universidad) y una de la empresa. Antes de un push, revisa con `/puente:cuenta` que el remote, `user.email` y la llave SSH correspondan al dueño del repo. Para repos personales conviene configurar `user.name`/`user.email` con `--local`.
- **Odoo:** se trabaja con varias versiones (y también proyectos que no son de Odoo). Detecta la versión de cada repo con la skill `odoo`; el trabajo de la empresa puede estar en Odoo.sh.
- **Rutas:** en pedidos y comandos usa rutas relativas al repo; si necesitas absolutas en Windows, usa comillas por los espacios.
