(() => {
    'use strict';

    const embeddedMode = new URLSearchParams(location.search).get('embed') === '1';
    if (embeddedMode) document.body.classList.add('dua-embedded');
    const API = 'https://api.aspv.com.mx/api';
    const USER_ID = localStorage.getItem('aspv_id') || '';
    const USER_NAME = localStorage.getItem('aspv_nombre') || '';
    const $ = (selector, root = document) => root.querySelector(selector);
    const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
    const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[char]));
    const today = () => {
        const now = new Date();
        return `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;
    };
    const todayISO = () => {
        const now = new Date();
        return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    };
    const formatDate = raw => {
        const value = String(raw ?? '').trim();
        const match = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
        return match ? `${match[3]}/${match[2]}/${match[1]}` : value;
    };
    // Convierte "dd/mm/yyyy" a "yyyy-mm-dd" para los <input type="date"> nativos.
    const toISODate = value => {
        const match = String(value ?? '').match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
        return match ? `${match[3]}-${match[2]}-${match[1]}` : String(value ?? '');
    };
    const firstValue = (record, ...keys) => {
        for (const key of keys) {
            const value = record?.[key];
            if (value !== undefined && value !== null && String(value).trim()) return String(value);
        }
        return '';
    };
    const field = (key, label, options = {}) => ({ key, label, ...options });

    // ==========================================
    // CATÁLOGOS CENTRALIZADOS
    // ==========================================
    const ASEGURADORAS = [
        'SEGUROS INBURSA', 'HDI SEGUROS', 'GENERAL DE SEGUROS', 'SEGUROS EL POTOSI',
        'ANA SEGUROS', 'ZURICH SEGUROS', 'SURA SEGUROS', 'SPT SEGUROS', 'AIG SEGUROS',
        'AZTECA SEGUROS', 'MOMENTO SEGUROS', 'BEPENSA AUTOSEGUROS', 'CRABI SEGUROS',
        'NOVA MUTUALISTA', 'KIN MUTUALISTA', 'BANORTE SEGUROS', 'ATLAS SEGUROS', 'MAPS SEGUROS'
    ];
    const ENTIDADES_LICENCIA = [
        'Aguascalientes', 'Baja California', 'Baja California Sur', 'Campeche', 'Chiapas', 'Chihuahua',
        'Ciudad de México', 'Coahuila', 'Colima', 'Durango', 'Estado de México', 'Guanajuato',
        'Guerrero', 'Hidalgo', 'Jalisco', 'Michoacán', 'Morelos', 'Nayarit', 'Nuevo León', 'Oaxaca',
        'Puebla', 'Querétaro', 'Quintana Roo', 'San Luis Potosí', 'Sinaloa', 'Sonora', 'Tabasco',
        'Tamaulipas', 'Tlaxcala', 'Veracruz', 'Yucatán', 'Zacatecas'
    ];
    const TIPOS_LICENCIA = ['Automovilista', 'Chofer', 'Motociclista'];
    const USO_VEHICULO = ['Particular', 'Comercial'];
    const PUNTO_CHOQUE = ['Frontal', 'Posterior', 'Lateral izquierdo', 'Lateral derecho', 'Esquina delantera', 'Esquina trasera', 'Varios', 'Otro'];
    const CROQUIS_DEFAULT_CENTER = [20.96737, -89.59259];
    const CROQUIS_LABELS = { vehiculoA: 'Vehículo A', vehiculoB: 'Vehículo B', alto: 'ALTO', texto: 'Etiqueta' };

    // Campos por vehículo (A/B y opcionales C/D). Sin "Clase", "Tipo de vehículo" ni campos compartidos.
    const VEHICLE_FIELDS = [
        field('fechaOcurrido', 'Fecha ocurrido', { type: 'date' }), field('horaOcurrido', 'Hora ocurrido', { type: 'time' }),
        field('fechaAtencion', 'Fecha de atención', { type: 'date' }), field('ciudad', 'Ciudad'),
        field('coloniaCruce', 'Colonia / crucero'), field('compania', 'Aseguradora', { select: ASEGURADORAS }),
        field('numeroPoliza', 'No. de póliza'), field('numeroSiniestro', 'Número de Siniestro'),
        field('numeroReporte', 'No. de reporte'), field('vigenciaDe', 'Vigencia de', { type: 'date' }),
        field('vigenciaA', 'Vigencia a', { type: 'date' }), field('cobertura', 'Cobertura'),
        field('cobranza', 'Cobranza', { options: ['Pagada', 'No pagada'] }),
        field('tipoPoliza', 'Tipo de póliza', { options: ['Póliza', 'Carta Cobertura'] }),
        field('causa', 'Causa'), field('asegurado', 'Asegurado — nombre'),
        field('telefonoAsegurado', 'Asegurado — teléfono', { type: 'tel' }),
        field('conductorNombre', 'Conductor — nombre'), field('conductorApellidos', 'Conductor — apellidos'),
        field('conductorEdad', 'Conductor — edad', { type: 'number' }),
        field('conductorSexo', 'Conductor — sexo', { options: ['Femenino', 'Masculino', 'Otro'] }),
        field('conductorDomicilio', 'Conductor — domicilio', { multiline: true }),
        field('conductorTelefono', 'Conductor — teléfono', { type: 'tel' }),
        field('conductorCorreo', 'Conductor — correo', { type: 'email' }),
        field('licenciaNumero', 'Licencia — número'), field('licenciaEntidad', 'Licencia — entidad', { select: ENTIDADES_LICENCIA }),
        field('licenciaTipo', 'Licencia — tipo', { select: TIPOS_LICENCIA }),
        field('licenciaValidaHasta', 'Licencia — válida hasta', { type: 'date' }),
        field('vehiculoMarca', 'Marca'), field('vehiculoTipo', 'Tipo'),
        field('vehiculoModelo', 'Modelo (año)'), field('vehiculoColor', 'Color'),
        field('vehiculoPlacas', 'Placas'), field('vehiculoVin', 'Serie / VIN'),
        field('usoVehiculo', 'Uso', { select: USO_VEHICULO })
    ];
    const CIRCUMSTANCES = [
        'Circulaba en línea recta', 'Estaba estacionado', 'Iniciaba marcha',
        'Se incorporaba a la circulación', 'Daba vuelta a la derecha', 'Daba vuelta a la izquierda',
        'Retorno / vuelta en U', 'Rebasaba', 'Cambiaba de carril', 'Retrocedía',
        'Detenido / frenando', 'Salía de cochera o estacionamiento', 'Invadió carril', 'Otro'
    ];
    const PEOPLE_FIELDS = [
        ['nombre', 'Nombre'], ['apellidos', 'Apellidos'], ['edad', 'Edad', 'number'],
        ['sexo', 'Sexo', ['Femenino', 'Masculino', 'Otro']], ['telefono', 'Teléfono', 'tel'],
        ['correo', 'Correo electrónico', 'email'], ['paseMedico', 'Pase médico', ['Sí', 'No']],
        ['lesiones', 'Posibles lesiones', 'textarea'], ['requiereNarracion', 'Requiere narración del accidente', ['Sí', 'No']]
    ];
    const ESTIMATES = [
        { key: 'danosMateriales', label: 'Daños Materiales' },
        { key: 'equipoEspecial', label: 'Equipo Especial y/o' },
        { key: 'roboTotal', label: 'Robo total' },
        { key: 'rcBienes', label: 'Responsabilidad Civil Bienes' },
        { key: 'rcPersonas', label: 'Responsabilidad Civil Personas', count: true },
        { key: 'gastosMedicos', label: 'Gastos Médicos Ocupantes', count: true },
        { key: 'gastosLegales', label: 'Gastos Legales' },
        { key: 'accidentesPersonales', label: 'Accidentes Personales de Conductor y Ocupantes', count: true },
        { key: 'rcViajero', label: 'R.C. Viajero', count: true },
        { key: 'cristales', label: 'Cristales' }, { key: 'otro', label: 'Otro (Especificar)' }
    ];
    const SIGNERS = [
        { key: 'conductorA', label: 'Conductor A' }, { key: 'conductorB', label: 'Conductor B' },
        { key: 'responsable', label: 'Responsable' }, { key: 'ajustador', label: 'Ajustador' },
        { key: 'ajustador2', label: 'Ajustador 2' }
    ];
    const SHARED_STEPS = ['Circunstancias', 'Involucrados', 'Informe', 'Firmas'];
    const REPORT_DEFAULTS = {
        entregamosRecibimos: '', volanteAdmision: '', orden: '', deducible: '', solicitoGrua: '',
        vehiculoCorralon: '', recuperacion: '', solicitoAmbulancia: '', solicitoAbogado: '',
        folio: '', informeAutoridad: '', abogadoAsignado: '', numeroActa: '', numeroReporte: '',
        supervisionCampo: '', supervisorAsignado: '', ajusteTerminado: '', pendiente: '', conclusion: '',
        otroEspecificar: ''
    };
    const emptyPerson = () => ({ nombre: '', apellidos: '', edad: '', sexo: '', telefono: '', correo: '', paseMedico: '', lesiones: '', requiereNarracion: '' });
    const emptyVehicle = () => Object.fromEntries(VEHICLE_FIELDS.map(item => [item.key, '']));
    const defaults = () => ({
        vehicles: [emptyVehicle(), emptyVehicle()],
        circumstances: { A: [], B: [] }, responsible: '', orderType: '', pendingOpinion: false,
        narracion: '', horaArribo: '', horaTermino: '', danosApreciables: '', danosPreexistentes: '', puntoChoque: '',
        puntoChoquePos: { x: 50, y: 50 }, danosChoque: [],
        croquis: {
            vehiculoA: { lat: null, lng: null, angle: 0 },
            vehiculoB: { lat: null, lng: null, angle: 0 },
            alto: { lat: null, lng: null, angle: 0 },
            texto: { lat: null, lng: null, angle: 0, texto: '' }
        },
        croquisCaptura: null,
        adjusterName: USER_NAME, adjusterKey: USER_ID, adjuster2Name: '', adjuster2Key: '',
        involved: { A: [emptyPerson(), emptyPerson(), emptyPerson()], B: [emptyPerson(), emptyPerson(), emptyPerson()] },
        report: { ...REPORT_DEFAULTS },
        estimates: ESTIMATES.map(item => ({ ...item, aplica: '', importe: '', numero: '' })),
        signatures: { conductorA: [], conductorB: [], responsable: [], ajustador: [], ajustador2: [] }
    });
    const state = { expedientes: [], allExpedientes: [], id: '', folio: '', step: 0, data: defaults(), saveTimer: null, signatureIndex: null, signatureModalStrokes: {}, signatureCanvas: null, loaded: false, pendingFlush: false, mapInstance: null, mapMarkers: {} };
    const listRoot = $('#dua-list-view');
    const formRoot = $('#dua-form-view');

    function toast(message, type = '') {
        const node = $('#dua-toast');
        node.textContent = message;
        node.className = `dua-toast visible ${type}`;
        clearTimeout(toast.timer);
        toast.timer = setTimeout(() => node.classList.remove('visible'), 3200);
    }

    async function authFetch(path, options = {}) {
        const response = await fetch(`${API}${path}`, {
            ...options,
            headers: { ...(options.headers || {}), Authorization: `Bearer ${localStorage.getItem('token') || ''}` }
        });
        if (response.status === 401) {
            localStorage.clear();
            window.location.href = 'login.html';
            throw new Error('La sesión expiró. Vuelve a iniciar sesión.');
        }
        return response;
    }

    function draftKey(id = state.id) { return `aspv_dua_draft_${id}`; }
    function flushDraftToParent() {
        clearTimeout(state.saveTimer);
        if (state.signatureIndex !== null && state.signatureCanvas) {
            try {
                const signer = SIGNERS[state.signatureIndex];
                const strokes = state.signatureCanvas.getStrokes();
                if (signer && signatureHasData(strokes)) state.data.signatures[signer.key] = strokes;
            } catch {}
        }
        if (state.id) {
            try { localStorage.setItem(draftKey(), JSON.stringify(state.data)); } catch {}
        }
        window.parent.postMessage({ type: 'dua:draft-flushed' }, location.origin);
    }
    if (embeddedMode) {
        window.addEventListener('message', event => {
            if (event.source !== window.parent || event.origin !== location.origin || event.data?.type !== 'dua:flush-draft') return;
            if (state.id && !state.loaded) {
                state.pendingFlush = true;
                return;
            }
            flushDraftToParent();
        });
        document.addEventListener('keydown', event => {
            if (event.key === 'Escape') window.parent.postMessage({ type: 'dua:request-close' }, location.origin);
        });
    }
    function isActive(item) {
        return !['concluido', 'finalizado', 'cancelado', 'cerrado'].includes(
            firstValue(item, 'Estado', 'estado').toLocaleLowerCase('es-MX')
        );
    }
    function expedienteId(item) { return firstValue(item, 'AjusteID', 'ajusteId', 'expedienteId', 'id'); }

    function normalizeSiniestro(value) {
        return String(value ?? '').trim().replace(/\./g, '').replace(/\s+$/g, '').toUpperCase();
    }
    function isSiniestroDuplicado(value, excludeId = state.id) {
        const normalized = normalizeSiniestro(value);
        if (!normalized) return false;
        return (state.allExpedientes || []).some(item =>
            String(expedienteId(item)) !== String(excludeId) &&
            normalizeSiniestro(firstValue(item, 'FolioAseguradora', 'folioAseguradora', 'folio')) === normalized
        );
    }
    function formatMoney(value) {
        const cleaned = String(value ?? '').replace(/[^\d.]/g, '');
        if (!cleaned) return '';
        const [intPart, decPart] = cleaned.split('.');
        const intFormatted = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
        return decPart !== undefined ? `${intFormatted}.${decPart.slice(0, 2)}` : intFormatted;
    }
    function stripMoney(value) { return String(value ?? '').replace(/,/g, ''); }

    async function loadExpedientes() {
        if (!window.duaCanWork) return;
        listRoot.innerHTML = `<div class="dua-shell"><div class="dua-heading"><div><h1>DUA Digital</h1><p>Selecciona un expediente activo para completar la declaración.</p></div></div><div class="dua-card">Cargando expedientes…</div></div>`;
        try {
            const response = await authFetch('/lista-expedientes');
            if (!response.ok) throw new Error(`No se pudo cargar la lista (${response.status}).`);
            const body = await response.json();
            const list = Array.isArray(body) ? body : (body.expedientes || body.datos || []);
            state.allExpedientes = list;
            const mine = list.filter(item => isActive(item) &&
                (!USER_ID || String(item.AjustadorID ?? item.ajustadorId ?? item.ajustador_id ?? '') === String(USER_ID)));
            state.expedientes = mine;
            renderList();
        } catch (error) {
            listRoot.innerHTML = `<div class="dua-shell"><div class="dua-heading"><div><h1>DUA Digital</h1><p>Consulta y completa declaraciones de accidente.</p></div></div><div class="dua-card"><div class="dua-alert">${esc(error.message || 'No se pudieron cargar los expedientes.')}</div><button class="dua-button" id="dua-retry">Reintentar</button></div></div>`;
            $('#dua-retry')?.addEventListener('click', loadExpedientes);
        }
    }

    function renderList() {
        const rows = state.expedientes.map(item => {
            const id = expedienteId(item);
            const folio = firstValue(item, 'FolioAseguradora', 'folioAseguradora', 'folio');
            const fecha = formatDate(firstValue(item, 'FechaOcurrencia', 'fechaOcurrencia', 'fecha_ocurrencia'));
            const asegurado = firstValue(item, 'nombre_asegurado', 'NombreAsegurado', 'nombreAsegurado') || 'Asegurado no especificado';
            const details = [firstValue(item, 'Seguro', 'seguro'), fecha, firstValue(item, 'Lugar', 'lugar')].filter(Boolean).join(' · ');
            return `<button type="button" class="dua-expediente" data-open-id="${esc(id)}">
                <span class="dua-exp-icon"><i data-lucide=car-front aria-hidden=true></i></span>
                <span class="dua-exp-main"><strong>${esc(folio || `Expediente #${id}`)}</strong><span class="dua-exp-detail">${esc(asegurado)}</span><span class="dua-exp-detail">${esc(details || 'Datos del siniestro')}</span></span>
                <span class="dua-exp-status">${esc(firstValue(item, 'Estado', 'estado') || 'Activo')}</span>
            </button>`;
        }).join('');
        listRoot.innerHTML = `<div class="dua-shell">
            <div class="dua-heading"><div><h1>DUA Digital</h1><p>Completa la Declaración Universal del Accidente y genera el formato oficial.</p></div></div>
            <section class="dua-card dua-quick-card"><div><h2>¿No encuentras el expediente?</h2><p>Registra un siniestro y empieza su declaración en el mismo flujo.</p></div><button class="dua-button" type="button" id="dua-create"><i data-lucide=plus aria-hidden=true></i> Nuevo expediente rápido</button></section>
            <div class="dua-list-title"><h2>Expedientes activos</h2><span class="dua-count">${state.expedientes.length}</span></div>
            <section class="dua-expediente-list">${rows || `<div class="dua-card dua-empty"><h3>No hay expedientes activos</h3><p>Los expedientes activos asignados a tu usuario aparecerán aquí.</p></div>`}</section>
        </div>`;
        window.refreshIcons?.(listRoot);
        $('#dua-create')?.addEventListener('click', openQuickCreate);
        $$('[data-open-id]', listRoot).forEach(button => button.addEventListener('click', () => {
            const item = state.expedientes.find(exp => expedienteId(exp) === button.dataset.openId);
            if (item) openForm(item);
        }));
    }

    function openQuickCreate() {
        const root = $('#dua-dialog-root');
        root.innerHTML = `<div class="dua-signature-modal"><form class="dua-dialog dua-quick-form" id="dua-quick-form">
            <h2 class="wide">Nuevo expediente rápido</h2>
            <label>Número de Siniestro *<input name="folio" required autocomplete="off"></label>
            <label>Fecha del accidente *<input name="fecha" type="date" required value="${todayISO()}"></label>
            <label>Nombre del asegurado<input name="asegurado" autocomplete="name"></label>
            <label>Aseguradora<select name="seguro">${ASEGURADORAS.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('')}</select></label>
            <label>Ciudad / lugar<input name="lugar"></label>
            <label>Tipo de cobertura<select name="cobertura"><option>Local</option><option>Carretero / Foráneo</option></select></label>
            <label>Tipo de siniestro<select name="tipo"><option>Colisión</option><option>Daños</option><option>No Localizado</option><option>Cancelado</option></select></label>
            <label>Kilometraje (km)<input name="km" type="number" min="0"></label>
            <label class="wide">Relatoría<textarea name="relatoria" rows="3"></textarea></label>
            <label class="wide"><span><input name="complementario" type="checkbox"> Siniestro complementario (2.ª atención / corralón)</span></label>
            <div class="dua-modal-actions wide"><button class="dua-button secondary" type="button" id="dua-cancel-quick">Cancelar</button><button class="dua-button" type="submit">Crear y continuar</button></div>
        </form></div>`;
        $('#dua-cancel-quick').addEventListener('click', () => { root.replaceChildren(); });
        $('#dua-quick-form').addEventListener('submit', async event => {
            event.preventDefault();
            const form = event.currentTarget;
            const button = $('button[type="submit"]', form);
            button.disabled = true;
            const values = new FormData(form);
            const folio = normalizeSiniestro(values.get('folio'));
            if (isSiniestroDuplicado(folio, '')) {
                toast('El Número de Siniestro ya existe en otro expediente.', 'error');
                button.disabled = false;
                return;
            }
            const payload = {
                AjustadorID: USER_ID,
                FolioAseguradora: folio,
                FechaOcurrencia: values.get('fecha'),
                nombre_asegurado: String(values.get('asegurado') || '').trim().toUpperCase(),
                Seguro: String(values.get('seguro') || '').trim().toUpperCase(),
                Lugar: String(values.get('lugar') || '').trim().toUpperCase(),
                TipoCobertura: values.get('cobertura'),
                TipoSiniestro: values.get('tipo'),
                Kilometros: values.get('km'),
                Relatoria: String(values.get('relatoria') || '').trim().toUpperCase(),
                esComplementario: values.get('complementario') === 'on',
                remitente: USER_NAME
            };
            try {
                const response = await authFetch('/ajustes', {
                    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
                });
                const result = await response.json().catch(() => ({}));
                if (!response.ok) throw new Error(result.mensaje || result.error || `No se pudo crear el expediente (${response.status}).`);
                $('#dua-dialog-root').replaceChildren();
                const created = { AjusteID: result.ajusteId, AjustadorID: USER_ID, FolioAseguradora: payload.FolioAseguradora, FechaOcurrencia: payload.FechaOcurrencia, Lugar: payload.Lugar, Seguro: payload.Seguro, nombre_asegurado: payload.nombre_asegurado, AjustadorNombre: USER_NAME };
                state.expedientes.unshift(created);
                state.allExpedientes.unshift(created);
                openForm(created);
                toast('Expediente creado. Ya puedes completar la DUA.', 'success');
            } catch (error) {
                toast(error.message || 'No se pudo crear el expediente.', 'error');
                button.disabled = false;
            }
        });
    }

    function valueFromRecord(record, ...keys) { return firstValue(record, ...keys); }
    function mapExistingVehicle(record) {
        const aliases = {
            fechaOcurrido: ['FechaOcurrencia', 'fechaOcurrencia', 'FechaSiniestro'],
            horaOcurrido: ['HoraOcurrencia', 'horaOcurrencia', 'HoraSiniestro', 'horaSiniestro'],
            ciudad: ['Ciudad', 'ciudad', 'Lugar', 'lugar'], coloniaCruce: ['Colonia', 'colonia', 'Crucero', 'crucero'],
            compania: ['Seguro', 'seguro', 'Aseguradora', 'aseguradora'], numeroPoliza: ['NumeroPoliza', 'numeroPoliza', 'Poliza', 'poliza'],
            numeroSiniestro: ['NumeroSiniestro', 'numeroSiniestro', 'FolioAseguradora', 'folioAseguradora'],
            numeroReporte: ['NumeroReporte', 'numeroReporte'], cobertura: ['TipoCobertura', 'tipoCobertura', 'Cobertura', 'cobertura'],
            causa: ['TipoSiniestro', 'tipoSiniestro', 'Causa', 'causa'], asegurado: ['nombre_asegurado', 'NombreAsegurado', 'nombreAsegurado', 'Asegurado'],
            conductorNombre: ['ConductorNombre', 'conductorNombre'], conductorApellidos: ['ConductorApellidos', 'conductorApellidos'],
            conductorTelefono: ['ConductorTelefono', 'conductorTelefono', 'TelefonoConductor'],
            vehiculoMarca: ['Marca', 'marca', 'VehiculoMarca', 'vehiculoMarca'], vehiculoModelo: ['Modelo', 'modelo', 'VehiculoModelo', 'vehiculoModelo'],
            vehiculoColor: ['Color', 'color', 'VehiculoColor', 'vehiculoColor'], vehiculoPlacas: ['Placas', 'placas', 'VehiculoPlacas', 'vehiculoPlacas'],
            vehiculoVin: ['Serie', 'serie', 'VIN', 'vin', 'NumeroSerie'], usoVehiculo: ['Uso', 'uso', 'UsoVehiculo', 'usoVehiculo']
        };
        const mapped = {};
        VEHICLE_FIELDS.forEach(item => {
            const value = valueFromRecord(record, ...(aliases[item.key] || [item.key]));
            mapped[item.key] = item.key === 'fechaOcurrido' ? formatDate(value) : value;
        });
        return mapped;
    }

    // Acepta el formato nuevo (array) o el antiguo (objeto { A, B, C, D }) de borradores previos.
    function normalizeVehiclesList(value) {
        if (Array.isArray(value)) return value;
        if (value && typeof value === 'object') {
            return Object.keys(value).sort().map(key => value[key]);
        }
        return [];
    }
    function mergeData(base, saved) {
        const result = defaults();
        Object.assign(result, base || {}, saved || {});
        const baseVehicles = normalizeVehiclesList(base?.vehicles);
        const savedVehicles = normalizeVehiclesList(saved?.vehicles);
        const vehicleCount = Math.max(2, baseVehicles.length, savedVehicles.length);
        result.vehicles = Array.from({ length: vehicleCount }, (_, index) => ({
            ...emptyVehicle(),
            ...(baseVehicles[index] || {}),
            ...(savedVehicles[index] || {})
        }));
        for (const vehicle of ['A', 'B']) {
            result.circumstances[vehicle] = saved?.circumstances?.[vehicle] || base?.circumstances?.[vehicle] || [];
            result.involved[vehicle] = Array.from({ length: 3 }, (_, index) => ({
                ...emptyPerson(), ...(base?.involved?.[vehicle]?.[index] || {}), ...(saved?.involved?.[vehicle]?.[index] || {})
            }));
        }
        result.report = { ...REPORT_DEFAULTS, ...(base?.report || {}), ...(saved?.report || {}) };
        result.estimates = ESTIMATES.map(meta => ({
            ...meta, ...(base?.estimates?.find(item => item.key === meta.key) || {}),
            ...(saved?.estimates?.find(item => item.key === meta.key) || {})
        }));
        result.signatures = { ...defaults().signatures, ...(base?.signatures || {}), ...(saved?.signatures || {}) };
        return result;
    }

    async function openForm(item) {
        state.id = expedienteId(item);
        state.loaded = false;
        state.pendingFlush = false;
        state.folio = firstValue(item, 'FolioAseguradora', 'folioAseguradora', 'folio');
        const formUrl = new URL(window.location.href);
        formUrl.search = new URLSearchParams({
            id: state.id,
            folio: state.folio,
            fecha: firstValue(item, 'FechaOcurrencia', 'fechaOcurrencia'),
            ciudad: firstValue(item, 'Lugar', 'lugar'),
            compania: firstValue(item, 'Seguro', 'seguro'),
            asegurado: firstValue(item, 'nombre_asegurado', 'NombreAsegurado', 'nombreAsegurado'),
            ajustador: firstValue(item, 'AjustadorNombre', 'ajustadorNombre') || USER_NAME
        }).toString();
        history.replaceState(null, '', formUrl);
        state.step = 0;
        listRoot.hidden = true;
        formRoot.hidden = false;
        formRoot.innerHTML = `<div class="dua-shell"><div class="dua-card">Preparando el formulario…</div></div>`;
        let base = defaults();
        base.vehicles[0] = {
            ...base.vehicles[0], folio: state.folio,
            fechaOcurrido: formatDate(firstValue(item, 'FechaOcurrencia', 'fechaOcurrencia')),
            fechaAtencion: today(),
            ciudad: firstValue(item, 'Lugar', 'lugar'), compania: firstValue(item, 'Seguro', 'seguro'),
            asegurado: firstValue(item, 'nombre_asegurado', 'NombreAsegurado', 'nombreAsegurado')
        };
        base.adjusterName = firstValue(item, 'AjustadorNombre', 'ajustadorNombre') || USER_NAME;
        base.adjusterKey = firstValue(item, 'AjustadorID', 'ajustadorId') || USER_ID;
        try {
            const response = await authFetch(`/ajustes/${encodeURIComponent(state.id)}`);
            if (response.ok) {
                const body = await response.json();
                const record = body.ajuste || body.datos || body;
                const mapped = mapExistingVehicle(record.vehiculoA || record.VehiculoA || record);
                mapped.folio = mapped.folio || firstValue(record, 'folioAseguradora', 'FolioAseguradora') || state.folio;
                base = mergeData(base, {
                    vehicles: [mapped],
                    narracion: firstValue(record, 'Relatoria', 'relatoria', 'RelatoriaAjustador', 'Narracion') || base.narracion,
                    adjusterName: firstValue(record, 'ajustadorNombre', 'AjustadorNombre') || base.adjusterName,
                    adjusterKey: firstValue(record, 'AjustadorID', 'ajustadorId') || base.adjusterKey
                });
                state.folio = mapped.folio || state.folio;
            } else if (response.status !== 404) {
                console.warn('No se pudo precargar el ajuste; se conservan los datos de la lista.');
            }
        } catch (error) {
            console.warn('La precarga del ajuste no está disponible; se conserva el borrador local.', error);
        }
        let saved = null;
        try { saved = JSON.parse(localStorage.getItem(draftKey()) || 'null'); } catch { /* borrador corrupto */ }
        state.data = mergeData(base, saved);
        state.folio = state.data.vehicles[0].folio || state.folio;
        state.loaded = true;
        renderForm();
        if (state.pendingFlush) flushDraftToParent();
    }

    function inputField(label, key, value, options = {}) {
        const wide = options.wide || options.multiline;
        const attr = `data-vehicle-field="${esc(key)}"`;
        let control;
        if (options.select) {
            control = `<select ${attr}>${options.select.map(option => `<option value="${esc(option)}" ${value === option ? 'selected' : ''}>${esc(option)}</option>`).join('')}</select>`;
        } else if (options.options) {
            control = `<div class="dua-option-group">${options.options.map(option => `<button type="button" class="dua-option ${value === option ? 'selected' : ''}" data-choice="vehicle" data-key="${esc(key)}" data-value="${esc(option)}">${esc(option)}</button>`).join('')}</div>`;
        } else if (options.multiline) {
            control = `<textarea ${attr} rows="3" placeholder="${esc(options.placeholder || '')}">${esc(value)}</textarea>`;
        } else if (options.type === 'date') {
            control = `<input ${attr} type="date" value="${esc(toISODate(value))}">`;
        } else if (options.type === 'time') {
            control = `<input ${attr} type="time" value="${esc(value)}">`;
        } else {
            control = `<input ${attr} type="${options.type || 'text'}" value="${esc(value)}" ${options.type === 'number' ? 'min="0"' : ''}>`;
        }
        return `<div class="dua-field ${wide ? 'wide' : ''}"><label>${esc(label)}</label>${control}<small class="dua-field-error" hidden></small></div>`;
    }

    function choiceField(label, value, options, path, wide = false) {
        return `<div class="dua-field ${wide ? 'wide' : ''}"><label>${esc(label)}</label><div class="dua-option-group">${options.map(option => `<button type="button" class="dua-option ${value === option ? 'selected' : ''}" data-choice="path" data-path="${esc(path)}" data-value="${esc(option)}">${esc(option)}</button>`).join('')}</div><small class="dua-field-error" hidden></small></div>`;
    }

    function textPathField(label, value, path, { multiline = false, type = 'text', wide = false, money = false } = {}) {
        let input;
        const displayValue = money ? formatMoney(value) : value;
        if (multiline) {
            input = `<textarea data-path="${esc(path)}" rows="3">${esc(displayValue || '')}</textarea>`;
        } else if (type === 'date') {
            input = `<input data-path="${esc(path)}" type="date" value="${esc(toISODate(value))}">`;
        } else if (type === 'time') {
            input = `<input data-path="${esc(path)}" type="time" value="${esc(value || '')}">`;
        } else {
            const extra = money ? 'inputmode="decimal" class="dua-money"' : (type === 'number' ? 'min="0"' : '');
            input = `<input data-path="${esc(path)}" type="${money ? 'text' : type}" value="${esc(displayValue || '')}" ${extra}>`;
        }
        return `<div class="dua-field ${wide || multiline ? 'wide' : ''}"><label>${esc(label)}</label>${input}<small class="dua-field-error" hidden></small></div>`;
    }

    function vehicleLabel(index) { return String.fromCharCode(65 + index); }
    function stepsList() {
        return [
            ...state.data.vehicles.map((_, index) => ({ type: 'vehicle', vehicle: index, label: `Vehículo ${vehicleLabel(index)}` })),
            ...SHARED_STEPS.map(label => ({ type: label, label }))
        ];
    }
    function currentVehicle() {
        return stepsList()[state.step]?.vehicle ?? 0;
    }

    function vehicleStep(vehicle) {
        const data = state.data.vehicles[vehicle];
        const label = vehicleLabel(vehicle);
        const fields = VEHICLE_FIELDS.map(item => inputField(item.label, item.key, data[item.key] || '', {
            select: item.select, options: item.options, multiline: item.multiline, type: item.type, wide: item.multiline
        })).join('');
        const deleteButton = vehicle >= 2
            ? `<div class="dua-vehicle-actions"><button type="button" class="dua-button secondary" data-delete-vehicle="${vehicle}"><i data-lucide=trash-2 aria-hidden=true></i> Eliminar Vehículo ${label}</button></div>`
            : '';
        return `${deleteButton}${vehicle === 0 ? `<h2 class="dua-section-title">Datos del siniestro y póliza</h2><div class="dua-fields">${inputField('Folio general', 'folio', state.folio, {})}</div>` : ''}
            <div class="dua-fields">${fields}</div>`;
    }

    function circumstancesStep() {
        const rows = CIRCUMSTANCES.map(item => `<tr><td>${esc(item)}</td>${['A', 'B'].map(vehicle => `<td><input type="checkbox" aria-label="${esc(item)} vehículo ${vehicle}" data-circumstance="${esc(item)}" data-vehicle="${vehicle}" ${state.data.circumstances[vehicle].includes(item) ? 'checked' : ''}></td>`).join('')}</tr>`).join('');
        return `<h2 class="dua-section-title">Maniobras del vehículo A y B</h2><p class="dua-exp-detail">Marca todas las circunstancias que describan el accidente.</p>
            <div style="overflow:auto"><table class="dua-check-table"><thead><tr><th>Circunstancia</th><th>A</th><th>B</th></tr></thead><tbody>${rows}</tbody></table></div>
            <h2 class="dua-section-title">Punto de choque y narración</h2><div class="dua-fields">
            ${choiceField('Punto de choque', state.data.puntoChoque, PUNTO_CHOQUE, 'puntoChoque', true)}
            ${textPathField('Breve narración del accidente (compartida)', state.data.narracion, 'narracion', { multiline: true })}
            ${textPathField('Hora de arribo del ajustador', state.data.horaArribo, 'horaArribo', { type: 'time' })}
            ${textPathField('Hora de término del ajustador', state.data.horaTermino, 'horaTermino', { type: 'time' })}
            ${textPathField('Descripción de daños apreciables', state.data.danosApreciables, 'danosApreciables', { multiline: true })}
            ${textPathField('Complementario de daños preexistentes', state.data.danosPreexistentes, 'danosPreexistentes', { multiline: true })}</div>
            <h2 class="dua-section-title">Diagrama de punto de choque</h2>${puntoChoqueDiagram()}
            <h2 class="dua-section-title">Croquis del crucero</h2>${croquisMap()}
            <h2 class="dua-section-title">Determinación</h2><div class="dua-fields">
            ${choiceField('Responsable', state.data.responsible, ['Vehículo A', 'Vehículo B', 'Compartida', 'Por determinar'], 'responsible')}
            ${choiceField('Tipo de orden', state.data.orderType, ['SIPAC', 'Tradicional'], 'orderType')}
            ${choiceField('En espera de dictamen', state.data.pendingOpinion ? 'Sí' : 'No', ['Sí', 'No'], 'pendingOpinion')}
            ${textPathField('Nombre del ajustador', state.data.adjusterName, 'adjusterName')}
            ${textPathField('Clave del ajustador', state.data.adjusterKey, 'adjusterKey')}
            ${textPathField('Nombre del segundo ajustador (opcional)', state.data.adjuster2Name, 'adjuster2Name')}
            ${textPathField('Clave del segundo ajustador (opcional)', state.data.adjuster2Key, 'adjuster2Key')}</div>`;
    }

    // ==========================================
    // DIAGRAMA DE PUNTO DE CHOQUE (silueta real)
    // ==========================================
    function puntoChoqueDiagram() {
        const p = state.data.puntoChoquePos || { x: 50, y: 50 };
        const danos = (state.data.danosChoque || []).map((d, i) => `<span class="dua-choque-dano" data-dano-index="${i}" style="left:${d.x}%;top:${d.y}%">✕</span>`).join('');
        return `<div class="dua-choque" id="dua-choque">
            <div class="dua-choque-toolbar">
                <button type="button" class="dua-option selected" data-choque-mode="punto">Punto de choque</button>
                <button type="button" class="dua-option" data-choque-mode="danos">Daños preexistentes</button>
                <button type="button" class="dua-button secondary" id="dua-choque-clear">Limpiar</button>
            </div>
            <div class="dua-choque-canvas" id="dua-choque-canvas" aria-label="Diagrama de punto de choque">
                <img src="assets/img/silueta-carro.png" class="dua-choque-car dua-choque-car-a" alt="Vehículo A">
                <img src="assets/img/silueta-carro.png" class="dua-choque-car dua-choque-car-b" alt="Vehículo B">
                <span class="dua-choque-x" id="dua-choque-x" style="left:${p.x}%;top:${p.y}%">✕</span>
                ${danos}
            </div>
            <p class="dua-exp-detail">Haz clic sobre el diagrama para colocar el punto de choque (X roja) o los daños preexistentes.</p>
        </div>`;
    }

    function initPuntoChoqueDiagram() {
        const canvas = $('#dua-choque-canvas');
        if (!canvas) return;
        const toolbar = $('#dua-choque');
        let mode = 'punto';

        function renderMarks() {
            const p = state.data.puntoChoquePos || { x: 50, y: 50 };
            const xMark = $('#dua-choque-x');
            if (xMark) { xMark.style.left = p.x + '%'; xMark.style.top = p.y + '%'; }
            $$('.dua-choque-dano', canvas).forEach(el => el.remove());
            (state.data.danosChoque || []).forEach((d, i) => {
                const span = document.createElement('span');
                span.className = 'dua-choque-dano';
                span.dataset.danoIndex = String(i);
                span.textContent = '✕';
                span.style.left = d.x + '%';
                span.style.top = d.y + '%';
                span.addEventListener('click', event => {
                    event.stopPropagation();
                    state.data.danosChoque = (state.data.danosChoque || []).filter((_, idx) => idx !== i);
                    queueSave(); renderMarks();
                });
                canvas.appendChild(span);
            });
        }

        $$('[data-choque-mode]', toolbar).forEach(btn => btn.addEventListener('click', () => {
            mode = btn.dataset.choqueMode;
            $$('[data-choque-mode]', toolbar).forEach(b => b.classList.toggle('selected', b === btn));
        }));
        $('#dua-choque-clear')?.addEventListener('click', () => {
            state.data.puntoChoquePos = { x: 50, y: 50 };
            state.data.danosChoque = [];
            queueSave(); renderMarks();
        });
        canvas.addEventListener('click', event => {
            if (event.target.closest('.dua-choque-dano')) return;
            const rect = canvas.getBoundingClientRect();
            const x = ((event.clientX - rect.left) / rect.width) * 100;
            const y = ((event.clientY - rect.top) / rect.height) * 100;
            if (mode === 'danos') {
                state.data.danosChoque = [...(state.data.danosChoque || []), { x, y }];
            } else {
                state.data.puntoChoquePos = { x, y };
            }
            queueSave(); renderMarks();
        });
        renderMarks();
    }

    // ==========================================
    // CROQUIS INTERACTIVO (Leaflet + OSM)
    // ==========================================
    function croquisMap() {
        const captura = state.data.croquisCaptura;
        return `<div class="dua-croquis">
            <div id="dua-croquis-map" aria-label="Croquis del crucero"></div>
            <div class="dua-croquis-controls" id="dua-croquis-controls" hidden>
                <span id="dua-croquis-selected"></span>
                <label>Rotación <input type="range" id="dua-croquis-angle" min="-180" max="180" step="1" value="0"></label>
                <input type="text" id="dua-croquis-text" placeholder="Texto de la etiqueta" style="display:none">
            </div>
            <div class="dua-croquis-actions">
                <button type="button" class="dua-button secondary" id="dua-croquis-capture"><i data-lucide=camera aria-hidden=true></i> Capturar croquis para PDF</button>
                <button type="button" class="dua-button secondary" id="dua-croquis-upload"><i data-lucide=upload aria-hidden=true></i> Subir captura</button>
                <input type="file" id="dua-croquis-file" accept="image/*" hidden>
            </div>
            <div class="dua-croquis-preview" id="dua-croquis-preview">${captura ? `<img src="${captura}" alt="Croquis capturado"><button type="button" class="dua-button secondary" id="dua-croquis-remove">Quitar</button>` : '<span class="dua-exp-detail">Sin captura. Captura el mapa o sube una imagen de respaldo.</span>'}</div>
        </div>`;
    }

    function makeCroquisMarker(key, label, cls, angle, lat, lng) {
        const icon = L.divIcon({
            className: 'croquis-divicon',
            html: `<div class="croquis-tag croquis-tag--${cls}" data-key="${esc(key)}" style="transform:rotate(${angle}deg)">${esc(label)}</div>`,
            iconSize: null
        });
        return L.marker([lat, lng], { icon, draggable: true });
    }
    function applyCroquisRotation(key, angle) {
        const tag = state.mapMarkers?.[key]?.getElement()?.querySelector('.croquis-tag');
        if (tag) tag.style.transform = `rotate(${angle}deg)`;
    }
    function updateCroquisText(text) {
        const tag = state.mapMarkers?.texto?.getElement()?.querySelector('.croquis-tag');
        if (tag) tag.textContent = text;
    }
    async function capturarCroquis() {
        if (!window.html2canvas) throw new Error('html2canvas no está disponible. Revisa tu conexión.');
        const container = $('#dua-croquis-map');
        if (!container) throw new Error('No hay mapa para capturar.');
        const canvas = await window.html2canvas(container, { useCORS: true, backgroundColor: '#ffffff', scale: 2 });
        return canvas.toDataURL('image/png');
    }

    function initCroquisMap() {
        const container = $('#dua-croquis-map');
        if (!container) return;
        if (typeof window.L === 'undefined') {
            container.innerHTML = '<div class="dua-alert">Leaflet no está disponible. Usa el botón «Subir captura».</div>';
            return;
        }
        if (state.mapInstance) { try { state.mapInstance.remove(); } catch {} state.mapInstance = null; }
        state.mapMarkers = {};

        const c = state.data.croquis || {};
        const base = CROQUIS_DEFAULT_CENTER;
        const center = [c.vehiculoA?.lat ?? base[0], c.vehiculoA?.lng ?? base[1]];
        const map = L.map(container, { zoomControl: true }).setView(center, 18);
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19, attribution: '© OpenStreetMap', crossOrigin: true
        }).addTo(map);
        state.mapInstance = map;

        const offsets = { vehiculoA: [0.0004, -0.0004], vehiculoB: [-0.0004, 0.0004], alto: [0, 0.0003], texto: [0, -0.0003] };
        const specs = {
            vehiculoA: { lat: c.vehiculoA?.lat, lng: c.vehiculoA?.lng, angle: c.vehiculoA?.angle || 0, label: 'A', cls: 'a' },
            vehiculoB: { lat: c.vehiculoB?.lat, lng: c.vehiculoB?.lng, angle: c.vehiculoB?.angle || 0, label: 'B', cls: 'b' },
            alto: { lat: c.alto?.lat, lng: c.alto?.lng, angle: c.alto?.angle || 0, label: 'ALTO', cls: 'alto' },
            texto: { lat: c.texto?.lat, lng: c.texto?.lng, angle: c.texto?.angle || 0, label: c.texto?.texto || 'Texto', cls: 'texto' }
        };
        for (const [key, spec] of Object.entries(specs)) {
            const lat = spec.lat ?? base[0] + offsets[key][0];
            const lng = spec.lng ?? base[1] + offsets[key][1];
            const marker = makeCroquisMarker(key, spec.label, spec.cls, spec.angle, lat, lng);
            marker.addTo(map);
            state.mapMarkers[key] = marker;
        }

        let selectedKey = null;
        const selectMarker = key => {
            selectedKey = key;
            const controls = $('#dua-croquis-controls');
            if (!controls) return;
            controls.hidden = false;
            $('#dua-croquis-selected').textContent = `Marcador: ${CROQUIS_LABELS[key]}`;
            const angleInput = $('#dua-croquis-angle');
            if (angleInput) angleInput.value = state.data.croquis[key]?.angle || 0;
            const textInput = $('#dua-croquis-text');
            if (key === 'texto') {
                textInput.style.display = '';
                textInput.value = state.data.croquis.texto?.texto || '';
            } else {
                textInput.style.display = 'none';
            }
        };
        for (const [key, marker] of Object.entries(state.mapMarkers)) {
            marker.on('click', () => selectMarker(key));
            marker.on('dragend', () => {
                const latlng = marker.getLatLng();
                state.data.croquis[key].lat = latlng.lat;
                state.data.croquis[key].lng = latlng.lng;
                queueSave();
            });
        }

        $('#dua-croquis-angle')?.addEventListener('input', event => {
            if (!selectedKey) return;
            const angle = Number(event.target.value);
            state.data.croquis[selectedKey].angle = angle;
            applyCroquisRotation(selectedKey, angle);
            queueSave();
        });
        $('#dua-croquis-text')?.addEventListener('input', event => {
            if (selectedKey !== 'texto') return;
            const text = event.target.value;
            state.data.croquis.texto.texto = text;
            updateCroquisText(text);
            queueSave();
        });
        $('#dua-croquis-capture')?.addEventListener('click', async () => {
            try {
                const dataUrl = await capturarCroquis();
                state.data.croquisCaptura = dataUrl;
                queueSave();
                renderForm();
            } catch (error) {
                toast(error.message || 'No se pudo capturar el croquis.', 'error');
            }
        });
        $('#dua-croquis-upload')?.addEventListener('click', () => $('#dua-croquis-file')?.click());
        $('#dua-croquis-file')?.addEventListener('change', event => {
            const file = event.target.files?.[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = () => {
                state.data.croquisCaptura = reader.result;
                queueSave();
                renderForm();
            };
            reader.readAsDataURL(file);
        });
        $('#dua-croquis-remove')?.addEventListener('click', () => {
            state.data.croquisCaptura = null;
            queueSave();
            renderForm();
        });
    }

    function involvedStep() {
        return ['A', 'B'].map(vehicle => `<h2 class="dua-section-title">Vehículo ${vehicle}</h2>${state.data.involved[vehicle].map((person, index) => `
            <section class="dua-person-card"><h3>Involucrado ${index + 1}</h3><div class="dua-fields">
            ${PEOPLE_FIELDS.filter(([key]) => key !== 'requiereNarracion' || index > 0).map(([key, label, type]) => {
                const path = `involved.${vehicle}.${index}.${key}`;
                if (Array.isArray(type)) return choiceField(label, person[key], type, path);
                return textPathField(label, person[key], path, { type: type === 'textarea' ? 'text' : type, multiline: type === 'textarea' });
            }).join('')}</div></section>`).join('')}`).join('');
    }

    function reportStep() {
        const report = state.data.report;
        const estimates = state.data.estimates.map(item => {
            const meta = ESTIMATES.find(entry => entry.key === item.key);
            return `<section class="dua-estimate-card"><h3>${esc(item.label)}</h3><div class="dua-fields">
            ${item.key === 'otro' ? textPathField('Especificar', report.otroEspecificar, 'report.otroEspecificar') : ''}
            ${choiceField('¿Aplica?', item.aplica, ['Sí', 'No'], `estimate.${item.key}.aplica`)}
            ${meta.count ? textPathField('No.', item.numero, `estimate.${item.key}.numero`, { type: 'number' }) : ''}
            ${textPathField('Importe estimado ($)', item.importe, `estimate.${item.key}.importe`, { money: true })}</div></section>`;
        }).join('');
        return `<h2 class="dua-section-title">Informe</h2><div class="dua-fields">
            ${choiceField('Entregamos / Recibimos', report.entregamosRecibimos, ['Entregamos', 'Recibimos'], 'report.entregamosRecibimos')}
            ${choiceField('ODA', report.volanteAdmision, ['Sí', 'No'], 'report.volanteAdmision')}
            ${choiceField('Orden tradicional / SIPAC', report.orden, ['Tradicional', 'SIPAC'], 'report.orden')}
            ${choiceField('Aplicó deducible', report.deducible, ['DM', 'RC', 'DM y RC', 'No aplica'], 'report.deducible')}
            ${choiceField('Solicitó grúa', report.solicitoGrua, ['Sí', 'No'], 'report.solicitoGrua')}
            ${choiceField('Vehículo en corralón', report.vehiculoCorralon, ['Sí', 'No'], 'report.vehiculoCorralon')}
            ${textPathField('Recuperación y/o', report.recuperacion, 'report.recuperacion')}
            ${choiceField('Solicitó ambulancia', report.solicitoAmbulancia, ['Sí', 'No'], 'report.solicitoAmbulancia')}
            ${choiceField('Solicitó abogado', report.solicitoAbogado, ['Sí', 'No'], 'report.solicitoAbogado')}
            ${textPathField('Folio', report.folio, 'report.folio')}
            ${textPathField('Informe de autoridad (MP, Juez Cívico, patrulla, etc.)', report.informeAutoridad, 'report.informeAutoridad', { multiline: true })}
            ${textPathField('Abogado asignado', report.abogadoAsignado, 'report.abogadoAsignado')}
            ${textPathField('Número de acta', report.numeroActa, 'report.numeroActa')}
            ${textPathField('Número de reporte', report.numeroReporte, 'report.numeroReporte')}</div>
            <h2 class="dua-section-title">Registro de estimaciones</h2><p class="dua-exp-detail">Marca si aplica e indica importe. Algunos conceptos incluyen contador.</p>${estimates}
            <h2 class="dua-section-title">Cierre</h2><div class="dua-fields">
            ${choiceField('Requirió supervisión de campo', report.supervisionCampo, ['Sí', 'No'], 'report.supervisionCampo')}
            ${textPathField('Supervisor asignado', report.supervisorAsignado, 'report.supervisorAsignado')}
            ${choiceField('Ajuste terminado', report.ajusteTerminado, ['Sí', 'No'], 'report.ajusteTerminado')}
            ${choiceField('Pendiente', report.pendiente, ['Sí', 'No'], 'report.pendiente')}
            ${textPathField('Conclusión del ajustador', report.conclusion, 'report.conclusion', { multiline: true })}</div>`;
    }

    function signatureHasData(strokes) { return Array.isArray(strokes) && strokes.some(stroke => Array.isArray(stroke) && stroke.length > 0); }
    function signatureSvg(strokes) {
        const paths = (strokes || []).map(points => {
            if (!points?.length) return '';
            const [first, ...rest] = points;
            const path = `M ${(first.x * 300).toFixed(1)} ${(first.y * 72).toFixed(1)} ${rest.map(point => `L ${(point.x * 300).toFixed(1)} ${(point.y * 72).toFixed(1)}`).join(' ')}`;
            return `<path d="${path}" fill="none" stroke="#0B1F3A" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>`;
        }).join('');
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="72" viewBox="0 0 300 72">${paths}</svg>`;
        return `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svg)))}`;
    }
    function signaturePreview(strokes) {
        return signatureHasData(strokes) ? `<img class="dua-signature-preview" alt="Firma capturada" src="${signatureSvg(strokes)}">` : `<div class="dua-signature-preview" style="display:grid;place-items:center;color:#64748b">Sin firma</div>`;
    }

    function signaturesStep() {
        return `<p class="dua-exp-detail">Las firmas se guardan en orden y se insertan como imágenes dentro del PDF.</p>
            <button type="button" class="dua-button dua-sign-sequence" id="dua-start-sequence"><i data-lucide=signature aria-hidden=true></i> Firmar uno por uno</button>
            ${SIGNERS.map((signer, index) => {
                const signed = signatureHasData(state.data.signatures[signer.key]);
                return `<section class="dua-signature-card"><div class="dua-signature-head"><h3>${esc(signer.label)}</h3><span>${signed ? '✓ Firma guardada' : 'Pendiente'}</span></div>
                ${signaturePreview(state.data.signatures[signer.key])}<div class="dua-signature-actions">
                <button class="dua-button" type="button" data-sign-index="${index}">${signed ? 'Volver a firmar' : 'Firmar'}</button>
                ${signed ? `<button class="dua-button secondary" type="button" data-clear-sign="${esc(signer.key)}">Borrar</button>` : ''}</div></section>`;
            }).join('')}
            <div class="dua-alert" id="dua-pdf-alert" hidden>Captura las firmas requeridas antes de generar la versión final.</div>
            <div class="dua-signature-actions"><button type="button" class="dua-button" id="dua-download-pdf"><i data-lucide=download aria-hidden=true></i> Generar, adjuntar y descargar PDF</button>
            <button type="button" class="dua-button secondary" id="dua-print-pdf"><i data-lucide=printer aria-hidden=true></i> Imprimir PDF</button>
            <button type="button" class="dua-button secondary" id="dua-attach-pdf"><i data-lucide=paperclip aria-hidden=true></i> Adjuntar DUA al expediente</button></div>`;
    }

    function setByPath(root, path, value) {
        const keys = path.split('.');
        let current = root;
        for (let index = 0; index < keys.length - 1; index++) current = current[keys[index]];
        current[keys[keys.length - 1]] = value;
    }
    function setValue(path, value) {
        if (path.startsWith('estimate.')) {
            const [, key, prop] = path.split('.');
            const estimate = state.data.estimates.find(item => item.key === key);
            if (estimate) estimate[prop] = value;
        } else setByPath(state.data, path, value);
        if (path === 'vehicles.A.folio') state.folio = value;
        queueSave();
    }
    function queueSave() {
        clearTimeout(state.saveTimer);
        state.saveTimer = setTimeout(() => {
            try { localStorage.setItem(draftKey(), JSON.stringify(state.data)); }
            catch { toast('No se pudo guardar el borrador local. Libera espacio en el navegador.', 'error'); }
            const label = $('#dua-save-status');
            if (label) label.textContent = 'Borrador guardado';
        }, 350);
        const label = $('#dua-save-status');
        if (label) label.textContent = 'Guardando…';
    }

    function renderForm() {
        const steps = stepsList();
        const step = steps[state.step] || steps[0];
        let content;
        if (step.type === 'vehicle') content = vehicleStep(step.vehicle);
        else if (step.type === 'Circunstancias') content = circumstancesStep();
        else if (step.type === 'Involucrados') content = involvedStep();
        else if (step.type === 'Informe') content = reportStep();
        else content = signaturesStep();

        const addVehicleButtons = `<button type="button" class="dua-button secondary" id="dua-add-vehicle"><i data-lucide=plus aria-hidden=true></i> Agregar vehículo</button>`;

        if (state.mapInstance) { try { state.mapInstance.remove(); } catch {} state.mapInstance = null; state.mapMarkers = {}; }

        formRoot.innerHTML = `<div class="dua-shell">
            <div class="dua-form-top"><button class="dua-back" type="button" id="dua-back-list" aria-label="Volver a expedientes"><i data-lucide=arrow-left aria-hidden=true></i></button>
            <div class="dua-form-heading"><h1>DUA · ${esc(state.folio || `Expediente #${state.id}`)}</h1><p>Declaración Universal del Accidente</p></div></div>
            <nav class="dua-progress" aria-label="Pasos del formulario">${steps.map((item, index) => `<button type="button" class="dua-step-tab" data-step="${index}" ${state.step === index ? 'aria-current="step"' : ''}><span class="dua-step-number">${index + 1}</span><span>${esc(item.label)}</span></button>`).join('')}</nav>
            ${addVehicleButtons ? `<div class="dua-add-vehicles">${addVehicleButtons}</div>` : ''}
            <section class="dua-card dua-step-panel"><div id="dua-step-content">${content}</div>
            <div class="dua-step-actions"><button type="button" class="dua-button secondary" id="dua-prev" ${state.step === 0 ? 'disabled' : ''}><i data-lucide=arrow-left aria-hidden=true></i> Anterior</button>
            <span class="dua-autosave" id="dua-save-status">Borrador local</span>
            ${state.step < steps.length - 1 ? `<button type="button" class="dua-button" id="dua-next">Siguiente <i data-lucide=arrow-right aria-hidden=true></i></button>` : `<button type="button" class="dua-button secondary" id="dua-back-expedientes">Volver a expedientes</button>`}</div></section>
        </div>`;
        window.refreshIcons?.(formRoot);
        $('#dua-back-list').addEventListener('click', closeForm);
        $('#dua-back-expedientes')?.addEventListener('click', closeForm);
        $('#dua-prev').addEventListener('click', () => goStep(state.step - 1));
        $('#dua-next')?.addEventListener('click', () => goStep(state.step + 1));
        $$('[data-step]', formRoot).forEach(button => button.addEventListener('click', () => goStep(Number(button.dataset.step))));
        $('#dua-add-vehicle')?.addEventListener('click', () => {
            state.data.vehicles.push(emptyVehicle());
            queueSave();
            renderForm();
        });
        $$('[data-delete-vehicle]').forEach(button => button.addEventListener('click', () => {
            const index = Number(button.dataset.deleteVehicle);
            if (index >= 2) {
                state.data.vehicles.splice(index, 1);
                state.step = Math.min(state.step, stepsList().length - 1);
                queueSave();
                renderForm();
            }
        }));
        $('#dua-step-content').addEventListener('input', handleFormInput);
        $('#dua-step-content').addEventListener('change', handleFormInput);
        $('#dua-step-content').addEventListener('click', handleFormClick);
        $('#dua-start-sequence')?.addEventListener('click', startSignSequence);
        $$('[data-sign-index]').forEach(button => button.addEventListener('click', () => openSignature(Number(button.dataset.signIndex))));
        $$('[data-clear-sign]').forEach(button => button.addEventListener('click', () => {
            state.data.signatures[button.dataset.clearSign] = [];
            queueSave(); renderForm();
        }));
        $('#dua-download-pdf')?.addEventListener('click', () => buildPdf('download'));
        $('#dua-attach-pdf')?.addEventListener('click', () => buildPdf('attach'));
        $('#dua-print-pdf')?.addEventListener('click', printPdf);
        initPuntoChoqueDiagram();
        initCroquisMap();
    }

    function setFieldError(input, message) {
        input.classList.toggle('dua-invalid', !!message);
        let hint = input.parentElement.querySelector('.dua-field-error');
        if (message) {
            if (!hint) {
                hint = document.createElement('small');
                hint.className = 'dua-field-error';
                input.insertAdjacentElement('afterend', hint);
            }
            hint.hidden = false;
            hint.textContent = message;
        } else if (hint) {
            hint.hidden = true;
            hint.textContent = '';
        }
    }

    function validateVehicleField(input, key, value) {
        if (key === 'vehiculoVin') {
            const vin = String(value || '').trim();
            setFieldError(input, (vin && vin.length !== 17) ? 'El Serie / VIN debe tener exactamente 17 caracteres.' : '');
        }
        if (key === 'numeroSiniestro') {
            const dup = isSiniestroDuplicado(value);
            setFieldError(input, dup ? 'Este Número de Siniestro ya existe en otro expediente.' : '');
        }
    }

    function handleFormInput(event) {
        const target = event.target;
        if (target.matches('[data-circumstance]')) {
            const vehicle = target.dataset.vehicle;
            const circumstance = target.dataset.circumstance;
            const selected = state.data.circumstances[vehicle];
            state.data.circumstances[vehicle] = target.checked
                ? [...new Set([...selected, circumstance])]
                : selected.filter(item => item !== circumstance);
            queueSave();
            return;
        }
        if (target.matches('[data-vehicle-field]')) {
            let value = target.value;
            const key = target.dataset.vehicleField;
            const meta = VEHICLE_FIELDS.find(item => item.key === key);
            if (meta?.type === 'date') value = formatDate(value);
            const vehicle = currentVehicle();
            state.data.vehicles[vehicle][key] = value;
            if (vehicle === 0 && key === 'folio') state.folio = value;
            validateVehicleField(target, key, value);
            queueSave();
            return;
        }
        if (target.matches('[data-path]')) {
            let value = target.value;
            if (target.classList.contains('dua-money')) {
                value = stripMoney(value);
                if (event.type === 'change') {
                    target.value = formatMoney(value);
                    value = target.value;
                }
            }
            setValue(target.dataset.path, value);
        }
    }
    function handleFormClick(event) {
        const button = event.target.closest('[data-choice]');
        if (!button) return;
        const { choice, path, key, value } = button.dataset;
        if (choice === 'vehicle') {
            const vehicle = currentVehicle();
            state.data.vehicles[vehicle][key] = state.data.vehicles[vehicle][key] === value ? '' : value;
        } else if (path === 'pendingOpinion') {
            state.data.pendingOpinion = value === 'Sí';
        } else {
            const current = path.split('.').reduce((entry, part) => entry?.[part], state.data);
            setValue(path, current === value ? '' : value);
        }
        queueSave();
        renderForm();
    }
    function validateStep(step) {
        const item = stepsList()[step];
        if (item?.type !== 'vehicle') return true;
        const vehicle = state.data.vehicles[item.vehicle];
        const label = vehicleLabel(item.vehicle);
        const vin = String(vehicle?.vehiculoVin || '').trim();
        if (vin && vin.length !== 17) {
            toast('El Serie / VIN del Vehículo ' + label + ' debe tener exactamente 17 caracteres.', 'error');
            return false;
        }
        if (isSiniestroDuplicado(vehicle?.numeroSiniestro)) {
            toast('El Número de Siniestro del Vehículo ' + label + ' ya existe en otro expediente.', 'error');
            return false;
        }
        return true;
    }
    function goStep(next) {
        const steps = stepsList();
        const target = Math.max(0, Math.min(steps.length - 1, next));
        if (target > state.step && !validateStep(state.step)) return;
        state.step = target;
        renderForm();
        formRoot.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    function closeForm() {
        clearTimeout(state.saveTimer);
        try { localStorage.setItem(draftKey(), JSON.stringify(state.data)); } catch {}
        formRoot.hidden = true;
        listRoot.hidden = false;
        state.id = '';
        const listUrl = new URL(window.location.href);
        listUrl.search = '';
        history.replaceState(null, '', listUrl);
        renderList();
    }

    function startSignSequence() {
        const pending = SIGNERS.findIndex(signer => !signatureHasData(state.data.signatures[signer.key]));
        openSignature(pending < 0 ? 0 : pending);
    }
    function openSignature(index) {
        state.signatureIndex = index;
        state.signatureModalStrokes = JSON.parse(JSON.stringify(state.data.signatures));
        const signer = SIGNERS[index];
        $('#dua-dialog-root').innerHTML = `<div class="dua-signature-modal" role="dialog" aria-modal="true" aria-labelledby="dua-sign-title"><section class="dua-signature-dialog">
            <h2 id="dua-sign-title">Firma ${index + 1} de ${SIGNERS.length} · ${esc(signer.label)}</h2>
            <p class="dua-exp-detail">Firma dentro del recuadro. Puedes usar mouse, lápiz o pantalla táctil.</p>
            <canvas class="dua-sign-canvas" id="dua-sign-canvas" aria-label="Área para dibujar firma"></canvas>
            <div class="dua-modal-actions"><button type="button" class="dua-button secondary" id="dua-sign-clear">Limpiar</button><button type="button" class="dua-button secondary" id="dua-sign-cancel">Cancelar</button><button type="button" class="dua-button" id="dua-sign-next">${index === SIGNERS.length - 1 ? 'Listo' : 'Siguiente'}</button></div>
            </section></div>`;
        state.signatureCanvas = setupSignatureCanvas($('#dua-sign-canvas'), state.signatureModalStrokes[signer.key] || []);
        $('#dua-sign-clear').addEventListener('click', () => state.signatureCanvas.clear());
        $('#dua-sign-cancel').addEventListener('click', () => $('#dua-dialog-root').replaceChildren());
        $('#dua-sign-next').addEventListener('click', saveSignatureAndAdvance);
    }
    function setupSignatureCanvas(canvas, existing) {
        const context = canvas.getContext('2d');
        let strokes = JSON.parse(JSON.stringify(existing || []));
        let active = null;
        function resize() {
            const bounds = canvas.getBoundingClientRect();
            const ratio = window.devicePixelRatio || 1;
            canvas.width = Math.max(1, Math.round(bounds.width * ratio));
            canvas.height = Math.max(1, Math.round(bounds.height * ratio));
            context.setTransform(ratio, 0, 0, ratio, 0, 0);
            draw();
        }
        function draw() {
            const bounds = canvas.getBoundingClientRect();
            context.clearRect(0, 0, bounds.width, bounds.height);
            context.strokeStyle = '#0B1F3A'; context.lineWidth = 2.7;
            context.lineCap = 'round'; context.lineJoin = 'round';
            [...strokes, ...(active ? [active] : [])].forEach(points => {
                if (!points.length) return;
                context.beginPath();
                points.forEach((point, index) => {
                    const x = point.x * bounds.width, y = point.y * bounds.height;
                    if (index === 0) context.moveTo(x, y); else context.lineTo(x, y);
                });
                if (points.length === 1) { context.lineTo(points[0].x * bounds.width + .2, points[0].y * bounds.height); }
                context.stroke();
            });
        }
        function position(event) {
            const rect = canvas.getBoundingClientRect();
            return { x: Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)), y: Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)) };
        }
        canvas.addEventListener('pointerdown', event => {
            event.preventDefault(); canvas.setPointerCapture(event.pointerId);
            active = [position(event)]; draw();
        });
        canvas.addEventListener('pointermove', event => {
            if (!active) return; active.push(position(event)); draw();
        });
        const finish = () => { if (!active) return; strokes.push(active); active = null; draw(); };
        canvas.addEventListener('pointerup', finish);
        canvas.addEventListener('pointercancel', finish);
        requestAnimationFrame(resize);
        window.addEventListener('resize', resize, { once: true });
        return {
            clear() { strokes = []; active = null; draw(); },
            getStrokes() { return strokes; }
        };
    }
    function saveSignatureAndAdvance() {
        const index = state.signatureIndex;
        const signer = SIGNERS[index];
        const strokes = state.signatureCanvas.getStrokes();
        if (!signatureHasData(strokes)) { toast('Dibuja la firma para poder continuar.', 'error'); return; }
        state.data.signatures[signer.key] = strokes;
        queueSave();
        const next = index + 1;
        if (next >= SIGNERS.length) {
            $('#dua-dialog-root').replaceChildren();
            renderForm();
            return;
        }
        openSignature(next);
    }

    function safeText(value) { return esc(value || '—'); }

    // ==========================================
    // PDF DUA · 2 HOJAS TAMAÑO CARTA · DISEÑO INSTITUCIONAL (STITCH)
    // ==========================================
    const hasVal = value => String(value ?? '').trim().length > 0;
    const pct = n => {
        const num = Number(n);
        if (!Number.isFinite(num)) return 0;
        return Math.max(0, Math.min(100, num));
    };
    function badge(kind, text) { return `<span class="badge badge-${kind}">${esc(text)}</span>`; }
    function dv(label, value, mono = false) {
        const filled = hasVal(value);
        const cls = `dv ${filled ? 'dv-f' : 'dv-e'}${mono ? ' dv-m' : ''}`;
        const text = filled ? esc(String(value).trim()) : '';
        return `<div class="${cls}"><span class="dv-k">${esc(label)}</span><span class="dv-v">${text}</span></div>`;
    }
    function vehicleFields(vehicle) {
        const v = vehicle || {};
        return [
            ['Aseguradora', v.compania],
            ['Póliza', v.numeroPoliza, true],
            ['N.º Siniestro', v.numeroSiniestro, true],
            ['Reporte', v.numeroReporte],
            ['Vigencia', `${v.vigenciaDe || ''}${v.vigenciaDe && v.vigenciaA ? ' → ' : ''}${v.vigenciaA || ''}`],
            ['Asegurado', v.asegurado],
            ['Conductor', `${v.conductorNombre || ''} ${v.conductorApellidos || ''}`.trim()],
            ['Tel. conductor', v.conductorTelefono, true],
            ['Licencia', `${v.licenciaNumero || ''}${v.licenciaEntidad ? ' · ' + v.licenciaEntidad : ''}${v.licenciaTipo ? ' · ' + v.licenciaTipo : ''}`],
            ['Marca / Tipo', `${v.vehiculoMarca || ''} ${v.vehiculoTipo || ''}`.trim()],
            ['Modelo / Color', `${v.vehiculoModelo || ''} ${v.vehiculoColor || ''}`.trim()],
            ['Placas', v.vehiculoPlacas, true],
            ['Uso', v.usoVehiculo],
            ['Serie / VIN', v.vehiculoVin, true]
        ];
    }
    function vehicleEmpty(vehicle) { return vehicleFields(vehicle).every(([, value]) => !hasVal(value)); }
    function vehicleCard(label, vehicle, highlight = false) {
        const body = vehicleEmpty(vehicle)
            ? `<div class="empty-note">Sin datos registrados</div>`
            : vehicleFields(vehicle).map(([k, val, mono]) => dv(k, val, mono)).join('');
        return `<div class="vcard${highlight ? ' vcard-hl' : ''}"><div class="vcard-h">${esc(label)}</div><div class="vcard-b">${body}</div></div>`;
    }
    function pdfPuntoChoque() {
        const data = state.data;
        const p = data.puntoChoquePos || { x: 50, y: 50 };
        const danos = (data.danosChoque || [])
            .map(d => `<span class="chq-dano" style="left:${pct(d.x)}%;top:${pct(d.y)}%">✕</span>`).join('');
        return `<div class="chq-frame">
            <div class="chq-cars">
                <img src="assets/img/silueta-carro.png" class="chq-car chq-a" alt="Vehículo A">
                <img src="assets/img/silueta-carro.png" class="chq-car chq-b" alt="Vehículo B">
            </div>
            <span class="chq-x" style="left:${pct(p.x)}%;top:${pct(p.y)}%">✕</span>
            ${danos}
            <div class="chq-legend"><span class="chq-dot chq-dot-x"></span>Punto de impacto &nbsp; <span class="chq-dot chq-dot-d"></span>Daño preexistente</div>
        </div>`;
    }
    function pdfCroquis() {
        const captura = state.data.croquisCaptura;
        return captura
            ? `<div class="crq-box crq-has"><img src="${captura}" alt="Croquis"></div>`
            : `<div class="crq-box crq-none">${badge('warn', 'Sin croquis')}</div>`;
    }
    function makePdfHtml() {
        const data = state.data;
        const rep = data.report || {};
        const mny = value => (hasVal(value) ? `$${formatMoney(value)}` : '');

        // ---------- helpers de render ----------
        const tag = (kind, text) => `<span class="tag tag-${kind}">${esc(text)}</span>`;
        const fld = (label, value, mono = false, center = false) => {
            const filled = hasVal(value);
            return `<div class="ef${center ? ' ef-c' : ''}"><span class="ef-k">${esc(label)}</span><span class="ef-v${mono ? ' mono' : ''}${filled ? '' : ' ef-e'}">${filled ? esc(String(value).trim()) : '&nbsp;'}</span></div>`;
        };
        const fld2 = (rows, cls = '') => `<table class="eft${cls ? ' ' + cls : ''}"><tbody>${rows.filter(Boolean).map(row => {
            const cells = row.filter(Boolean);
            if (!cells.length) return '';
            if (cells.length === 1) return `<tr><td colspan="2" class="eftd">${cells[0]}</td></tr>`;
            return `<tr>${cells.slice(0, 2).map(cell => `<td class="eftd">${cell}</td>`).join('')}</tr>`;
        }).join('')}</tbody></table>`;
        const sigCell = (key, label) => {
            const has = signatureHasData(data.signatures[key]);
            return `<div class="esig"><div class="esig-img">${has ? `<img src="${signatureSvg(data.signatures[key])}" alt="${esc(label)}" style="width:100%;height:100%;object-fit:contain;display:block">` : ''}</div><div class="esig-l">${esc(label)}</div></div>`;
        };

        // ---------- HOJA 1: helpers con tablas clásicas + CSS 100% inline ----------
        // (html2canvas no maneja bien grid/flex anidado; todo se dibuja con <table>.)
        const p1Mono = "font-family:'JetBrains Mono','SFMono-Regular',Consolas,Menlo,monospace;";
        const p1Field = (label, value, opts = {}) => {
            const filled = hasVal(value);
            const bg = opts.bg || (filled ? '#FFFFFF' : '#F3F4F5');
            const align = opts.align || 'center';
            const mono = opts.mono ? p1Mono : '';
            return `<table width="100%" style="border-collapse:collapse;table-layout:fixed;"><tr>
                <td style="border:1px solid #C2C7D1;background:#F3F4F5;padding:1px 3px;font-size:5.4px;font-weight:800;text-transform:uppercase;color:#5B6470;width:38%;vertical-align:middle;">${esc(label)}</td>
                <td style="border:1px solid #C2C7D1;background:${bg};padding:1px 4px;font-size:7px;font-weight:700;text-align:${align};vertical-align:middle;${mono}">${filled ? esc(String(value).trim()) : '&nbsp;'}</td>
            </tr></table>`;
        };
        const p1Gap = (html, top = 2) => `<table width="100%" style="border-collapse:collapse;table-layout:fixed;margin-top:${top}px;"><tr><td style="padding:0;vertical-align:top;">${html}</td></tr></table>`;
        const p1Row2 = (a, b, top = 2) => `<table width="100%" style="border-collapse:collapse;table-layout:fixed;margin-top:${top}px;"><tr>
            <td width="50%" valign="top" style="padding:0 2px 0 0;vertical-align:top;">${a}</td>
            <td width="50%" valign="top" style="padding:0 0 0 2px;vertical-align:top;">${b}</td></tr></table>`;
        const p1Row3 = (a, b, c, top = 2) => `<table width="100%" style="border-collapse:collapse;table-layout:fixed;margin-top:${top}px;"><tr>
            <td width="33.33%" valign="top" style="padding:0 2px 0 0;vertical-align:top;">${a}</td>
            <td width="33.33%" valign="top" style="padding:0 2px 0 2px;vertical-align:top;">${b}</td>
            <td width="33.33%" valign="top" style="padding:0 0 0 2px;vertical-align:top;">${c}</td></tr></table>`;
        const p1Bar = text => `<table width="100%" style="border-collapse:collapse;margin-top:3px;"><tr><td style="background:#00355F;color:#FFFFFF;padding:2px 5px;font-size:6.4px;font-weight:800;text-transform:uppercase;letter-spacing:.05em;text-align:center;">${esc(text)}</td></tr></table>`;
        const p1Card = (title, body, titleBg = '#00355F') => `<table width="100%" style="border-collapse:collapse;border:1px solid #C2C7D1;background:#FFFFFF;table-layout:fixed;">
            <tr><td style="background:${titleBg};color:#FFFFFF;padding:4px 8px;font-size:7px;font-weight:800;text-transform:uppercase;letter-spacing:.06em;">${esc(title)}</td></tr>
            <tr><td style="padding:4px 5px;vertical-align:top;">${body}</td></tr>
        </table>`;

        const vehA = data.vehicles[0] || {};
        const vehB = data.vehicles[1] || {};

        // ---------- VEHÍCULO A / B (tabla interna con bordes finos) ----------
        const p1Vehicle = (letter, raw) => {
            const v = raw || {};
            const vigencia = [v.vigenciaDe, v.vigenciaA].filter(hasVal).join(' → ');
            const nombreConductor = `${v.conductorNombre || ''} ${v.conductorApellidos || ''}`.trim();
            const edadSexo = [v.conductorEdad, v.conductorSexo].filter(hasVal).join(' / ');
            let body = '';
            body += p1Row3(
                p1Field('Fecha ocurr.', v.fechaOcurrido, { mono: true }),
                p1Field('Hora ocurr.', v.horaOcurrido, { mono: true }),
                p1Field('Fecha atención', v.fechaAtencion, { mono: true }), 0);
            body += p1Row2(p1Field('Ciudad', v.ciudad), p1Field('Colonia / crucero', v.coloniaCruce));
            body += p1Gap(p1Field('Nombre Cía.', v.compania, { bg: '#EAF1FF' }));
            body += p1Row2(p1Field('No. Póliza', v.numeroPoliza, { mono: true }), p1Field('No. Siniestro', v.numeroSiniestro, { mono: true }));
            body += p1Row2(p1Field('No. Reporte', v.numeroReporte, { mono: true }), p1Field('Vigencia', vigencia, { mono: true }));
            body += p1Row2(p1Field('Cobertura', v.cobertura), p1Field('Cobranza', v.cobranza));
            body += p1Row2(p1Field('Tipo póliza', v.tipoPoliza), p1Field('Causa', v.causa));
            body += p1Gap(p1Field('VIN', v.vehiculoVin, { mono: true }));

            body += p1Bar('Asegurado');
            body += p1Gap(p1Field('Nombre', v.asegurado));
            body += p1Gap(p1Field('Teléfono', v.telefonoAsegurado, { mono: true }));

            body += p1Bar('Conductor');
            body += p1Gap(p1Field('Nombre', nombreConductor));
            body += p1Row2(p1Field('Edad / Sexo', edadSexo), p1Field('Teléfono', v.conductorTelefono, { mono: true }));
            body += p1Gap(p1Field('Domicilio', v.conductorDomicilio));
            body += p1Gap(p1Field('Correo', v.conductorCorreo));
            body += p1Row2(p1Field('No. licencia', v.licenciaNumero, { mono: true }), p1Field('Vigencia lic.', v.licenciaValidaHasta, { mono: true }));
            body += p1Row2(p1Field('Entidad', v.licenciaEntidad), p1Field('Tipo', v.licenciaTipo));

            body += p1Bar('Vehículo');
            body += p1Row2(p1Field('Marca', v.vehiculoMarca), p1Field('Tipo', v.vehiculoTipo));
            body += p1Row2(p1Field('Modelo', v.vehiculoModelo), p1Field('Color', v.vehiculoColor));
            body += p1Row2(p1Field('Placas', v.vehiculoPlacas, { mono: true }), p1Field('Uso', v.usoVehiculo));
            body += p1Gap(p1Field('Serie / VIN', v.vehiculoVin, { mono: true }));

            return `<table width="100%" style="border-collapse:collapse;border:1px solid #C2C7D1;background:#FFFFFF;table-layout:fixed;">
                <tr><td style="background:#00355F;color:#FFFFFF;padding:4px 8px;font-size:7px;font-weight:800;text-transform:uppercase;letter-spacing:.06em;">VEHÍCULO ${esc(letter)}</td></tr>
                <tr><td style="padding:4px 5px;vertical-align:top;">${body}</td></tr>
            </table>`;
        };

        // ---------- CIRCUNSTANCIAS 1..19 ----------
        const officialCirc = [
            'Circulaba en línea recta', 'Estaba estacionado', 'Iniciaba marcha',
            'Se incorporaba a la circulación', 'Daba vuelta a la derecha', 'Daba vuelta a la izquierda',
            'Retorno / vuelta en U', 'Rebasaba', 'Cambiaba de carril', 'Retrocedía',
            'Detenido / frenando', 'Salía de cochera o estacionamiento', 'Invadió carril',
            'No respetó señal de alto', 'No respetó luz roja', 'Exceso de velocidad',
            'Abrió puerta e impactó', 'Impactó a peatón o ciclista', 'Otro'
        ];
        const circA = data.circumstances?.A || [];
        const circB = data.circumstances?.B || [];
        const p1Circunstancias = () => {
            const rows = officialCirc.map(item => {
                const a = circA.includes(item);
                const b = circB.includes(item);
                return `<tr>
                    <td width="12%" style="width:12%;padding:2.5px 3px;border-top:1px solid #C2C7D1;background:${a ? '#EAF1FF' : '#FFFFFF'};color:${a ? '#00355F' : '#9AA3AE'};font-size:8px;font-weight:800;vertical-align:middle;text-align:center;">${a ? '☒' : '☐'}</td>
                    <td width="76%" style="width:76%;padding:2.5px 3px;border-top:1px solid #C2C7D1;background:#FFFFFF;font-size:7.6px;line-height:1.15;font-weight:${a || b ? '700' : '500'};vertical-align:middle;text-align:center;">${esc(item)}</td>
                    <td width="12%" style="width:12%;padding:2.5px 3px;border-top:1px solid #C2C7D1;background:${b ? '#FEF3C7' : '#FFFFFF'};color:${b ? '#78350F' : '#9AA3AE'};font-size:8px;font-weight:800;vertical-align:middle;text-align:center;">${b ? '☒' : '☐'}</td>
                </tr>`;
            }).join('');
            return `<table width="100%" style="border-collapse:collapse;border:1px solid #C2C7D1;background:#FFFFFF;table-layout:fixed;">
                <tr><td colspan="3" style="background:#00355F;color:#FFFFFF;padding:4px 8px;font-size:7px;font-weight:800;text-transform:uppercase;letter-spacing:.06em;">CIRCUNSTANCIAS (1–19)</td></tr>
                <tr>
                    <td width="12%" style="width:12%;background:#EAF1FF;color:#00355F;padding:2.5px 3px;font-size:7px;font-weight:800;text-align:center;border-bottom:1px solid #C2C7D1;">A</td>
                    <td width="76%" style="width:76%;background:#EAF1FF;color:#00355F;padding:2.5px 3px;font-size:7px;font-weight:800;text-align:center;border-bottom:1px solid #C2C7D1;">MANIOBRA / CIRCUNSTANCIA</td>
                    <td width="12%" style="width:12%;background:#EAF1FF;color:#00355F;padding:2.5px 3px;font-size:7px;font-weight:800;text-align:center;border-bottom:1px solid #C2C7D1;">B</td>
                </tr>
                ${rows}
            </table>`;
        };

        // ---------- VEHÍCULOS ADICIONALES (C, D, E...) ----------
        const extraList = (data.vehicles || []).slice(2);
        const p1Extras = () => {
            if (!extraList.length) return '';
            const rows = extraList.map((v, idx) => {
                const letter = vehicleLabel(idx + 2);
                const veh = [v.vehiculoMarca, v.vehiculoTipo, v.vehiculoModelo, v.vehiculoColor].filter(hasVal).join(' ');
                const placas = [v.vehiculoPlacas, v.vehiculoVin].filter(hasVal).join(' · ');
                const poliza = [v.compania, v.numeroPoliza].filter(hasVal).join(' · ');
                const conductor = `${v.conductorNombre || ''} ${v.conductorApellidos || ''}`.trim();
                return `<tr>
                    <td width="11%" style="width:11%;border:1px solid #C2C7D1;background:#EAF1FF;color:#00355F;padding:2px 5px;font-size:6.3px;font-weight:800;">VEHÍCULO ${esc(letter)}</td>
                    <td style="border:1px solid #C2C7D1;padding:2px 5px;font-size:6.3px;"><b>Aseguradora / Póliza:</b> ${safeText(poliza)}</td>
                    <td style="border:1px solid #C2C7D1;padding:2px 5px;font-size:6.3px;"><b>Conductor:</b> ${safeText(conductor)}</td>
                    <td style="border:1px solid #C2C7D1;padding:2px 5px;font-size:6.3px;"><b>Vehículo:</b> ${safeText(veh)}${placas ? ` · ${esc(placas)}` : ''}</td>
                    <td style="border:1px solid #C2C7D1;padding:2px 5px;font-size:6.3px;"><b>N.º siniestro:</b> ${safeText(v.numeroSiniestro)}</td>
                </tr>`;
            }).join('');
            return `<table width="100%" style="border-collapse:collapse;table-layout:fixed;margin-bottom:8px;">
                <tr><td colspan="5" style="background:#0F4C81;color:#FFFFFF;padding:2px 8px;font-size:6.4px;font-weight:800;text-transform:uppercase;letter-spacing:.05em;">VEHÍCULOS ADICIONALES</td></tr>
                ${rows}
            </table>`;
        };

        // ---------- PUNTO DE CHOQUE A | CROQUIS | PUNTO DE CHOQUE B ----------
        const choquePos = data.puntoChoquePos || { x: 50, y: 50 };
        const xPct = pct(choquePos.x);
        const yPct = pct(choquePos.y);
        const danosMarks = (data.danosChoque || [])
            .map(d => `<span style="position:absolute;left:${pct(d.x)}%;top:${pct(d.y)}%;color:#D97706;font-weight:900;font-size:12px;line-height:1;transform:translate(-50%,-50%);">✕</span>`).join('');
        const p1Choque = letter => `<table width="100%" style="border-collapse:collapse;border:1px solid #C2C7D1;background:#FFFFFF;table-layout:fixed;">
            <tr><td style="background:#00355F;color:#FFFFFF;padding:4px 8px;font-size:7px;font-weight:800;text-transform:uppercase;letter-spacing:.06em;">PUNTO DE CHOQUE · VEHÍCULO ${esc(letter)}</td></tr>
            <tr><td style="padding:6px 5px;text-align:center;vertical-align:top;">
                <div style="position:relative;display:inline-block;height:95px;">
                    <img src="assets/img/silueta-carro.png" alt="Vehículo ${esc(letter)}" style="height:95px;width:auto;object-fit:contain;opacity:.45;display:block;">
                    <span style="position:absolute;left:${xPct}%;top:${yPct}%;color:#DC2626;font-weight:900;font-size:14px;line-height:1;transform:translate(-50%,-50%);">✕</span>
                    ${danosMarks}
                </div>
                <table width="100%" style="border-collapse:collapse;table-layout:fixed;margin-top:5px;"><tr>
                    <td style="border:1px solid #C2C7D1;background:#F3F4F5;padding:1px 4px;font-size:5.6px;font-weight:800;text-transform:uppercase;color:#5B6470;width:42%;text-align:left;">Daños apreciables</td>
                    <td style="border:1px solid #C2C7D1;background:#FFFFFF;padding:1px 4px;font-size:6.4px;text-align:left;">${hasVal(data.danosApreciables) ? esc(data.danosApreciables) : '&nbsp;'}</td>
                </tr><tr>
                    <td style="border:1px solid #C2C7D1;background:#F3F4F5;padding:1px 4px;font-size:5.6px;font-weight:800;text-transform:uppercase;color:#5B6470;width:42%;text-align:left;">Daños preexistentes</td>
                    <td style="border:1px solid #C2C7D1;background:#FFFFFF;padding:1px 4px;font-size:6.4px;text-align:left;">${hasVal(data.danosPreexistentes) ? esc(data.danosPreexistentes) : '&nbsp;'}</td>
                </tr></table>
            </td></tr>
        </table>`;
        const p1Croquis = () => {
            const captura = data.croquisCaptura;
            const box = captura
                ? `<img src="${captura}" alt="Croquis" style="width:100%;height:95px;object-fit:contain;display:block;border:1px solid #C2C7D1;background:#F3F4F5;">`
                : `<table width="100%" style="border-collapse:collapse;table-layout:fixed;"><tr><td style="height:95px;border:1px solid #C2C7D1;background:#F3F4F5;text-align:center;vertical-align:middle;font-size:7px;font-weight:700;color:#5B6470;">Sin croquis</td></tr></table>`;
            return `<table width="100%" style="border-collapse:collapse;border:1px solid #C2C7D1;background:#FFFFFF;table-layout:fixed;">
                <tr><td style="background:#00355F;color:#FFFFFF;padding:4px 8px;font-size:7px;font-weight:800;text-transform:uppercase;letter-spacing:.06em;">CROQUIS DE CRUCERO</td></tr>
                <tr><td style="padding:6px 5px;text-align:center;vertical-align:top;">
                    ${box}
                    <table width="100%" style="border-collapse:collapse;table-layout:fixed;margin-top:5px;"><tr>
                        <td style="border:1px solid #C2C7D1;background:#EAF1FF;color:#00355F;padding:1px 4px;font-size:6.2px;font-weight:800;text-align:center;">Responsable: ${safeText(data.responsible)}</td>
                        <td style="border:1px solid #C2C7D1;background:#F3F4F5;color:#00355F;padding:1px 4px;font-size:6.2px;font-weight:800;text-align:center;">Orden: ${safeText(data.orderType)}</td>
                    </tr></table>
                    <table width="100%" style="border-collapse:collapse;table-layout:fixed;margin-top:3px;"><tr>
                        <td style="border:1px solid #C2C7D1;background:#F3F4F5;padding:1px 4px;font-size:5.6px;font-weight:800;text-transform:uppercase;color:#5B6470;width:42%;text-align:left;">Punto de choque</td>
                        <td style="border:1px solid #C2C7D1;background:#FFFFFF;padding:1px 4px;font-size:6.4px;text-align:left;">${safeText(data.puntoChoque)}</td>
                    </tr></table>
                </td></tr>
            </table>`;
        };

        // ---------- firmas Hoja 1 ----------
        const p1SigCell = (key, label) => {
            const has = signatureHasData(data.signatures[key]);
            return `<td width="50%" style="padding:3px 4px;vertical-align:bottom;text-align:center;">
                <div style="height:40px;border-bottom:1px solid #5B6470;background:#FFFFFF;">${has ? `<img src="${signatureSvg(data.signatures[key])}" alt="${esc(label)}" style="width:100%;height:100%;object-fit:contain;display:block;">` : ''}</div>
                <div style="font-size:5.8px;font-weight:700;color:#5B6470;text-transform:uppercase;margin-top:2px;">${esc(label)}</div>
            </td>`;
        };
        const p1Firmas = () => {
            const signers = [
                ['conductorA', 'Conductor A'], ['conductorB', 'Conductor B'],
                ['responsable', 'Responsable'], ['ajustador', 'Ajustador']
            ];
            if (hasVal(data.adjuster2Name) || hasVal(data.adjuster2Key) || signatureHasData(data.signatures.ajustador2)) {
                signers.push(['ajustador2', 'Ajustador 2']);
            }
            const rowsHtml = [];
            for (let i = 0; i < signers.length; i += 2) {
                const a = signers[i];
                const b = signers[i + 1];
                rowsHtml.push(`<tr>${p1SigCell(a[0], a[1])}${b ? p1SigCell(b[0], b[1]) : '<td width="50%"></td>'}</tr>`);
            }
            return `<table width="100%" style="border-collapse:collapse;table-layout:fixed;">${rowsHtml.join('')}</table>`;
        };

        // ---------- página 2: involucrados ----------
        const peopleCard = letter => {
            const list = data.involved?.[letter] || [];
            const rows = [0, 1, 2].map(i => {
                const p = list[i] || {};
                const nombre = `${p.nombre || ''} ${p.apellidos || ''}`.trim();
                const full = nombre || p.edad || p.sexo || p.telefono || p.correo || p.paseMedico || p.lesiones || p.requiereNarracion;
                if (!full) return `<div class="einv einv-e"><span class="einv-n">Involucrado ${i + 1}</span><span class="einv-none">Sin datos registrados</span></div>`;
                return `<div class="einv">
                    <div class="einv-top"><span class="einv-n">Involucrado ${i + 1}</span><span class="einv-name">${safeText(nombre || '—')}</span>${p.paseMedico ? tag('soft', `Pase médico: ${p.paseMedico}`) : ''}</div>
                    <div class="einv-row"><span><b>Edad:</b> ${safeText(p.edad)}</span><span><b>Sexo:</b> ${safeText(p.sexo)}</span><span><b>Teléfono:</b> ${safeText(p.telefono)}</span><span><b>Correo:</b> ${safeText(p.correo)}</span></div>
                    <div class="einv-row"><span><b>Lesiones:</b> ${safeText(p.lesiones)}</span>${p.requiereNarracion ? `<span><b>Requiere narración:</b> ${safeText(p.requiereNarracion)}</span>` : ''}</div>
                </div>`;
            }).join('');
            return `<div class="ecard"><div class="ebar">INVOLUCRADOS · VEHÍCULO ${esc(letter)}</div><div class="ebody">${rows}</div></div>`;
        };

        // ---------- página 2: informe ----------
        const orden = rep.orden || data.orderType || '';
        const informeFields = fld2([
            [fld('Volante de admisión', rep.volanteAdmision), fld('Deducible (DM/RC)', rep.deducible)],
            [fld('Grúa', rep.solicitoGrua), fld('Corralón', rep.vehiculoCorralon)],
            [fld('Ambulancia', rep.solicitoAmbulancia), fld('Abogado', rep.solicitoAbogado)],
            [fld('Orden tradicional', orden === 'Tradicional' ? '☒ Sí' : '☐ No'), fld('Orden SIPAC', orden === 'SIPAC' ? '☒ Sí' : '☐ No')],
            [fld('Recuperación y/o', rep.recuperacion), fld('Autoridad', rep.informeAutoridad)],
            [fld('Núm. acta / reporte', [rep.numeroActa, rep.numeroReporte].filter(hasVal).join(' / '), true), fld('Abogado asignado', rep.abogadoAsignado)]
        ]);

        // ---------- página 2: estimaciones ----------
        const estimates = data.estimates || [];
        const totalEstimado = estimates.reduce((sum, item) => {
            if (!hasVal(item.importe)) return sum;
            const n = Number(String(item.importe).replace(/[^0-9.-]/g, ''));
            return Number.isFinite(n) ? sum + n : sum;
        }, 0);
        const totalStr = `$${totalEstimado.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
        const estRow = item => {
            const meta = ESTIMATES.find(entry => entry.key === item.key) || {};
            const aplica = item.aplica === 'Sí';
            const numero = meta.count && hasVal(item.numero) ? esc(item.numero) : '';
            const importe = mny(item.importe);
            const extra = item.key === 'otro' && hasVal(rep.otroEspecificar) ? ` <span class="eest-esp">(${esc(rep.otroEspecificar)})</span>` : '';
            return `<tr class="${aplica ? 'eest-on' : ''}">
                <td class="eest-a">${aplica ? '☒ Sí' : '☐ No'}</td>
                <td class="eest-c">${esc(item.label)}${extra}</td>
                <td class="eest-n">${numero}</td>
                <td class="eest-i mono">${importe}</td>
            </tr>`;
        };
        const estHead = `<thead><tr><th class="eest-a">Sí/No</th><th class="eest-c">Riesgo</th><th class="eest-n">No.</th><th class="eest-i">Imp. Estimado</th></tr></thead>`;
        const estSplit = Math.ceil(estimates.length / 2);
        const estLeft = estimates.slice(0, estSplit).map(estRow).join('');
        const estRight = estimates.slice(estSplit).map(estRow).join('');

        // ---------- página 2: franja de estado ----------
        const statusCells = [
            ['Supervisión campo', rep.supervisionCampo],
            ['Supervisor', rep.supervisorAsignado],
            ['Ajuste terminado', rep.ajusteTerminado],
            ['Pendiente', rep.pendiente]
        ].map(([label, value]) => `<td class="estd">${fld(label, value)}</td>`).join('');

        return `<!doctype html><html lang="es"><head><meta charset="utf-8"><style>
        @page{size:letter;margin:6mm}
        *{box-sizing:border-box}
        html,body{margin:0;padding:0;background:#fff}
        body{-webkit-print-color-adjust:exact;print-color-adjust:exact}
        .pdf-page{width:816px;height:1056px;padding:24px 24px 20px;overflow:hidden;background:#fff;page-break-after:always;font-family:"Plus Jakarta Sans","Inter","Helvetica Neue",Helvetica,Arial,sans-serif;color:#16202B;font-size:7.5px;line-height:1.2}
        .pdf-page:last-child{page-break-after:auto}
        .e-p2{page-break-before:always;font-size:8px}
        .mono{font-family:"JetBrains Mono","SFMono-Regular",Consolas,Menlo,monospace}
        .eband{background:#00355F;color:#fff;border-radius:10px;padding:10px 14px;margin-bottom:8px}
        .eband2{padding:8px 14px}
        .eband-t{width:100%;border-collapse:collapse}
        .eband-t td{vertical-align:middle;padding:0}
        .eband-l{width:56%}
        .eband-r{width:44%;text-align:right}
        .ebrand{font-size:6.5px;letter-spacing:.14em;text-transform:uppercase;opacity:.85;margin-bottom:2px}
        .etitle{font-size:16px;font-weight:800;text-transform:uppercase;letter-spacing:.02em;line-height:1.1}
        .etitle2{font-size:12px}
        .eband-tags{margin-bottom:4px}
        .eband-tags .tag{margin-left:4px}
        .efolio{display:inline-block;background:#fff;color:#00355F;border-radius:6px;padding:4px 8px;text-align:left}
        .efolio-k{font-size:5.5px;font-weight:800;text-transform:uppercase;letter-spacing:.08em;color:#5B6470;margin-right:4px}
        .efolio-v{font-size:8.5px;font-weight:800;margin-right:10px}
        .efolio-mini{font-size:7px;opacity:.9;margin-top:2px}
        .elayout{width:100%;border-collapse:collapse;table-layout:fixed;margin-bottom:8px}
        .ecol{width:33.33%;vertical-align:top;padding:0 4px}
        .ecol:first-child{padding-left:0}
        .ecol:last-child{padding-right:0}
        .ecol31{width:31%}
        .ecol38{width:38%}
        .ecol2{width:50%}
        .elayout2{margin-bottom:0}
        .ecard{border:1px solid #C2C7D1;border-radius:8px;background:#fff;overflow:hidden;margin-bottom:8px}
        .elayout .ecard{margin-bottom:0}
        .ebar{background:#00355F;color:#fff;padding:4px 8px;font-size:7px;font-weight:800;text-transform:uppercase;letter-spacing:.06em}
        .ebar-l{float:left}
        .ebar-r{float:right;font-weight:700;text-transform:none;letter-spacing:0;font-size:6.4px}
        .ebody{padding:6px}
        .ebody2{padding:8px}
        .sub-h{border-left:4px solid #00355F;background:#EAF1FF;color:#00355F;font-size:6.4px;font-weight:800;text-transform:uppercase;letter-spacing:.05em;padding:2px 5px;margin:5px 0 3px;text-align:center}
        .eft{width:100%;border-collapse:separate;border-spacing:2px;table-layout:fixed}
        .eft4{border-spacing:3px;margin-top:1px}
        .eftgap{margin-top:2px}
        .eftd{padding:0;vertical-align:top}
        .ef{display:table;width:100%;border:1px solid #C2C7D1;border-radius:3px;overflow:hidden;table-layout:fixed}
        .ef-k,.ef-v{display:table-cell;vertical-align:middle}
        .ef-k{width:38%;background:#F3F4F5;border-right:1px solid #C2C7D1;padding:1px 3px;font-size:5.4px;font-weight:800;text-transform:uppercase;letter-spacing:.02em;color:#5B6470;line-height:1.1}
        .ef-v{background:#EAF1FF;padding:1px 4px;font-size:7px;font-weight:700;line-height:1.15;word-break:break-word}
        .ef-v.ef-e{background:#F3F4F5}
        .ef-c .ef-v{text-align:center}
        .eft4 .ef-k{padding:2px 4px}
        .eft4 .ef-v{padding:3px 5px;font-size:6.8px;line-height:1.2}
        .ecc{width:100%;border-collapse:collapse;table-layout:fixed}
        .ecc th{background:#EAF1FF;color:#00355F;font-size:6.8px;text-transform:uppercase;letter-spacing:.04em;padding:3px 4px;border-bottom:1px solid #C2C7D1;text-align:center}
        .ecc td{padding:3px 4px;border-bottom:1px solid #ECEFF3;font-size:8px;line-height:1.15;vertical-align:middle}
        .ecc td.ect{text-align:center;font-weight:600}
        .ec-side{text-align:left;white-space:nowrap;font-size:7px;font-weight:800;color:#5B6470}
        .ec-side-r{text-align:right}
        .ecc th.ec-side{text-align:left}
        .ecc th.ec-side-r{text-align:right}
        .ec-a-lbl,.ec-b-lbl{font-weight:800;font-size:7px;color:#5B6470}
        .ec-box{font-size:10px;color:#9AA3AE;margin:0 2px;vertical-align:middle;line-height:1}
        .ec-num{display:inline-block;min-width:9px;text-align:center;font-size:7.5px;font-weight:800;color:#00355F}
        .eca-on{background:#EAF1FF;color:#00355F}
        .eca-on .ec-box{color:#00355F}
        .ecb-on{background:#FEF3C7;color:#78350F}
        .ecb-on .ec-box{color:#78350F}
        .ecr-on td{font-weight:700}
        .enote{margin-top:4px;padding:3px 5px;border:1px dashed #C2C7D1;border-radius:4px;font-size:5.8px;color:#5B6470;background:#F3F4F5}
        .eriesgo{margin-top:4px;display:table;width:100%;border:1px solid #C2C7D1;border-radius:4px;overflow:hidden}
        .eriesgo-k,.eriesgo-v{display:table-cell;padding:2px 5px;font-size:6.4px}
        .eriesgo-k{width:38%;background:#F3F4F5;font-weight:800;text-transform:uppercase;color:#5B6470;border-right:1px solid #C2C7D1}
        .eriesgo-v{background:#EAF1FF;font-weight:700}
        .eextra{margin-bottom:8px}
        .eextra-h{background:#0F4C81;color:#fff;border-radius:6px;padding:2px 8px;font-size:6.4px;font-weight:800;text-transform:uppercase;letter-spacing:.05em;margin-bottom:3px}
        .eextra-t{width:100%;border-collapse:collapse;table-layout:fixed;border:1px solid #C2C7D1}
        .eextra-t td{padding:2px 5px;border-bottom:1px solid #ECEFF3;font-size:6.3px;vertical-align:top}
        .eextra-l{width:74px;background:#EAF1FF;color:#00355F;font-weight:800}
        .eextra-c{width:21%}
        .eprotesta{font-size:6.3px;line-height:1.3;color:#3F4750;border:1px solid #C2C7D1;background:#F3F4F5;border-radius:6px;padding:4px 7px;margin-bottom:8px;text-align:justify}
        .esec{background:#0F4C81;color:#fff;border-radius:6px;padding:3px 8px;font-size:6.8px;font-weight:800;text-transform:uppercase;letter-spacing:.05em;margin-bottom:5px}
        .enart{width:100%;border-collapse:collapse;table-layout:fixed;margin-bottom:8px}
        .enartd{vertical-align:top;padding:0 4px}
        .enartd:first-child{padding-left:0}
        .enartd:last-child{padding-right:0}
        .enar{border:1px solid #C2C7D1;border-radius:8px;overflow:hidden;background:#fff;min-height:84px}
        .enar-h{background:#EAF1FF;color:#00355F;border-bottom:1px solid #C2C7D1;padding:3px 7px;font-size:6.2px;font-weight:800;text-transform:uppercase;letter-spacing:.04em}
        .enar-tx{padding:5px 7px;font-size:7px;min-height:38px;line-height:1.3}
        .etimes{border-top:1px solid #C2C7D1;background:#F3F4F5;padding:3px 7px;font-size:6.4px}
        .etimes span{margin-right:12px}
        .esign-t{width:100%;border-collapse:collapse;table-layout:fixed}
        .esign-td{padding:3px 4px;vertical-align:bottom}
        .esig{text-align:center}
        .esig-img{height:40px;border-bottom:1px solid #5B6470;background:#fff}
        .esig-l{font-size:5.8px;font-weight:700;color:#5B6470;text-transform:uppercase;margin-top:2px}
        .esil{position:relative;width:68px;height:91px;margin:0 auto 4px}
        .ex{position:absolute;color:#DC2626;font-weight:900;font-size:15px;line-height:1;transform:translate(-50%,-50%);z-index:2}
        .ecenter{text-align:center}
        .edano{margin-top:4px;text-align:left;border:1px solid #C2C7D1;border-radius:4px;overflow:hidden}
        .edano-k{display:block;background:#F3F4F5;border-bottom:1px solid #C2C7D1;padding:1px 4px;font-size:5.6px;font-weight:800;text-transform:uppercase;color:#5B6470}
        .edano-v{display:block;padding:2px 4px;font-size:6.4px;min-height:12px;line-height:1.25}
        .ecroquis{height:98px;border:1px solid #C2C7D1;border-radius:6px;background:#F3F4F5;overflow:hidden;text-align:center;margin-bottom:4px}
        .etags{text-align:center;margin:3px 0}
        .etags .tag{margin:1px 2px}
        .tag{display:inline-block;padding:1px 7px;border-radius:999px;font-size:6px;font-weight:800;line-height:1.45;white-space:nowrap}
        .tag-blue{background:#0F4C81;color:#fff}
        .tag-soft{background:#EAF1FF;color:#00355F;border:1px solid #C2C7D1}
        .tag-warn{background:#FEF3C7;color:#78350F}
        .tag-white{background:#fff;color:#00355F}
        .tag-success{background:#DCFCE7;color:#14532D}
        .efoot,.estrip{width:100%;border-collapse:collapse;table-layout:fixed}
        .efoot .estd,.estrip .estd{padding:0 2px;vertical-align:top}
        .efoot .estd:first-child,.estrip .estd:first-child{padding-left:0}
        .efoot .estd:last-child,.estrip .estd:last-child{padding-right:0}
        .eest-head{background:#EAF1FF;border-bottom:1px solid #C2C7D1;color:#00355F;font-weight:800;font-size:7px;text-transform:uppercase;letter-spacing:.04em;padding:4px 8px}
        .eest-head-l{float:left}
        .eest-head-r{float:right;text-transform:none;letter-spacing:0;font-size:7.5px}
        .eest{width:100%;border-collapse:collapse;table-layout:fixed;border:1px solid #C2C7D1}
        .eest th{background:#F3F4F5;color:#5B6470;font-size:5.6px;font-weight:800;text-transform:uppercase;letter-spacing:.03em;padding:2px 4px;border-bottom:1px solid #C2C7D1;text-align:left}
        .eest td{padding:2px 4px;border-bottom:1px solid #ECEFF3;font-size:6.5px;vertical-align:top}
        .eest th.eest-a,.eest td.eest-a{width:34px;text-align:center;white-space:nowrap}
        .eest th.eest-n,.eest td.eest-n{width:20px;text-align:center}
        .eest th.eest-i,.eest td.eest-i{width:66px;text-align:right}
        .eest-on td{background:#EAF1FF;color:#00355F;font-weight:700}
        .eest-i{font-weight:700}
        .eest-esp{font-size:5.8px;color:#5B6470;font-weight:400}
        .einv{padding:3px 0;border-bottom:1px solid #ECEFF3}
        .einv:last-child{border-bottom:0}
        .einv-n{font-weight:800;color:#00355F;font-size:6.4px;text-transform:uppercase;letter-spacing:.03em;margin-right:5px}
        .einv-name{font-weight:800;font-size:7px}
        .einv-top .tag{margin-left:4px}
        .einv-none{color:#8A929C;font-size:6.4px}
        .einv-row{font-size:6.5px;color:#3F4750;margin-top:1px}
        .einv-row span{margin-right:10px}
        .econcl{background:#FFEDE3;border:1px solid #E7C9AE;border-radius:8px;padding:9px 11px;color:#4D2600;min-height:190px}
        .econcl-h{font-size:7px;font-weight:800;text-transform:uppercase;letter-spacing:.06em;margin-bottom:4px;color:#7A3E00}
        .econcl-tx{font-size:8px;font-weight:600;line-height:1.35;min-height:80px}
        .econcl-name{border-top:1px solid #E7C9AE;padding-top:5px;margin-top:8px;font-size:6.8px}
        .e-p2 .ebar{font-size:8px;padding:5px 9px}
        .e-p2 .ebody{padding:10px}
        .e-p2 .ef-k{font-size:6px}
        .e-p2 .ef-v{font-size:8px}
        .e-p2 .einv{padding:5px 0}
        .e-p2 .einv-n{font-size:7px}
        .e-p2 .einv-name{font-size:8px}
        .e-p2 .einv-row{font-size:7.3px;margin-top:2px}
        .e-p2 .einv-none{font-size:7px}
        .e-p2 .eest th{font-size:6px;padding:3px 5px}
        .e-p2 .eest td{font-size:7.2px;padding:3px 5px}
        .e-p2 .eest-head{font-size:7.5px;padding:5px 9px}
        .e-p2 .econcl-tx{font-size:8.5px}
        </style></head><body>
        <section class="pdf-page">
            <!-- Encabezado azul (2 celdas) -->
            <table width="100%" style="border-collapse:collapse;background:#00355F;color:#FFFFFF;margin-bottom:8px;">
                <tr>
                    <td width="58%" style="padding:10px 14px;vertical-align:middle;">
                        <div style="font-size:6.5px;letter-spacing:.14em;text-transform:uppercase;opacity:.85;margin-bottom:2px;">ASPV · Ajuste y valuación de siniestros</div>
                        <div style="font-size:16px;font-weight:800;text-transform:uppercase;letter-spacing:.02em;line-height:1.1;">Declaración Universal del Accidente</div>
                        <div style="margin-top:4px;">
                            <span style="display:inline-block;padding:1px 7px;border-radius:999px;font-size:6px;font-weight:800;line-height:1.45;white-space:nowrap;background:#FFFFFF;color:#00355F;margin-right:4px;">Responsable: ${esc(data.responsible || '—')}</span>
                            <span style="display:inline-block;padding:1px 7px;border-radius:999px;font-size:6px;font-weight:800;line-height:1.45;white-space:nowrap;background:#FFFFFF;color:#00355F;">Tipo de orden: ${esc(data.orderType || '—')}</span>
                        </div>
                    </td>
                    <td width="42%" style="padding:10px 14px;vertical-align:middle;text-align:right;">
                        <table style="display:inline-table;vertical-align:middle;border-collapse:collapse;background:#FFFFFF;color:#00355F;"><tr>
                            <td style="padding:4px 8px;text-align:left;">
                                <span style="font-size:5.5px;font-weight:800;text-transform:uppercase;letter-spacing:.08em;color:#5B6470;">Folio</span>
                                <span style="font-size:8.5px;font-weight:800;${p1Mono}margin-left:4px;margin-right:10px;">${safeText(state.folio)}</span>
                                <span style="font-size:5.5px;font-weight:800;text-transform:uppercase;letter-spacing:.08em;color:#5B6470;">N.º Siniestro</span>
                                <span style="font-size:8.5px;font-weight:800;${p1Mono}margin-left:4px;">${safeText(vehA.numeroSiniestro)}</span>
                            </td>
                        </tr></table>
                    </td>
                </tr>
            </table>

            <!-- Bloque principal: 3 columnas (32% | 36% | 32%) -->
            <table width="100%" style="border-collapse:collapse;table-layout:fixed;margin-bottom:8px;">
                <tr>
                    <td width="32%" valign="top" style="width:32%;vertical-align:top;padding:0 4px 0 0;">${p1Vehicle('A', vehA)}</td>
                    <td width="36%" valign="top" style="width:36%;vertical-align:top;padding:0 4px;">${p1Circunstancias()}</td>
                    <td width="32%" valign="top" style="width:32%;vertical-align:top;padding:0 0 0 4px;">${p1Vehicle('B', vehB)}</td>
                </tr>
            </table>
            ${p1Extras()}

            <!-- Declaración bajo protesta (1 celda) -->
            <table width="100%" style="border-collapse:collapse;margin-bottom:8px;"><tr>
                <td width="100%" style="border:1px solid #C2C7D1;background:#F3F4F5;padding:4px 7px;font-size:6.3px;line-height:1.3;color:#3F4750;text-align:justify;"><b>Declaración bajo protesta de decir verdad.</b> Manifestamos que los datos, la narración, el croquis y el punto de choque contenidos en este documento son veraces y corresponden a los hechos ocurridos; cualquier omisión o falsedad será responsabilidad de quien la suscribe.</td>
            </tr></table>

            <!-- Breve narración + Firmas (50% | 50%) -->
            <table width="100%" style="border-collapse:collapse;table-layout:fixed;margin-bottom:8px;">
                <tr>
                    <td width="50%" valign="top" style="width:50%;vertical-align:top;padding:0 4px 0 0;">
                        ${p1Card('Breve narración del accidente', `
                            <table width="100%" style="border-collapse:collapse;table-layout:fixed;">
                                <tr><td style="padding:4px 6px;vertical-align:top;"><div style="min-height:34px;font-size:7px;line-height:1.3;">${safeText(data.narracion)}</div></td></tr>
                                <tr><td style="border-top:1px solid #C2C7D1;background:#F3F4F5;padding:2px 6px;font-size:6.4px;"><b>Arribo:</b> ${safeText(data.horaArribo)} &nbsp;&nbsp; <b>Término:</b> ${safeText(data.horaTermino)}</td></tr>
                            </table>`, '#0F4C81')}
                    </td>
                    <td width="50%" valign="top" style="width:50%;vertical-align:top;padding:0 0 0 4px;">
                        ${p1Card('Firmas de conformidad', p1Firmas(), '#0F4C81')}
                    </td>
                </tr>
            </table>

            <!-- Punto de choque A | Croquis | Punto de choque B (33% | 34% | 33%) -->
            <table width="100%" style="border-collapse:collapse;table-layout:fixed;margin-bottom:8px;">
                <tr>
                    <td width="33%" valign="top" style="width:33%;vertical-align:top;padding:0 3px 0 0;">${p1Choque('A')}</td>
                    <td width="34%" valign="top" style="width:34%;vertical-align:top;padding:0 3px;">${p1Croquis()}</td>
                    <td width="33%" valign="top" style="width:33%;vertical-align:top;padding:0 0 0 3px;">${p1Choque('B')}</td>
                </tr>
            </table>

            <!-- Pie: Ajustador / Clave / Dictamen -->
            <table width="100%" style="border-collapse:collapse;table-layout:fixed;margin-top:6px;">
                <tr>
                    <td width="33.33%" valign="top" style="width:33.33%;vertical-align:top;padding:0 3px 0 0;">${p1Field('Ajustador', data.adjusterName || USER_NAME)}</td>
                    <td width="33.33%" valign="top" style="width:33.33%;vertical-align:top;padding:0 3px;">${p1Field('Clave', data.adjusterKey, { mono: true })}</td>
                    <td width="33.33%" valign="top" style="width:33.33%;vertical-align:top;padding:0 0 0 3px;">${p1Field('Dictamen', data.pendingOpinion ? 'En espera' : 'Emitido')}</td>
                </tr>
            </table>
        </section>

        <section class="pdf-page e-p2">
            <div class="eband eband2">
                <table class="eband-t"><tr>
                    <td class="eband-l">
                        <div class="ebrand">ASPV · Ajuste y valuación de siniestros</div>
                        <div class="etitle etitle2">Sección involucrados en el accidente · Informe y Estimaciones</div>
                    </td>
                    <td class="eband-r">
                        <div class="eband-tags">${tag('white', 'Página 2 de 2')}</div>
                        <div class="efolio-mini mono">Folio: ${safeText(state.folio)}</div>
                    </td>
                </tr></table>
            </div>
            <table class="elayout"><tr>
                <td class="ecol ecol2">${peopleCard('A')}</td>
                <td class="ecol ecol2">${peopleCard('B')}</td>
            </tr></table>
            <div class="ecard">
                <div class="ebar"><span class="ebar-l">Informe del ajustador</span><span class="ebar-r">Folio: <b class="mono">${safeText(rep.folio || state.folio)}</b></span><div style="clear:both"></div></div>
                <div class="ebody ebody2">${informeFields}</div>
            </div>
            <div class="ecard">
                <div class="eest-head"><span class="eest-head-l">Registro de Estimaciones</span><span class="eest-head-r">Total estimado: <b class="mono">${totalStr}</b></span><div style="clear:both"></div></div>
                <div class="ebody ebody2">
                    <table class="elayout elayout2"><tr>
                        <td class="ecol ecol2"><table class="eest">${estHead}<tbody>${estLeft}</tbody></table></td>
                        <td class="ecol ecol2"><table class="eest">${estHead}<tbody>${estRight}</tbody></table></td>
                    </tr></table>
                </div>
            </div>
            <table class="estrip"><tr>${statusCells}</tr></table>
            <div class="econcl">
                <div class="econcl-h">Conclusión del ajustador</div>
                <div class="econcl-tx">${safeText(rep.conclusion)}</div>
                <div class="econcl-name">Ajustador: <b>${safeText(data.adjusterName || USER_NAME)}</b> &nbsp;·&nbsp; Clave: <b class="mono">${safeText(data.adjusterKey)}</b></div>
            </div>
        </section></body></html>`;
    }

    async function renderPdfBlob() {
        if (!window.jspdf?.jsPDF || !window.html2canvas) throw new Error('No se cargaron las herramientas PDF. Revisa tu conexión a internet e inténtalo de nuevo.');
        const root = document.createElement('div');
        root.id = 'dua-pdf-print-root';
        root.style.cssText = 'position:fixed;left:-12000px;top:0;width:816px;z-index:-1;background:#fff;';
        root.innerHTML = makePdfHtml();
        document.body.appendChild(root);
        try {
            await document.fonts?.ready;
            const pages = $$('.pdf-page', root);
            const pdf = new window.jspdf.jsPDF({ orientation: 'portrait', unit: 'mm', format: 'letter', compress: true });
            for (let index = 0; index < pages.length; index++) {
                const canvas = await window.html2canvas(pages[index], { scale: 1.5, backgroundColor: '#ffffff', useCORS: true });
                if (index > 0) pdf.addPage('letter', 'portrait');
                pdf.addImage(canvas.toDataURL('image/jpeg', .94), 'JPEG', 0, 0, 215.9, 279.4, undefined, 'FAST');
            }
            return pdf.output('blob');
        } finally {
            root.remove();
        }
    }
    function pdfFilename() {
        return `DUA_${state.folio || state.id}.pdf`.replace(/[^a-zA-Z0-9._-]/g, '_');
    }
    async function buildPdf(action) {
        const button = action === 'attach' ? $('#dua-attach-pdf') : $('#dua-download-pdf');
        const original = button.innerHTML;
        button.disabled = true; button.textContent = 'Preparando PDF…';
        try {
            const blob = await renderPdfBlob();
            if (!state.id) throw new Error('Selecciona un expediente para adjuntar el DUA Digital.');

            const formData = new FormData();
            formData.append('expedienteId', String(state.id));
            formData.append('tipoDocumento', 'DOA');
            formData.append('noAplica', 'false');
            formData.append('reemplazar', 'true');
            formData.append('dispositivoCliente', 'ASPV Web · DUA Digital');
            formData.append('archivo', new File([blob], pdfFilename(), { type: 'application/pdf' }));
            const response = await authFetch('/documentos', { method: 'POST', body: formData });
            const result = await response.json().catch(() => ({}));
            if (!response.ok || result.exito === false) throw new Error(result.mensaje || result.error || `No se pudo adjuntar el PDF (${response.status}).`);

            if (embeddedMode) {
                window.parent.postMessage(
                    { type: 'dua:document-attached', ajusteId: String(state.id) },
                    location.origin
                );
            }
            if (action === 'attach') {
                toast('DUA adjunta al expediente.', 'success');
                return;
            }

            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url; link.download = pdfFilename(); link.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            toast('PDF DUA adjunto al expediente y descargado.', 'success');
        } catch (error) { toast(error.message || 'No se pudo generar el PDF.', 'error'); }
        finally { button.disabled = false; button.innerHTML = original; window.refreshIcons?.(button); }
    }
    function printPdf() {
        const printWindow = window.open('', '_blank');
        if (!printWindow) { toast('Permite las ventanas emergentes para imprimir la DUA.', 'error'); return; }
        printWindow.document.open();
        printWindow.document.write(makePdfHtml().replace('</head>', '<style>@page{size:letter;margin:6mm}body{print-color-adjust:exact;-webkit-print-color-adjust:exact}.pdf-page{width:auto;height:auto;padding:0}</style></head>'));
        printWindow.document.close();
        printWindow.onload = () => { printWindow.focus(); printWindow.print(); };
    }

    if (window.duaCanWork) {
        const params = new URLSearchParams(location.search);
        const id = params.get('id');
        if (id) {
            const item = {
                AjusteID: id, FolioAseguradora: params.get('folio') || '',
                FechaOcurrencia: params.get('fecha') || '', Lugar: params.get('ciudad') || '',
                Seguro: params.get('compania') || '', nombre_asegurado: params.get('asegurado') || '',
                AjustadorNombre: params.get('ajustador') || ''
            };
            openForm(item);
        } else loadExpedientes();
    }
})();
