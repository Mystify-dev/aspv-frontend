(() => {
    const JSZIP_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js';
    const API_BASE = 'https://api.aspv.com.mx';
    let jszipPromise = null;

    function cargarJSZip() {
        if (window.JSZip) return Promise.resolve(window.JSZip);
        if (jszipPromise) return jszipPromise;
        jszipPromise = new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = JSZIP_CDN;
            script.onload = () => {
                if (window.JSZip) resolve(window.JSZip);
                else reject(new Error('JSZip no disponible tras cargar el CDN'));
            };
            script.onerror = () => reject(new Error('No se pudo cargar JSZip desde el CDN'));
            document.head.appendChild(script);
        });
        return jszipPromise;
    }

    function sanitizarSegmento(texto, fallback = 'SIN-FOLIO') {
        const limpio = String(texto || '')
            .trim()
            .replace(/[\\/:*?"<>|]+/g, '-')
            .replace(/\s+/g, ' ')
            .replace(/-+/g, '-')
            .replace(/^-|-$/g, '');
        return limpio || fallback;
    }

    function obtenerExtension(ruta, contentType = '') {
        let base = String(ruta || '').split('?')[0].split('#')[0];
        try {
            base = new URL(base, API_BASE).pathname;
        } catch (e) {}
        const match = base.match(/(\.[a-zA-Z0-9]{1,8})$/);
        if (match) return match[1].toLowerCase();
        if (contentType.includes('jpeg')) return '.jpg';
        if (contentType.includes('png')) return '.png';
        if (contentType.includes('webp')) return '.webp';
        if (contentType.includes('pdf')) return '.pdf';
        return '';
    }

    function esFotoDocumento(doc) {
        const tipo = String(doc.TipoDocumento || '').toLowerCase();
        return tipo.includes('foto') || tipo.includes('evidencia') || tipo.includes('imagen');
    }

    function construirUrlArchivo(ruta) {
        const valor = String(ruta || '').trim().replace(/\\/g, '/');
        if (/^https?:\/\//i.test(valor)) return valor;
        return new URL(valor.startsWith('/') ? valor : `/${valor}`, API_BASE).toString();
    }

    async function fetchConAuth(url) {
        const token = localStorage.getItem('token');
        const headers = token ? { 'Authorization': `Bearer ${token}` } : {};
        const res = await fetch(url, { headers });
        if (res.status === 401) {
            localStorage.clear();
            window.location.href = 'login.html';
            throw new Error('Sesión expirada');
        }
        return res;
    }

    async function descargarExpedienteZip(ajusteId, folioOpcional = '', btnEl = null) {
        const toast = typeof window.mostrarToast === 'function' ? window.mostrarToast : () => {};
        const textoOriginal = btnEl ? btnEl.innerHTML : '';

        if (btnEl) {
            btnEl.disabled = true;
            btnEl.innerHTML = '<i data-lucide=hourglass aria-hidden=true></i> Empaquetando expediente...';
            window.refreshIcons?.(btnEl);
        }
        toast('<i data-lucide=archive aria-hidden=true></i> Empaquetando expediente...', 'info');

        try {
            const JSZipLib = await cargarJSZip();

            const resDocs = await fetchConAuth(`${API_BASE}/api/documentos/${ajusteId}`);
            if (!resDocs.ok) throw new Error('No se pudieron consultar los documentos del expediente');
            const dataDocs = await resDocs.json();
            const documentos = Array.isArray(dataDocs.documentos) ? dataDocs.documentos : [];
            const archivosValidos = documentos.filter(d => d && d.RutaArchivo && d.RutaArchivo !== 'NO_REQUERIDO');

            if (archivosValidos.length === 0) {
                toast('<i data-lucide=triangle-alert aria-hidden=true></i> No hay archivos para descargar en este expediente.', 'warning');
                return;
            }

            let folioCrudo = String(folioOpcional || '').trim();
            if (!folioCrudo) {
                try {
                    const resInfo = await fetchConAuth(`${API_BASE}/api/ajustes/${ajusteId}`);
                    if (resInfo.ok) {
                        const info = await resInfo.json();
                        folioCrudo = info.folioAseguradora || info.FolioAseguradora || info.folio || info.Folio || '';
                    }
                } catch (e) {}
            }
            if (!folioCrudo) {
                folioCrudo = `SIN-${String(ajusteId).padStart(3, '0')}`;
            }

            const folioLimpio = sanitizarSegmento(folioCrudo, `SIN-${String(ajusteId).padStart(3, '0')}`);
            const nombreCarpeta = `Expediente ${folioLimpio}`;
            const zip = new JSZipLib();
            const carpetaRaiz = zip.folder(nombreCarpeta);
            const carpetaFotos = carpetaRaiz.folder('Fotos');

            const nombresUsados = new Set();
            let contadorFotos = 0;
            let agregados = 0;
            let omitidos = 0;

            for (const doc of archivosValidos) {
                const rutaWeb = String(doc.RutaArchivo).replace(/\\/g, '/');
                const url = construirUrlArchivo(rutaWeb);

                try {
                    const res = await fetch(url);
                    if (!res.ok) {
                        omitidos += 1;
                        continue;
                    }

                    const blob = await res.blob();
                    const ext = obtenerExtension(rutaWeb, blob.type || '');

                    if (esFotoDocumento(doc)) {
                        contadorFotos += 1;
                        const num = String(contadorFotos).padStart(2, '0');
                        const nombreFoto = `foto_${num}${ext || '.jpg'}`;
                        carpetaFotos.file(nombreFoto, blob);
                    } else {
                        const tipoOriginal = String(doc.TipoDocumento || 'DOC');
                        const tipoLimpio = sanitizarSegmento(tipoOriginal === 'DOA' ? 'DUA' : tipoOriginal, 'DOC').replace(/\s+/g, '_');
                        const archivoOrig = rutaWeb.split('/').pop() || '';
                        const baseOrigSinExt = archivoOrig.replace(/\.[^.]+$/, '');
                        const baseOrigEtiqueta = tipoOriginal === 'DOA'
                            ? baseOrigSinExt.replace(/^DOA(?=_|-|$)/i, 'DUA')
                            : baseOrigSinExt;
                        const baseOrigLimpio = sanitizarSegmento(baseOrigEtiqueta, '').replace(/\s+/g, '_');

                        let nombreBase = baseOrigLimpio && !baseOrigLimpio.toLowerCase().startsWith(tipoLimpio.toLowerCase())
                            ? `${tipoLimpio}_${baseOrigLimpio}`
                            : tipoLimpio;
                        let candidato = `${nombreBase}${ext}`;
                        let dup = 2;
                        while (nombresUsados.has(candidato.toLowerCase())) {
                            candidato = `${nombreBase}_${dup}${ext}`;
                            dup += 1;
                        }
                        nombresUsados.add(candidato.toLowerCase());
                        carpetaRaiz.file(candidato, blob);
                    }

                    agregados += 1;
                } catch (err) {
                    omitidos += 1;
                    console.error('Error descargando archivo para ZIP:', url, err);
                }
            }

            if (agregados === 0) {
                toast('<i data-lucide=circle-x aria-hidden=true></i> No se pudo descargar ningún archivo del expediente.', 'error');
                return;
            }

            const zipBlob = await zip.generateAsync({ type: 'blob' });
            const blobUrl = window.URL.createObjectURL(zipBlob);
            const a = document.createElement('a');
            a.href = blobUrl;
            a.download = `${nombreCarpeta}.zip`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            window.URL.revokeObjectURL(blobUrl);

            const mensajeOmitidos = omitidos > 0
                ? `; ${omitidos} no disponible${omitidos === 1 ? '' : 's'} omitido${omitidos === 1 ? '' : 's'}`
                : '';
            toast(`<i data-lucide=check-circle-2 aria-hidden=true></i> ${nombreCarpeta}.zip descargado (${agregados} archivo${agregados === 1 ? '' : 's'}${mensajeOmitidos}).`, 'success');
        } catch (error) {
            console.error('Error empaquetando expediente ZIP:', error);
            toast('<i data-lucide=circle-x aria-hidden=true></i> Error al empaquetar el expediente en ZIP.', 'error');
        } finally {
            if (btnEl) {
                btnEl.disabled = false;
                btnEl.innerHTML = textoOriginal;
            }
        }
    }

    window.descargarExpedienteZip = descargarExpedienteZip;
})();
