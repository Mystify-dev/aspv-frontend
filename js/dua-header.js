(() => {
    'use strict';
    const API = 'https://api.aspv.com.mx/api';
    const userId = localStorage.getItem('aspv_id') || '';
    const userName = localStorage.getItem('aspv_nombre') || 'Usuario';
    const token = () => localStorage.getItem('token') || '';
    const byId = id => document.getElementById(id);

    if (localStorage.getItem('aspv_tema') === 'dark') document.documentElement.setAttribute('data-theme', 'dark');
    else document.documentElement.removeAttribute('data-theme');
    const textPreference = localStorage.getItem('aspv_texto');
    if (textPreference) document.documentElement.setAttribute('data-text', textPreference);

    window.cambiarTema = tema => {
        if (tema === 'dark') document.documentElement.setAttribute('data-theme', 'dark');
        else document.documentElement.removeAttribute('data-theme');
        localStorage.setItem('aspv_tema', tema === 'dark' ? 'dark' : 'light');
    };
    window.cerrarSesion = () => {
        localStorage.clear();
        window.location.href = 'login.html';
    };
    window.abrirModalPerfil = () => {
        const modal = byId('modalPerfil');
        if (modal) modal.style.display = 'flex';
        cargarPerfil();
    };
    window.cerrarModalPerfil = () => {
        const modal = byId('modalPerfil');
        if (modal) modal.style.display = 'none';
    };

    function showToast(message, type = 'info') {
        const container = byId('toast-container');
        if (!container) return;
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.textContent = message;
        container.appendChild(toast);
        setTimeout(() => toast.remove(), 3500);
    }

    function assetUrl(path) {
        const value = String(path || '').trim().replace(/\\/g, '/');
        if (!value) return 'assets/img/LogoASPV.jpg';
        return /^https?:\/\//i.test(value) ? value : `https://api.aspv.com.mx/${value.replace(/^\/+/, '')}`;
    }

    async function cargarPerfil() {
        if (!userId) return;
        try {
            const response = await fetch(`${API}/perfil/${encodeURIComponent(userId)}`, {
                headers: { Authorization: `Bearer ${token()}` }
            });
            if (response.status === 401) return window.cerrarSesion();
            if (!response.ok) return;
            const profile = await response.json();
            const avatar = assetUrl(profile.FotoPerfil);
            if (byId('avatarHeader')) byId('avatarHeader').src = avatar;
            if (byId('previewFotoPerfil')) byId('previewFotoPerfil').src = avatar;
            if (byId('correoPerfil')) byId('correoPerfil').value = profile.Correo || '';
            if (byId('telefonoPerfil')) byId('telefonoPerfil').value = profile.Telefono || '';
        } catch (error) {
            console.warn('No se pudo cargar el perfil.', error);
        }
    }

    async function revisarNotificaciones() {
        const role = localStorage.getItem('aspv_rol');
        if (!role) return;
        try {
            const response = await fetch(`${API}/notificaciones/${encodeURIComponent(role)}/${encodeURIComponent(userId || 0)}`, {
                headers: { Authorization: `Bearer ${token()}` }
            });
            if (response.status === 401) return window.cerrarSesion();
            if (!response.ok) return;
            const data = await response.json();
            const badge = byId('badgeNotificaciones');
            const list = byId('listaNotificacionesUI');
            if (!badge || !list) return;
            const notices = Array.isArray(data.detalle) ? data.detalle : [];
            badge.textContent = String(data.pendientes || 0);
            badge.style.display = Number(data.pendientes) > 0 ? 'block' : 'none';
            list.replaceChildren();
            if (!notices.length) {
                const empty = document.createElement('li');
                empty.style.cssText = 'padding:15px;text-align:center;color:var(--text-muted);font-size:.9em';
                empty.textContent = 'No tienes notificaciones nuevas';
                list.appendChild(empty);
                return;
            }
            notices.forEach(notice => {
                const item = document.createElement('li');
                item.style.cssText = 'padding:15px;border-bottom:1px solid var(--border-color);display:flex;gap:15px;align-items:flex-start';
                const icon = document.createElement('span');
                icon.style.fontSize = '1.5em';
                icon.innerHTML = '<i data-lucide=message-square aria-hidden=true></i>';
                const details = document.createElement('div');
                details.style.flexGrow = '1';
                const message = document.createElement('p');
                message.style.cssText = 'margin:0 0 5px;font-size:.9em;color:var(--text-color)';
                const sender = document.createElement('strong');
                sender.textContent = notice.Remitente || 'ASPV';
                message.append(sender, document.createTextNode(` ${notice.Mensaje || ''}`));
                const date = document.createElement('span');
                date.style.cssText = 'font-size:.75em;color:var(--text-muted)';
                const parsedDate = notice.Fecha ? new Date(notice.Fecha) : null;
                date.textContent = parsedDate && !Number.isNaN(parsedDate.getTime())
                    ? parsedDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                    : '';
                details.append(message, date);
                const dot = document.createElement('span');
                dot.className = 'punto-azul';
                dot.style.cssText = 'width:10px;height:10px;background:var(--primary-color);border-radius:50%;margin-top:5px';
                item.append(icon, details, dot);
                list.appendChild(item);
            });
            window.refreshIcons?.(list);
        } catch (error) {
            console.warn('No se pudieron cargar las notificaciones.', error);
        }
    }
    window.revisarNotificaciones = revisarNotificaciones;

    function setupProfile() {
        const form = byId('formPerfil');
        const photo = byId('inputFotoPerfil');
        if (photo) photo.addEventListener('change', event => {
            const file = event.target.files?.[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = loadEvent => { if (byId('previewFotoPerfil')) byId('previewFotoPerfil').src = loadEvent.target.result; };
            reader.readAsDataURL(file);
        });
        form?.addEventListener('submit', async event => {
            event.preventDefault();
            const formData = new FormData();
            formData.append('telefono', (byId('telefonoPerfil')?.value || '').trim());
            if (photo?.files?.[0]) formData.append('fotoPerfil', photo.files[0]);
            try {
                const response = await fetch(`${API}/perfil/${encodeURIComponent(userId)}`, {
                    method: 'POST', headers: { Authorization: `Bearer ${token()}` }, body: formData
                });
                if (response.status === 401) return window.cerrarSesion();
                if (!response.ok) throw new Error('No se pudo guardar el perfil.');
                showToast('Perfil guardado.', 'success');
                await cargarPerfil();
                window.cerrarModalPerfil();
            } catch (error) {
                showToast(error.message || 'No se pudo guardar el perfil.', 'error');
            }
        });
    }

    function setupResponsiveSidebar() {
        const sidebar = document.querySelector('.sidebar');
        const topbar = document.querySelector('.topbar');
        if (!sidebar || !topbar || topbar.querySelector('.btn-menu-hamburguesa')) return;
        const overlay = document.createElement('div');
        overlay.className = 'sidebar-overlay';
        overlay.setAttribute('aria-hidden', 'true');
        document.body.appendChild(overlay);
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'btn-menu-hamburguesa';
        button.setAttribute('aria-label', 'Abrir menú');
        button.setAttribute('aria-expanded', 'false');
        button.innerHTML = '<i data-lucide=menu aria-hidden=true></i>';
        topbar.insertBefore(button, topbar.firstChild);
        window.refreshIcons?.(button);
        const setOpen = isOpen => {
            sidebar.classList.toggle('sidebar-open', isOpen);
            overlay.classList.toggle('active', isOpen);
            overlay.setAttribute('aria-hidden', String(!isOpen));
            button.setAttribute('aria-expanded', String(isOpen));
            button.setAttribute('aria-label', isOpen ? 'Cerrar menú' : 'Abrir menú');
        };
        button.addEventListener('click', () => setOpen(!sidebar.classList.contains('sidebar-open')));
        overlay.addEventListener('click', () => setOpen(false));
        window.addEventListener('resize', () => { if (window.innerWidth > 1024) setOpen(false); });
    }

    document.addEventListener('DOMContentLoaded', () => {
        const name = byId('nombreUsuarioUI');
        if (name) name.textContent = `Hola, ${userName}`;
        setupResponsiveSidebar();
        setupProfile();
        cargarPerfil();
        revisarNotificaciones();
        setInterval(revisarNotificaciones, 10000);
    });
})();
