# ASPV Frontend

Cliente web estático del sistema ASPV. Proporciona las vistas de inicio de sesión, expedientes, análisis, nómina, cobranza, calendario, chat, Muro Global y rastreo; consume la API REST y Socket.IO de `aspv-backend`.

## Stack y funcionamiento

- HTML5, CSS3 y JavaScript del navegador (ES6+); sin framework, bundler ni paso de compilación.
- Dependencias declaradas en `package.json`: `socket.io-client` y `lucide`.
- Las páginas cargan Socket.IO desde CDN; otras bibliotecas externas observadas en los HTML son FullCalendar, jsPDF/jsPDF-AutoTable, SheetJS, Flatpickr y Leaflet.
- `vendor/lucide.min.js` e `js/icons.js` proporcionan la integración de iconos.
- El cliente guarda sesión y preferencias en `localStorage`. Las rutas/páginas incluyen algunas comprobaciones de rol del lado del navegador; la autorización real de las operaciones corresponde al backend.

## Páginas

| Archivo | Función |
|---|---|
| `login.html` | Inicio de sesión y flujo de términos. |
| `inicio.html` | Inicio y tarjetas de módulos filtradas por rol. |
| `index.html` | Expedientes del ajustador, captura y documentos. |
| `resumen.html` | Revisión, estados y análisis de expedientes. |
| `pagos.html` | Nómina, tarifas y exportaciones. |
| `cobranza.html` | Facturación y seguimiento de cobranza. |
| `calendario.html` | Eventos y recordatorios. |
| `chat.html` | Mensajería privada. |
| `muro.html` | Muro Global y comentarios. |
| `rastreo.html` | Rastreo operativo en vivo. |
| `admin.html` | Gestión de usuarios y equipo. |

## Estructura

```text
aspv-frontend/
├── assets/img/       # Identidad gráfica
├── css/              # Hoja de estilos y temas
├── js/               # Lógica por página y utilidades compartidas
├── vendor/           # Recursos JavaScript locales, incluidos iconos
├── *.html            # Páginas raíz para conservar las rutas actuales
├── package.json      # Dependencias npm; no contiene un build
└── README.md
```

Los archivos de `js/` siguen el nombre de la página cuando aplica: `app.js`, `inicio.js`, `resumen.js`, `pagos.js`, `cobranza.js`, `calendario.js`, `chat.js`, `muro.js`, `rastreo.js` y `admin.js`. `zip-expediente.js`, `chat-badge.js` e `icons.js` son utilidades compartidas. El flujo de login operativo está embebido en `login.html`; `js/login.js` también existe, pero no es el script que carga esa página.

## Variables de entorno

El frontend **no consume variables de entorno ni tiene `.env.example`**. La URL de API y la conexión Socket.IO se encuentran en los archivos JavaScript/HTML; no hay una configuración centralizada para cambiarlas durante el despliegue. La configuración actual apunta al entorno de API usado por la aplicación. Para desarrollo local, el backend debe estar accesible desde el navegador y la URL de API del cliente debe corresponder con ese servidor.

`npm install` instala las dependencias de `package.json`, pero las páginas siguen cargando varias bibliotecas desde CDN y necesitan acceso a esos servicios externos.

## Desarrollo local

1. Instala Node.js/npm y las dependencias:

   ```bash
   npm install
   ```

2. Inicia `aspv-backend` con su configuración MySQL.
3. Sirve la carpeta como sitio estático, por ejemplo con Live Server, el servidor integrado de WebStorm o:

   ```bash
   npx serve .
   ```

4. Abre `login.html` desde el origen servido.

No hay scripts de build, lint ni pruebas configuradas; el script `npm test` es un marcador que termina con error. Para las funciones en tiempo real, el backend y el origen servido deben permitir la conexión Socket.IO/CORS.

## Despliegue

El sitio se publica en **Cloudflare Pages** como contenido estático. No requiere compilación: usa la raíz del repositorio como directorio de salida y deja vacío el comando de build. Publica los HTML, `css/`, `js/`, `assets/` y `vendor/` respetando sus rutas relativas. El proyecto no incluye una configuración de Pages versionada; el proyecto de Cloudflare determina la rama y ajustes de publicación.

La dirección de API no se inyecta en build desde variables de entorno; las referencias actuales están en el código del cliente. Mantén sincronizados los orígenes CORS del backend con el origen desplegado.
