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
        if (menu) {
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
    }

    function inicializarToggleSidebar() {
        const sidebar = document.querySelector('.sidebar');
        const topbar = document.querySelector('.topbar');
        if (!sidebar || !topbar) return;

        const storageKey = 'aspv_sidebar_collapsed';
        const esMovil = window.matchMedia('(max-width: 1024px)');
        const estadoGuardado = () => localStorage.getItem(storageKey) === 'true';
        const guardarEstado = (colapsado) => localStorage.setItem(storageKey, String(colapsado));

        let btnMenu = topbar.querySelector('.btn-menu-hamburguesa');
        if (!btnMenu) {
            btnMenu = document.createElement('button');
            btnMenu.type = 'button';
            btnMenu.className = 'btn-menu-hamburguesa';
            btnMenu.innerHTML = '<i data-lucide=menu aria-hidden=true></i>';
            topbar.insertBefore(btnMenu, topbar.firstChild);
        }
        btnMenu.setAttribute('aria-controls', 'sidebarPrincipal');
        sidebar.id = sidebar.id || 'sidebarPrincipal';

        let overlay = document.querySelector('.sidebar-overlay');
        if (!overlay) {
            overlay = document.createElement('div');
            overlay.className = 'sidebar-overlay';
            overlay.setAttribute('aria-hidden', 'true');
            document.body.appendChild(overlay);
        }

        const aplicarEstadoEscritorio = (colapsado) => {
            document.body.classList.toggle('sidebar-collapsed', colapsado);
            btnMenu.setAttribute('aria-expanded', String(!colapsado));
            btnMenu.setAttribute('aria-label', colapsado ? 'Mostrar menú lateral' : 'Ocultar menú lateral');
        };
        const aplicarEstadoMovil = (abierto) => {
            sidebar.classList.toggle('sidebar-open', abierto);
            overlay.classList.toggle('active', abierto);
            overlay.setAttribute('aria-hidden', String(!abierto));
            btnMenu.setAttribute('aria-expanded', String(abierto));
            btnMenu.setAttribute('aria-label', abierto ? 'Cerrar menú' : 'Abrir menú');
        };

        if (esMovil.matches) {
            document.body.classList.remove('sidebar-collapsed');
            aplicarEstadoMovil(false);
        } else {
            aplicarEstadoEscritorio(estadoGuardado());
            aplicarEstadoMovil(false);
        }

        btnMenu.addEventListener('click', () => {
            if (esMovil.matches) {
                aplicarEstadoMovil(!sidebar.classList.contains('sidebar-open'));
                return;
            }
            const colapsado = !document.body.classList.contains('sidebar-collapsed');
            guardarEstado(colapsado);
            aplicarEstadoEscritorio(colapsado);
        });
        overlay.addEventListener('click', () => aplicarEstadoMovil(false));
        document.addEventListener('keydown', (event) => {
            if (event.key === 'Escape' && esMovil.matches) aplicarEstadoMovil(false);
        });
        const actualizarBreakpoint = (event) => {
            aplicarEstadoMovil(false);
            if (event.matches) {
                document.body.classList.remove('sidebar-collapsed');
            } else {
                aplicarEstadoEscritorio(estadoGuardado());
            }
        };
        if (typeof esMovil.addEventListener === 'function') {
            esMovil.addEventListener('change', actualizarBreakpoint);
        } else {
            esMovil.addListener(actualizarBreakpoint);
        }
        window.refreshIcons?.(btnMenu);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            activarPestanaActual();
            inicializarToggleSidebar();
        }, { once: true });
    } else {
        activarPestanaActual();
        inicializarToggleSidebar();
    }
})();
