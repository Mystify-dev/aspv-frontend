(function () {
    function replaceLucideIcons(root = document) {
        if (!window.lucide) return;

        window.lucide.createIcons({
            icons: window.lucide.icons,
            attrs: { 'stroke-width': 2 },
            root
        });

        // Lucide keeps data-lucide on generated SVGs; remove it so refreshes
        // and the observer only process unconverted placeholders.
        root.querySelectorAll('svg[data-lucide]').forEach((icon) => {
            icon.removeAttribute('data-lucide');
        });
    }

    window.refreshIcons = (root = document) => replaceLucideIcons(root);

    const observer = new MutationObserver((mutations) => {
        const hasNewIcons = mutations.some((mutation) =>
            Array.from(mutation.addedNodes).some((node) =>
            node.nodeType === Node.ELEMENT_NODE &&
                (node.matches('i[data-lucide]') || node.querySelector('i[data-lucide]'))
            )
        );

        if (hasNewIcons) replaceLucideIcons();
    });

    observer.observe(document.documentElement, { childList: true, subtree: true });

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', replaceLucideIcons, { once: true });
    } else {
        replaceLucideIcons();
    }

    // ==========================================
    // CERRAR MODALES VISIBLES CON LA TECLA ESCAPE
    // ==========================================
    document.addEventListener('keydown', (event) => {
        if (event.key !== 'Escape' && event.key !== 'Esc') return;

        // Overlays/modales del proyecto: id="modal...", el diálogo DUA y el visor multimedia.
        const candidatos = Array.from(document.querySelectorAll(
            '[id^="modal"], [role="dialog"], #visorMultimedia'
        ));

        const visibles = candidatos.filter((modal) => {
            if (modal.hidden) return false;
            const estilo = window.getComputedStyle(modal);
            if (estilo.display === 'none' || estilo.visibility === 'hidden') return false;
            // Solo overlays fijos: los contenedores internos (p. ej. "modalContenido")
            // también empiezan con "modal" pero no son fixed ni role="dialog".
            return estilo.position === 'fixed' || modal.getAttribute('role') === 'dialog';
        });

        if (visibles.length === 0) return;

        // Cierra el modal que está más al frente (mayor z-index).
        visibles.sort((a, b) => {
            const za = parseInt(window.getComputedStyle(a).zIndex, 10) || 0;
            const zb = parseInt(window.getComputedStyle(b).zIndex, 10) || 0;
            return zb - za;
        });

        const modal = visibles[0];

        // Reutiliza el botón de cerrar (×) existente para respetar su flujo de cierre.
        const botonCerrar = modal.querySelector(
            '[onclick*="cerrar"], [id*="cerrar"], .dua-modal-close, .modal-close, [data-close], [aria-label*="Cerrar"]'
        );

        if (botonCerrar) {
            botonCerrar.click();
            event.preventDefault();
        }
    });
})();
