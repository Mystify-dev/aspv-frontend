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
})();
