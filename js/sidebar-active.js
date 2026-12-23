(() => {
    'use strict';

    function paginaRaizActual() {
        if (document.getElementById('tarjetasModulos')) return 'inicio.html';
        if (document.getElementById('tablaExpedientes') || document.getElementById('formSiniestro')) return 'index.html';
        return 'index.html';
    }

    function normalizarDestino(value, esRutaActual = false) {
        if (!value) return '';
        const rawPath = new URL(value, window.location.href).pathname;
        const path = rawPath.replace(/\/+$/, '') || '/';
        const segment = path.split('/').pop().toLowerCase();

        if (!segment) return esRutaActual ? paginaRaizActual() : 'index.html';
        if (segment === 'rastreo') return 'rastreo.html';
        if (segment.endsWith('.html')) return segment;

        // Los servidores pueden exponer las páginas como /resumen o /resumen/.
        // Si es una carpeta desconocida, tratarla como la raíz del sitio.
        const conocido = ['inicio', 'index', 'resumen', 'pagos', 'cobranza', 'muro', 'calendario', 'admin'];
        if (conocido.includes(segment)) return `${segment}.html`;
        if (rawPath.endsWith('/')) return esRutaActual ? paginaRaizActual() : 'index.html';
        return `${segment}.html`;
    }

    function activarPestanaActual() {
        const menu = document.getElementById('navMenu');
        if (!menu) return;
        const actual = normalizarDestino(window.location.pathname, true);
        menu.querySelectorAll('a[href]').forEach(enlace => {
            const activo = normalizarDestino(enlace.getAttribute('href')) === actual;
            enlace.classList.toggle('active', activo);
            if (activo) {
                enlace.setAttribute('aria-current', 'page');
            } else {
                enlace.removeAttribute('aria-current');
            }
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', activarPestanaActual, { once: true });
    } else {
        activarPestanaActual();
    }
})();
