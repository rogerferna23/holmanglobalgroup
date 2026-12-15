import { createContext, useContext } from 'react';

export interface SessionActions {
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<void>;
}

export const SessionContext = createContext<SessionActions | null>(null);

export function useSession(): SessionActions {
  const v = useContext(SessionContext);
  if (!v) throw new Error('useSession debe usarse dentro de <SessionContext.Provider>');
  return v;
}
