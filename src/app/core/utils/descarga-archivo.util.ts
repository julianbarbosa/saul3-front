/** Espera antes de liberar la URL temporal para no cortar la descarga en equipos lentos. */
const MS_ANTES_DE_LIBERAR = 1000;

/** Descarga un `Blob` como archivo mediante un enlace temporal. */
export function descargarBlob(blob: Blob, nombreArchivo: string): void {
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombreArchivo;
  enlace.rel = 'noopener';
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), MS_ANTES_DE_LIBERAR);
}
