(() => {
    const API_URL = 'https://api.aspv.com.mx';
    let contadorNoLeidos = 0;

    function pintarBadgeMensajes(total) {
        const badge = document.getElementById('mensaje-badge');
        if (!badge) return;
        const n = Math.max(0, parseInt(total, 10) || 0);
        contadorNoLeidos = n;
        if (n <= 0) {
            badge.style.display = 'none';
            badge.textContent = '0';
        } else if (n > 99) {
            badge.style.display = 'inline-block';
            badge.textContent = '99+';
        } else {
            badge.style.display = 'inline-block';
            badge.textContent = String(n);
        }
    }

    async function cargarNoLeidosIniciales() {
        const token = localStorage.getItem('token');
        if (!token || !document.getElementById('mensaje-badge')) return;
        try {
            const res = await fetch(`${API_URL}/api/chat/no-leidos`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.status === 401) {
                localStorage.clear();
                window.location.href = 'login.html';
                return;
            }
            if (!res.ok) return;
            const data = await res.json();
            const total = typeof data === 'number'
                ? data
                : (data.total ?? data.noLeidos ?? data.no_leidos ?? data.totalNoLeidos ?? data.count ?? data.unread ?? data.cantidad ?? 0);
            pintarBadgeMensajes(total);
        } catch (err) {
            console.error('Error cargando contador de mensajes no leídos:', err);
        }
    }

    function marcarMensajesLeidos() {
        const token = localStorage.getItem('token');
        pintarBadgeMensajes(0);
        if (!token) return;
        try {
            fetch(`${API_URL}/api/chat/marcar-leido`, {
                method: 'PUT',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({}),
                keepalive: true
            }).catch(() => {});
        } catch (err) {}
    }

    function conectarSocketMensajes() {
        if (typeof io === 'undefined') return;
        const token = localStorage.getItem('token');
        const miId = localStorage.getItem('aspv_id');
        if (!token) return;

        const socket = window.socket || io(API_URL, { auth: { token } });
        window.socket = socket;

        if (!socket.__aspvChatBadgeBound) {
            socket.__aspvChatBadgeBound = true;

            const registrar = () => {
                if (miId) socket.emit('registerUser', miId);
            };
            socket.on('connect', registrar);
            if (socket.connected) registrar();

            socket.on('chat:nuevo-mensaje', (msg) => {
                if (msg) {
                    const remitente = msg.RemitenteID ?? msg.remitenteId ?? msg.remitente_id;
                    if (remitente !== undefined && remitente !== null && String(remitente) === String(miId)) {
                        return;
                    }
                    if (typeof msg.totalNoLeidos === 'number') {
                        pintarBadgeMensajes(msg.totalNoLeidos);
                        return;
                    }
                }
                pintarBadgeMensajes(contadorNoLeidos + 1);
            });
        }
    }

    function enlazarClickChatHeader() {
        const badge = document.getElementById('mensaje-badge');
        if (!badge || !badge.parentElement) return;
        badge.parentElement.addEventListener('click', () => {
            marcarMensajesLeidos();
        });
    }

    function initChatBadge() {
        if (!document.getElementById('mensaje-badge')) return;
        enlazarClickChatHeader();
        cargarNoLeidosIniciales();
        conectarSocketMensajes();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initChatBadge);
    } else {
        initChatBadge();
    }

    window.actualizarBadgeMensajes = pintarBadgeMensajes;
    window.marcarMensajesLeidos = marcarMensajesLeidos;
    window.recargarNoLeidosChat = cargarNoLeidosIniciales;
})();
