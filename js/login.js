// ==========================================
// FUNCIÓN GLOBAL: TOASTS ANIMADOS
// ==========================================
function mostrarToast(mensaje, tipo = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast ${tipo}`;

    let icono = '<i data-lucide=info aria-hidden=true></i>';
    if (tipo === 'success') icono = '<i data-lucide=check-circle-2 aria-hidden=true></i>';
    if (tipo === 'error') icono = '<i data-lucide=circle-x aria-hidden=true></i>';
    if (tipo === 'warning') icono = '<i data-lucide=triangle-alert aria-hidden=true></i>';

    toast.innerHTML = `<span>${icono}</span> <span>${mensaje}</span>`;
    container.appendChild(toast);
    window.refreshIcons?.(toast);

    setTimeout(() => {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
    }, 3500);
}

document.getElementById('formLogin').addEventListener('submit', async (e) => {
    e.preventDefault();

    const correo = document.getElementById('loginCorreo').value;
    const password = document.getElementById('loginPassword').value;

    try {
        // Hacemos la petición a tu servidor Node.js
        const respuesta = await fetch('https://api.aspv.com.mx/api/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ correo, password })
        });

        const datos = await respuesta.json();

        if (respuesta.ok && datos.exito) {
            // Guardamos el token, nombre y rol en la memoria del navegador
            if (datos.token) {
                localStorage.setItem('token', datos.token);
            }
            localStorage.setItem('aspv_nombre', datos.usuario.Nombre);
            localStorage.setItem('aspv_rol', datos.usuario.Rol);
            localStorage.setItem('aspv_id', datos.usuario.UsuarioID);
            localStorage.setItem('aspv_correo', datos.usuario.Correo || datos.usuario.correo || '');
            const esAjustador = Boolean(datos.usuario.EsAjustador || datos.usuario.es_ajustador || datos.usuario.esAjustador);
            localStorage.setItem('aspv_es_ajustador', esAjustador ? '1' : '0');

            // EL ENRUTADOR INTELIGENTE (Actualizado con Analista de Pagos):
            if (datos.usuario.Rol === 'SuperAdmin' || datos.usuario.Rol === 'Admin') {
                window.location.href = 'admin.html'; // Gerencia va al panel general
            } else if (datos.usuario.Rol === 'Analista de Pagos') {
                window.location.href = 'pagos.html'; // El nuevo rol va a su panel de nómina
            } else if (datos.usuario.Rol === 'Analista') {
                window.location.href = 'resumen.html'; // Analistas van directo a la revisión
            } else {
                window.location.href = 'index.html'; // Los ajustadores van a subir siniestros
            }
        } else {
            mostrarToast(datos.error || "Credenciales incorrectas", "error");
        }
    } catch (error) {
        console.error("Error al iniciar sesión:", error);
        mostrarToast("Error al conectar con el servidor. Verifica que node server.js esté corriendo.", "error");
    }
});
