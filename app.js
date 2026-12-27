const CLAVE = "inventarioFacil.v1";
const $ = id => document.getElementById(id);
let datos = {productos: [], movimientos: []}, editando = null, bloqueado = false;

const entero = n => Number.isInteger(n) && n >= 0;
function valido(d) {
  return d && Array.isArray(d.productos) && Array.isArray(d.movimientos)
    && d.productos.every(p => p && typeof p.id === "string" && typeof p.nombre === "string" && entero(p.cantidad) && entero(p.minimo))
    && d.movimientos.every(m => m && typeof m.texto === "string" && typeof m.fecha === "string");
}
try {
  const t = localStorage.getItem(CLAVE);
  if (t) { const d = JSON.parse(t); if (!valido(d)) throw 0; datos = d; }
} catch (e) {
  bloqueado = true;
  $("estado").textContent = "No se pudieron leer tus datos. No se guardará nada encima; importa un respaldo.";
}

const estado = t => { $("estado").textContent = t; if (t) $("estado").scrollIntoView({block: "nearest"}); };
$("restablecer").hidden = !bloqueado;

// Ventana propia: "accion" devuelve un texto de error o nada si todo salió bien
let pendiente = null;
function ventana(titulo, texto, pideNumero, accion) {
  $("vTitulo").textContent = titulo; $("vTexto").textContent = texto;
  $("vCampo").hidden = !pideNumero; $("vNumero").disabled = !pideNumero;
  $("vNumero").value = 1; $("vError").textContent = "";
  pendiente = accion; $("ventana").showModal();
}
$("vForm").onsubmit = e => {
  e.preventDefault();
  if (!pendiente) return;
  const error = pendiente(Number($("vNumero").value));
  if (error) $("vError").textContent = error;
  else $("ventana").close();
};
$("vNo").onclick = () => $("ventana").close();
$("ventana").onclose = () => { if (!$("ventana").open) pendiente = null; };

function guardar(nuevo) {
  if (bloqueado) { estado("Guardado bloqueado. Importa un respaldo o restablece los datos."); return false; }
  try { localStorage.setItem(CLAVE, JSON.stringify(nuevo)); }
  catch (e) { estado("No se pudo guardar. Revisa el espacio del teléfono."); return false; }
  datos = nuevo; pintar(); return true;
}
const copia = () => JSON.parse(JSON.stringify(datos));
const anotar = (d, texto) => { d.movimientos.unshift({texto, fecha: new Date().toISOString()}); d.movimientos.splice(200); };

