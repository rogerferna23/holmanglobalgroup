// Nombre escrito al crear la cuenta, para precargarlo en la bienvenida
// (el modo local no lo guarda en ningún lado y Supabase puede pedir confirmar el correo antes).
const KEY = 'ecos.v1.nombrePendiente';

export function savePendingName(nombre: string): void {
  try {
    localStorage.setItem(KEY, nombre);
  } catch {
    // sin almacenamiento
  }
}

export function readPendingName(): string {
  try {
    return localStorage.getItem(KEY) ?? '';
  } catch {
    return '';
  }
}

export function clearPendingName(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // sin almacenamiento
  }
}
