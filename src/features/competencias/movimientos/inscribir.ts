/**
 * Suma los equipos de a uno. Con el torneo empezado el backend contesta 409 CONFIRMAR y no suma a ese
 * equipo: vuelven en `esperan`, para que la organización decida si los mete igual.
 */
export async function inscribirVarios(ids: string[], sumar: (id: string) => void | Promise<void>) {
  const esperan: string[] = [];
  const fallaron: string[] = [];
  let mensaje = '';
  let error = '';
  for (const id of ids) {
    try {
      await sumar(id);
    } catch (err) {
      const e = err as { message?: string; details?: { codigo?: string; error?: string } };
      if (e.details?.codigo === 'CONFIRMAR') {
        esperan.push(id);
        mensaje = e.details.error ?? '';
      } else {
        fallaron.push(id);
        error = e.message ?? '';
      }
    }
  }
  return { esperan, mensaje, fallaron, error };
}