function elemento(tag, texto, padre) {
  const e = document.createElement(tag); e.textContent = texto; padre.append(e); return e;
}
function pintar() {
  const q = $("buscar").value.toLowerCase();
  $("lista").replaceChildren(); $("historial").replaceChildren();
  const vistos = datos.productos.filter(p => p.nombre.toLowerCase().includes(q));
  vistos.forEach(p => {
    const li = elemento("li", "", $("lista"));
    elemento("strong", p.nombre, li);
    elemento("div", `Existencias: ${p.cantidad}${p.cantidad <= p.minimo ? " (poco stock)" : ""}`, li);
    if (p.cantidad <= p.minimo) li.className = "bajo";
    const a = elemento("div", "", li); a.className = "acciones";
    [["Entrada", () => mover(p, 1)], ["Salida", () => mover(p, -1)], ["Editar", () => editar(p)], ["Eliminar", () => eliminar(p)]]
      .forEach(([t, f]) => elemento("button", t, a).onclick = f);
  });
  if (!vistos.length) elemento("li", datos.productos.length ? "Sin coincidencias." : "Agrega tu primer producto.", $("lista"));
  datos.movimientos.slice(0, 20).forEach(m => elemento("li", `${new Date(m.fecha).toLocaleString("es-MX")}: ${m.texto}`, $("historial")));
}
function mover(p, signo) {
  ventana(signo > 0 ? "Registrar entrada" : "Registrar salida", p.nombre, true, n => {
    if (!entero(n) || n === 0) return "Escribe un número entero mayor que cero.";
    const d = copia(), x = d.productos.find(i => i.id === p.id);
    if (!x) { pintar(); return "Ese producto ya no existe."; }
    if (x.cantidad + signo * n < 0) return "No hay suficientes existencias.";
    x.cantidad += signo * n;
    anotar(d, `${signo > 0 ? "Entrada" : "Salida"} de ${n}: ${x.nombre}`);
    if (!guardar(d)) return "No se pudo guardar.";
    if (editando === x.id) $("cantidad").value = x.cantidad;
  });
}
function limpiar() {
  editando = null; $("form").reset(); $("cancelar").hidden = true; $("tituloForm").textContent = "Agregar producto";
}
function editar(p) {
  editando = p.id;
  ["nombre", "cantidad", "minimo"].forEach(k => $(k).value = p[k]);
  $("cancelar").hidden = false; $("tituloForm").textContent = "Editar producto";
  $("form").scrollIntoView();
}
function eliminar(p) {
  ventana("Eliminar producto", `¿Eliminar "${p.nombre}"?`, false, () => {
    const d = copia();
    if (!d.productos.some(i => i.id === p.id)) { pintar(); return "Ese producto ya no existe."; }
    d.productos = d.productos.filter(i => i.id !== p.id);
    anotar(d, "Eliminado: " + p.nombre);
    if (!guardar(d)) return "No se pudo guardar.";
    if (editando === p.id) limpiar();
  });
}
$("form").onsubmit = e => {
  e.preventDefault();
  const p = {id: editando || Date.now().toString(36) + Math.random().toString(36).slice(2), nombre: $("nombre").value.trim(), cantidad: Number($("cantidad").value), minimo: Number($("minimo").value)};
  if (!p.nombre) return estado("Escribe el nombre.");
  const aplicar = () => {
    const d = copia(), i = d.productos.findIndex(x => x.id === p.id);
    if (editando && i < 0) { limpiar(); return "Ese producto ya no existe."; }
    i < 0 ? d.productos.push(p) : d.productos[i] = p;
    anotar(d, `${i < 0 ? "Alta" : "Edición"}: ${p.nombre}, cantidad ${p.cantidad}`);
    if (!guardar(d)) return "No se pudo guardar.";
    limpiar(); estado("Producto guardado."); navigator.storage?.persist?.();
  };
  if (editando) return ventana("Guardar cambios", `¿Actualizar "${p.nombre}"?`, false, aplicar);
  const error = aplicar();
  if (error) estado(error);
};
$("cancelar").onclick = limpiar;
$("buscar").oninput = pintar;
$("exportar").onclick = () => {
  if (bloqueado) return estado("No hay datos legibles para exportar.");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(datos, null, 2)], {type: "application/json"}));
  a.download = `inventario-${new Date().toISOString().slice(0, 10)}.json`;
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
$("importar").onchange = async e => {
  const f = e.target.files[0];
  e.target.value = "";
  if (!f) return;
  let d;
  try { d = JSON.parse(await f.text()); if (!valido(d)) throw 0; }
  catch (err) { return estado("El archivo no es un respaldo válido."); }
  d.movimientos.splice(200);
  ventana("Importar respaldo", "Esto reemplaza el inventario actual.", false, () => {
    const antes = bloqueado; bloqueado = false;
    if (!guardar(d)) { bloqueado = antes; return "No se pudo guardar."; }
    $("restablecer").hidden = true; limpiar(); estado("Respaldo importado.");
  });
};
$("restablecer").onclick = () => ventana("Restablecer datos", "Se borrarán los datos dañados y el inventario quedará vacío. No se puede deshacer.", false, () => {
  const antes = bloqueado; bloqueado = false;
  if (!guardar({productos: [], movimientos: []})) { bloqueado = antes; return "No se pudo restablecer."; }
  $("restablecer").hidden = true; limpiar(); estado("Datos restablecidos.");
});
let aviso;
addEventListener("beforeinstallprompt", e => { e.preventDefault(); aviso = e; $("instalar").hidden = false; });
$("instalar").onclick = async () => { await aviso.prompt(); $("instalar").hidden = true; };
if ("serviceWorker" in navigator) navigator.serviceWorker.register("service-worker.js").catch(() => {
  $("estado").textContent = "El modo sin conexión requiere HTTPS o localhost.";
});
pintar();
