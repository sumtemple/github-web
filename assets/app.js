/* ==========================================================================
   TEMPLE · lógica de la tienda (sin dependencias)
   Modelo sin precios: el "carrito" es una solicitud de presupuesto.
   - Solicitud en localStorage (referencia -> cantidad)
   - Filtros del catálogo (familia, sistema de batería, búsqueda) y "mostrar más"
   - Solicitud rápida pegando referencias
   - Formularios: si el <form> tiene data-endpoint="https://..." se envía por POST
     (JSON). Si está vacío, se muestra la confirmación sin enviar nada: conéctalo
     a tu correo/CRM (Formspree, Make, tu servidor…) antes de publicar.
   ========================================================================== */
(() => {
  'use strict';
  const CAT = window.CATALOGO || {};
  const SITIO = window.SITIO || { corte: 14 };
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const raiz = document.querySelector('link[rel="stylesheet"][href$="estilos.css"]').getAttribute('href').replace('assets/estilos.css', '');
  const store = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* modo privado */ } }
  };
  const norm = s => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const clave = s => norm(s).replace(/[^a-z0-9]/g, '');
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  let carro = store.get('temple.solicitud', {});
  for (const r of Object.keys(carro)) if (!CAT[r]) delete carro[r];

  /* ---------- solicitud ---------- */
  function totales() {
    let lineas = 0, uds = 0;
    for (const q of Object.values(carro)) { lineas++; uds += q; }
    return { lineas, uds };
  }
  function guardar() { store.set('temple.solicitud', carro); pintarCabecera(); pintarCarro(); }
  function pintarCabecera() { const t = totales(); $$('.js-carro-n').forEach(el => { el.textContent = t.lineas; }); }
  function anadir(ref, q) {
    if (!CAT[ref] || !(q > 0)) return;
    carro[ref] = (carro[ref] || 0) + q;
    guardar();
    const p = $('.pedido'); if (p) { p.classList.remove('bump'); void p.offsetWidth; p.classList.add('bump'); }
    toast(`<span>Añadido a tu solicitud: <b>${q} × ${esc(CAT[ref].n)}</b></span><a href="${raiz}carrito.html">Ver solicitud →</a>`);
  }

  /* ---------- aviso ---------- */
  let tt;
  function toast(html) {
    const el = $('.toast'); if (!el) return;
    el.innerHTML = html; el.classList.add('on');
    clearTimeout(tt); tt = setTimeout(() => el.classList.remove('on'), 3600);
  }

  /* ---------- hora de corte y plazo ---------- */
  const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  const laborable = d => d.getDay() !== 0 && d.getDay() !== 6;
  function sumarLaborables(d, n) { const x = new Date(d); while (n > 0) { x.setDate(x.getDate() + 1); if (laborable(x)) n--; } return x; }
  function salida(ahora = new Date()) {
    const corte = new Date(ahora); corte.setHours(SITIO.corte, 0, 0, 0);
    if (laborable(ahora) && ahora < corte) return { hoy: true, fecha: ahora, quedan: corte - ahora };
    return { hoy: false, fecha: sumarLaborables(ahora, 1) };
  }
  const corto = d => `${DIAS[d.getDay()].slice(0, 3)} ${d.getDate()}`;
  function pintarCorte() {
    const s = salida();
    const el = $('#corte');
    if (el) {
      if (s.hoy) {
        const h = Math.floor(s.quedan / 3.6e6), m = Math.floor((s.quedan % 3.6e6) / 6e4);
        el.innerHTML = `Presupuesto en el día · confirma en <b>${h ? h + ' h ' : ''}${m} min</b> y sale hoy`;
      } else {
        el.innerHTML = `Presupuesto en el día · los pedidos de ahora salen el <b>${DIAS[s.fecha.getDay()]}</b>`;
      }
    }
    const en = $('.js-entrega');
    if (en) {
      const a = sumarLaborables(s.fecha, 1), b = sumarLaborables(s.fecha, 2);
      en.innerHTML = s.hoy
        ? `Si confirmas el presupuesto antes de las ${SITIO.corte}:00, <b>sale hoy</b> y lo recibes entre el <b>${corto(a)}</b> y el <b>${corto(b)}</b>.`
        : `Si lo confirmas ahora, sale el <b>${DIAS[s.fecha.getDay()]}</b> y lo recibes entre el <b>${corto(a)}</b> y el <b>${corto(b)}</b>.`;
    }
  }

  /* ---------- clics globales ---------- */
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.matches('[data-mas], [data-menos]')) {
      const inp = b.parentElement.querySelector('input');
      const min = b.closest('#lineas') ? 0 : 1;
      inp.value = Math.max(min, (parseInt(inp.value, 10) || 1) + (b.matches('[data-mas]') ? 1 : -1));
      inp.dispatchEvent(new Event('change', { bubbles: true }));
    } else if (b.matches('[data-anadir]')) {
      const inp = b.parentElement.querySelector('input');
      anadir(b.dataset.anadir, Math.max(1, parseInt(inp.value, 10) || 1));
    } else if (b.matches('[data-copiar]')) {
      (navigator.clipboard ? navigator.clipboard.writeText(b.dataset.copiar) : Promise.reject()).then(
        () => toast(`Referencia <b>${esc(b.dataset.copiar)}</b> copiada`), () => {});
    } else if (b.matches('.menu-btn')) {
      const abierto = $('#nav').classList.toggle('abierto'); b.setAttribute('aria-expanded', String(abierto));
    } else if (b.matches('[data-quitar]')) {
      delete carro[b.dataset.quitar]; guardar();
    } else if (b.matches('[data-vista]')) {
      const lista = b.dataset.vista === 'lista';
      $('#resultados').classList.toggle('lista', lista);
      $$('[data-vista]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      store.set('temple.vista', b.dataset.vista);
    }
  });
  document.addEventListener('change', e => {
    const t = e.target;
    if (t.matches('[data-linea]')) {
      const q = Math.max(0, parseInt(t.value, 10) || 0);
      if (q === 0) delete carro[t.dataset.linea]; else carro[t.dataset.linea] = q;
      guardar();
    }
  });

  /* ---------- catálogo: filtros ---------- */
  const POR_PAGINA = 60;
  function iniciarCatalogo() {
    const zona = $('#resultados'); if (!zona) return;
    const fichas = $$('.ficha', zona);
    fichas.forEach((f, i) => { f.dataset.i = i; f.dataset.txt = norm(f.dataset.busca); });
    const params = new URLSearchParams(location.search);
    const q = $('#f-q'), orden = $('#f-orden'), mas = $('#ver-mas');
    let limite = POR_PAGINA;
    if (params.get('q')) { q.value = params.get('q'); const hq = $('#q'); if (hq) hq.value = params.get('q'); }
    if (params.get('cat')) $$('input[name="cat"]').forEach(c => { c.checked = c.value === params.get('cat'); });
    if (store.get('temple.vista', 'rejilla') === 'lista') $('[data-vista="lista"]').click();

    function aplicar(reiniciar = true) {
      if (reiniciar) limite = POR_PAGINA;
      const terms = norm(q.value).split(/\s+/).filter(Boolean);
      const cats = $$('input[name="cat"]:checked').map(c => c.value);
      const sis = $$('input[name="sis"]:checked').map(c => c.value);
      const by = {
        nombre: (a, b) => a.dataset.nombre.localeCompare(b.dataset.nombre, 'es'),
        ref: (a, b) => a.dataset.ref.localeCompare(b.dataset.ref, 'es')
      }[orden.value] || ((a, b) => a.dataset.i - b.dataset.i);
      const ok = fichas.filter(f => terms.every(t => f.dataset.txt.includes(t) || clave(f.dataset.ref).includes(clave(t))) &&
        (!cats.length || cats.includes(f.dataset.cat)) && (!sis.length || sis.includes(f.dataset.sis)));
      const set = new Set(ok);
      fichas.forEach(f => { f.hidden = true; });
      fichas.slice().sort(by).forEach(f => zona.appendChild(f));
      ok.sort(by).forEach((f, i) => { f.hidden = i >= limite; });
      fichas.forEach(f => { if (!set.has(f)) f.hidden = true; });
      $('.js-n').textContent = ok.length;
      $('#vacio').classList.toggle('on', ok.length === 0);
      const resto = ok.length - limite;
      mas.hidden = resto <= 0;
      mas.textContent = `Mostrar ${Math.min(resto, POR_PAGINA)} más (quedan ${resto})`;
    }
    q.addEventListener('input', () => aplicar());
    orden.addEventListener('input', () => aplicar());
    $$('input[name="cat"], input[name="sis"]').forEach(c => c.addEventListener('change', () => aplicar()));
    mas.addEventListener('click', () => { limite += POR_PAGINA; aplicar(false); });
    aplicar();
  }

  /* ---------- solicitud: página ---------- */
  function pintarCarro() {
    const zona = $('#lineas'); if (!zona) return;
    const refs = Object.keys(carro).filter(r => CAT[r]);
    const form = $('#checkout');
    if (!refs.length) {
      zona.innerHTML = `<div class="carro-vacio"><h2>Tu solicitud está vacía</h2><p>Añade productos desde el <a href="catalogo.html">catálogo</a> o pega tu lista de referencias aquí debajo.</p></div>`;
      if (form) form.hidden = true;
    } else {
      if (form) form.hidden = false;
      const filas = refs.map(ref => {
        const p = CAT[ref], q = carro[ref];
        return `<tr>
          <td class="c-prod">${p.img ? `<img class="mini" src="${p.img}" alt="" width="64" height="48">` : ''}<span class="ref">${esc(ref)}</span><a href="producto/${p.s}.html">${esc(p.n)}</a></td>
          <td><div class="cant"><button type="button" data-menos aria-label="Menos">−</button><input type="number" min="0" value="${q}" data-linea="${esc(ref)}" aria-label="Cantidad de ${esc(p.n)}"><button type="button" data-mas aria-label="Más">+</button></div></td>
          <td class="n">${esc(p.u === 'ud' ? 'uds' : p.u + 's')}</td>
          <td class="n"><button class="quitar" type="button" data-quitar="${esc(ref)}">Quitar</button></td>
        </tr>`;
      }).join('');
      zona.innerHTML = `<table class="lineas"><thead><tr><th>Producto</th><th>Cantidad</th><th class="n">Unidad</th><th></th></tr></thead><tbody>${filas}</tbody></table>
        <p style="font-size:13px;color:var(--gris);margin:12px 0 0">Te responderemos con el precio de cada línea según la cantidad pedida.</p>`;
    }
    const t = totales();
    $('.js-r-lineas').textContent = t.lineas;
    $('.js-r-uds').textContent = t.uds;
  }

  function iniciarRapido() {
    const btn = $('#rapido-btn'); if (!btn) return;
    const indice = new Map(Object.keys(CAT).map(k => [clave(k), k]));
    btn.addEventListener('click', () => {
      const ok = [], mal = [];
      $('#rapido-txt').value.split(/\n+/).map(l => l.trim()).filter(Boolean).forEach(l => {
        const m = l.match(/^(.+?)(?:[\s,;:x×*]+(\d+))?\s*$/);
        let ref = m && indice.get(clave(m[1]));
        let q = m && parseInt(m[2], 10);
        if (!ref) { ref = indice.get(clave(l)); q = 1; }
        if (!ref) { mal.push(m ? m[1] : l); return; }
        q = q || 1;
        carro[ref] = (carro[ref] || 0) + q; ok.push(`${q} × ${ref}`);
      });
      guardar();
      $('#rapido-res').innerHTML =
        (ok.length ? `Cargado: ${esc(ok.join(', '))}.` : '') +
        (mal.length ? `<br><span class="mal">No encontradas: ${esc(mal.join(', '))}</span> — <a href="contacto.html?motivo=presupuesto&ref=${encodeURIComponent(mal.join(', '))}">te las buscamos</a>.` : '');
      if (ok.length) $('#rapido-txt').value = '';
    });
  }

  /* ---------- formularios ---------- */
  async function enviar(form, datos) {
    const url = form.dataset.endpoint;
    if (!url) { console.info('[TEMPLE] Formulario sin endpoint configurado. Datos:', datos); return true; }
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(datos) });
    return r.ok;
  }
  function iniciarCheckout() {
    const form = $('#checkout'); if (!form) return;
    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (!Object.keys(carro).length) { toast('Tu solicitud está vacía'); return; }
      const cif = form.elements.cif; cif.value = cif.value.replace(/[\s-]/g, '').toUpperCase();
      if (!form.checkValidity()) { form.reportValidity(); return; }
      const d = new Date();
      const num = `SP-${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${Math.floor(1000 + Math.random() * 9000)}`;
      const datos = {
        numero: num, fecha: d.toISOString(), cliente: Object.fromEntries(new FormData(form)),
        lineas: Object.entries(carro).map(([ref, q]) => ({ ref, nombre: CAT[ref].n, cantidad: q }))
      };
      try {
        if (!(await enviar(form, datos))) throw new Error();
        store.set('temple.ultimaSolicitud', datos);
        carro = {}; guardar();
        $('#zona-pedido').hidden = true;
        $('.js-ok-num').textContent = 'Nº ' + num;
        $('#ok-pedido').classList.add('on');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } catch { toast('No se ha podido enviar. Llámanos y lo tramitamos por teléfono.'); }
    });
  }
  function iniciarContacto() {
    const form = $('#form-contacto'); if (!form) return;
    const p = new URLSearchParams(location.search);
    if (p.get('ref')) form.elements.referencia.value = p.get('ref');
    if (p.get('motivo')) { const r = form.querySelector(`input[name="motivo"][value="${CSS.escape(p.get('motivo'))}"]`); if (r) r.checked = true; }
    if (p.get('ref') && !form.elements.mensaje.value) form.elements.mensaje.value = p.get('producto')
      ? `Quiero precio de: ${p.get('producto')} (ref. ${p.get('ref')}). Cantidad: `
      : `Quiero precio para la referencia ${p.get('ref')}. Cantidad: `;
    if (p.get('ref')) setTimeout(() => { const m = form.elements.mensaje; m.focus(); m.setSelectionRange(m.value.length, m.value.length); }, 200);
    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (!form.checkValidity()) { form.reportValidity(); return; }
      try {
        if (!(await enviar(form, Object.fromEntries(new FormData(form))))) throw new Error();
        $$('.form-grid, h2, p', form).forEach(el => { if (!el.closest('#ok-contacto')) el.hidden = true; });
        $('#ok-contacto').classList.add('on');
      } catch { toast('No se ha podido enviar. Escríbenos a nuestro correo o llámanos.'); }
    });
  }

  /* ---------- arranque ---------- */
  const hq = $('#q'); if (hq && !location.pathname.endsWith('catalogo.html')) hq.value = '';
  iniciarCatalogo();
  iniciarRapido();
  iniciarCheckout();
  iniciarContacto();
  pintarCabecera();
  pintarCarro();
  pintarCorte(); setInterval(pintarCorte, 30000);
  if (location.hash === '#rapido') setTimeout(() => { const t = $('#rapido-txt'); if (t) t.focus(); }, 300);
  window.addEventListener('storage', e => { if (e.key === 'temple.solicitud') { carro = store.get('temple.solicitud', {}); pintarCabecera(); pintarCarro(); } });
})();
