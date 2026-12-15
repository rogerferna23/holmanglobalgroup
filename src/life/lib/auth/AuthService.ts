export interface AuthUser {
  id: string;
  email: string;
}

export interface SignUpResult {
  user: AuthUser | null;
  /** true si Supabase pide confirmar el correo antes de entrar. */
  needsConfirmation: boolean;
}

/**
 * Autenticación. Dos implementaciones: local.ts (sin contraseña real, solo para probar)
 * y supabase.ts (cuentas reales). La app no sabe cuál está usando salvo por `mode`.
 */
export interface AuthService {
  readonly mode: 'local' | 'supabase';
  getUser(): Promise<AuthUser | null>;
  signUp(email: string, password: string, nombre: string): Promise<SignUpResult>;
  signIn(email: string, password: string): Promise<AuthUser>;
  signOut(): Promise<void>;
  /** Borra la cuenta y todos sus datos. Apple lo exige dentro de la app. */
  deleteAccount(): Promise<void>;
  /** Avisa cuando cambia la sesión. Devuelve la función para dejar de escuchar. */
  onChange(cb: (user: AuthUser | null) => void): () => void;
}
