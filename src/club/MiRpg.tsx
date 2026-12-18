import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";

/**
 * El RPG de Holman en el botón Life (dic 2026). Su RPG (`public/rpg/`, lo genera
 * `scripts/rpg-al-panel.mjs`) usa la sesión del club y guarda en `rpg_progreso`.
 * Una cuenta con fila en esa tabla ve el RPG en Life en vez de ECOS Life; las
 * demás ni lo notan. La fila solo la lee su dueño (RLS).
 */

const CLAVE = (id: string) => `hgg-rpg:${id}`;

/** ¿Esta cuenta usa el RPG? Arranca con lo que recuerda el navegador y lo confirma con la base. */
export function useTieneRpg(): boolean {
  const { user } = useAuth();
  const id = user?.id ?? "";
  const [tiene, setTiene] = useState(() => !!id && localStorage.getItem(CLAVE(id)) === "1");

  useEffect(() => {
    if (!id) { setTiene(false); return; }
    let vivo = true;
    supabase()
      .from("rpg_progreso")
      .select("user_id")
      .limit(1)
      .then(({ data, error }) => {
        if (!vivo || error) return;
        const si = (data?.length ?? 0) > 0;
        setTiene(si);
        if (si) localStorage.setItem(CLAVE(id), "1");
        else localStorage.removeItem(CLAVE(id));
      });
    return () => { vivo = false; };
  }, [id]);

  return tiene;
}

declare global {
  interface Window { hggRenovarSesion?: () => Promise<void> }
}

/** El RPG a todo lo alto del panel. Le presta la sesión: si se vence, el panel la renueva. */
export function MiRpg() {
  useEffect(() => {
    window.hggRenovarSesion = async () => { await supabase().auth.refreshSession(); };
    return () => { delete window.hggRenovarSesion; };
  }, []);

  return (
    <div className="mi-rpg">
      <iframe src="/rpg/index.html" title="Mi RPG" className="mi-rpg-marco" />
    </div>
  );
}
