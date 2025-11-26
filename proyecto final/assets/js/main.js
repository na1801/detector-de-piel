/* ========== Config ========== */
const API_URL = "http://localhost:8001/predict"; // Cambia según tu backend
const MAX_BYTES = 10_000_000; // 10MB

/* ========== Elements ========== */
const uploadZone = document.getElementById('uploadZone');
const fileInput = document.getElementById('fileInput');
const btnSelect = document.getElementById('btnSelect');
const btnCamera = document.getElementById('btnCamera');
const btnReset = document.getElementById('btnReset');
const btnSend = document.getElementById('sendBtn');
const downloadBtn = document.getElementById('downloadBtn');

const preview = document.getElementById('preview');
const previewImg = document.getElementById('previewImg');
const emptyPreview = document.getElementById('emptyPreview');

const predClass = document.getElementById('predClass');
const predPct = document.getElementById('predPct');
const confFill = document.getElementById('confFill');

const infoDesc = document.getElementById('infoDesc');
const infoSev = document.getElementById('infoSev');
const infoRec = document.getElementById('infoRec');
const top3 = document.getElementById('top3');

let selectedFile = null;
let lastResponse = null;

/* ========== Helpers ========== */
function setPreviewImage(src) {
    if (!src) { previewImg.src = ""; emptyPreview.style.display = 'block'; previewImg.style.display = 'none'; return; }
    previewImg.src = src; previewImg.style.display = 'block'; emptyPreview.style.display = 'none';
}

function resetUI() {
    selectedFile = null; 
    lastResponse = null;
    fileInput.value = "";
    setPreviewImage(null);
    predClass.textContent = "—"; 
    predPct.textContent = "—";
    confFill.style.width = "0%";
    infoDesc.textContent = "—"; 
    infoSev.textContent = "—"; 
    infoRec.textContent = "—";
    top3.innerHTML = "";
}


function humanPct(v) { return (Number(v).toFixed(1)) + "%"; }

/* ========== Drag & Select ========== */
uploadZone.addEventListener('click', () => fileInput.click());
uploadZone.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') fileInput.click(); });

uploadZone.addEventListener('dragover', (e) => { e.preventDefault(); uploadZone.classList.add('drag'); });
uploadZone.addEventListener('dragleave', () => uploadZone.classList.remove('drag'));
uploadZone.addEventListener('drop', (e) => {
    e.preventDefault(); uploadZone.classList.remove('drag');
    const f = e.dataTransfer.files && e.dataTransfer.files[0];
    if (f) handleFileSelection(f);
});

btnSelect.addEventListener('click', () => fileInput.click());
btnCamera.addEventListener('click', () => fileInput.click()); // mobile: file input accepts camera

fileInput.addEventListener('change', (e) => {
    const f = e.target.files && e.target.files[0];
    if (f) handleFileSelection(f);
});

btnReset.addEventListener('click', resetUI);

/* ========== File handling ========== */
function handleFileSelection(file) {
    if (!file.type.startsWith('image/')) { 
        alert('Por favor selecciona una imagen.'); 
        return; 
    }
    if (file.size > MAX_BYTES) { 
        alert('La imagen supera el límite de 10MB.'); 
        return; 
    }

    selectedFile = file;

    const reader = new FileReader();
    reader.onload = (ev) => {
        setPreviewImage(ev.target.result);

        // 🔥 Enviar automáticamente sin mostrar progreso
        uploadAndPredict(file)
            .then((res) => {
                renderResult(res);
            })
            .catch(err => {
                alert(err.message || 'Error procesando la imagen');
            });
    };

    reader.readAsDataURL(file);
}

/* ========== Upload with progress (XMLHttpRequest) ========== */
function uploadAndPredict(file) {
    return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        const formData = new FormData();
        formData.append('file', file);

        xhr.open('POST', API_URL, true);

        xhr.upload.onprogress = (e) => {
            if (e.lengthComputable) {
                const pct = Math.round((e.loaded / e.total) * 100);
            }
        };

        xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) {
                try {
                    const json = JSON.parse(xhr.responseText);
                    resolve(json);
                } catch (err) {
                    reject(new Error('Respuesta inválida del servidor'));
                }
            } else {
                reject(new Error('Error en la petición: ' + xhr.status));
            }
        };

        xhr.onerror = () => reject(new Error('Error de red al subir la imagen'));
        xhr.send(formData);
    });
}

/* ========== Render results ========== */
function renderResult(r) {
    lastResponse = r;
    predClass.textContent = r.prediccion || '—';
    predPct.textContent = (r.confianza !== undefined) ? humanPct(r.confianza) : '—';
    confFill.style.width = ((r.confianza || 0)) + '%';

    // Info fallback safe
    const info = (r.informacion) ? r.informacion : { descripcion: '—', gravedad: '—', recomendacion: '—' };
    infoDesc.textContent = info.descripcion || '—';
    infoRec.textContent = info.recomendacion || '—';
    infoSev.textContent = info.gravedad || '—';
    // style severity
    infoSev.className = 'chip';
    const sev = (info.gravedad || '').toLowerCase();
    if (sev.includes('alta') || sev.includes('alta')) infoSev.style.background = '#ffefef', infoSev.style.color = '#c0392b';
    else if (sev.includes('media')) infoSev.style.background = '#fff7ed', infoSev.style.color = '#b97b00';
    else infoSev.style.background = '#f1fcf6', infoSev.style.color = '#107b3a';

    // top3
    top3.innerHTML = '';
    if (Array.isArray(r.top_3_predicciones)) {
        r.top_3_predicciones.forEach(item => {
            const div = document.createElement('div');
            div.className = 'top-item';
            div.innerHTML = `<div class="name">${item.clase}</div><div class="pct">${(Number(item.confianza || 0)).toFixed(1)}%</div>`;
            top3.appendChild(div);
        });
    }
}

/* ========== Actions ========== */
btnSend.addEventListener('click', async () => {
    if (!selectedFile) { alert('Selecciona primero una imagen.'); return; }
    try {
        const res = await uploadAndPredict(selectedFile);
        renderResult(res);
    } catch (err) {
        alert(err.message || 'Error procesando la imagen');
    }
});

/* Download report */
downloadBtn.addEventListener('click', () => {
    if (!lastResponse) { alert('No hay resultado para descargar.'); return; }

    const r = lastResponse;
    const text = [
        'REPORTE DE ANÁLISIS DERMATOLÓGICO',
        '================================',
        'Fecha: ' + new Date().toLocaleString(),
        '',
        `Predicción principal: ${r.prediccion} (${(r.confianza || 0).toFixed(1)}%)`,
        '',
        'Descripción:',
        `${(r.informacion && r.informacion.descripcion) || '—'}`,
        '',
        `Gravedad: ${(r.informacion && r.informacion.gravedad) || '—'}`,
        '',
        'Recomendación:',
        `${(r.informacion && r.informacion.recomendacion) || '—'}`,
        '',
        'Top 3:',
        ...(Array.isArray(r.top_3_predicciones) ? r.top_3_predicciones.map((p, i) => `${i + 1}. ${p.clase} - ${p.confianza.toFixed(1)}%`) : []),
        '',
        'ADVERTENCIA: Esta herramienta no reemplaza una valoración médica profesional.'
    ].join('\n');

    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `reporte_derm_${Date.now()}.txt`; a.click();
    URL.revokeObjectURL(url);
});

/* Initialize */
resetUI();