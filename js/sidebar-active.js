(() => {
    'use strict';

    function normalizarDestino(value) {
        if (!value) return '';
        const rawPath = new URL(value, window.location.origin).pathname;
        const path = rawPath.replace(/\/+$/, '') || '/';
        const file = path.split('/').pop();
        if (path === '/rastreo' || file === 'rastreo') return 'rastreo.html';
        if (path === '/' || !file || (rawPath.endsWith('/') && !file.endsWith('.html'))) return 'index.html';
        return file.toLowerCase();
    }

    function activarPestanaActual() {
        const menu = document.getElementById('navMenu');
        if (!menu) return;
        const actual = normalizarDestino(window.location.pathname);
        menu.querySelectorAll('a[href]').forEach(enlace => {
            const activo = normalizarDestino(enlace.getAttribute('href')) === actual;
            enlace.classList.toggle('active', activo);
            if (activo) {
                enlace.setAttribute('aria-current', 'page');
                enlace.style.color = 'var(--primary-color)';
                enlace.style.fontWeight = 'bold';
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
