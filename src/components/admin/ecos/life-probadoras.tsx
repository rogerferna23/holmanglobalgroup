import { useCallback, useEffect, useState } from "react";
import { fmtDate } from "@/lib/ecos";
import { getSupabase } from "@/lib/supabase";

/**
 * Quien usaba la app vieja de ECOS Life (dic 2026). La función life-probadoras lee
 * el Supabase viejo, les crea la cuenta en el Básico y les manda el acceso de un
 * toque. Sus datos pasan solos cuando abren su panel (life_reclamar).
 */
type Persona = { nombre: string; email: string; habitos: number; cuenta: boolean; avisado: string | null; paso: string | null };
type Resultado = { email: string; ok: boolean; detalle: string };

async function llamar<T>(body: object): Promise<T> {
  const { data, error } = await getSupabase().functions.invoke("life-probadoras", { body });
  if (error) {
    const ctx = (error as { context?: Response }).context;
    const detalle = ctx ? await ctx.json().then((j: { error?: string }) => j.error).catch(() => null) : null;
    throw new Error(detalle || error.message);
  }
  if (data?.error) throw new Error(data.error);
  return data as T;
}

function estado(p: Persona): { texto: string; clase: string } {
  if (p.paso) return { texto: `Ya pasó (${fmtDate(p.paso)})`, clase: "ok" };
  if (p.avisado) return { texto: `Avisada el ${fmtDate(p.avisado)}, falta que entre`, clase: "" };
  if (p.cuenta) return { texto: "Tiene cuenta, sin avisar", clase: "" };
  return { texto: "Sin cuenta todavía", clase: "" };
}

export function EcosLifeProbadoras() {
  const [personas, setPersonas] = useState<Persona[] | null>(null);
  const [elegidos, setElegidos] = useState<Set<string>>(new Set());
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultado, setResultado] = useState<Resultado[] | null>(null);

  const ver = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      const r = await llamar<{ personas: Persona[] }>({ paso: "ver" });
      setPersonas(r.personas);
      setElegidos(new Set(r.personas.filter((p) => !p.paso && !p.avisado).map((p) => p.email)));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => { void ver(); }, [ver]);

  async function pasar() {
    if (elegidos.size === 0) return;
    if (!window.confirm(`Se le crea la cuenta y se le manda el correo de acceso a ${elegidos.size} ${elegidos.size === 1 ? "persona" : "personas"}. ¿Seguimos?`)) return;
    setCargando(true);
    setError(null);
    setResultado(null);
    try {
      const r = await llamar<{ resultado: Resultado[] }>({ paso: "pasar", emails: [...elegidos] });
      setResultado(r.resultado);
      await ver();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setCargando(false);
    }
  }

  function alternar(email: string) {
    setElegidos((s) => {
      const n = new Set(s);
      if (n.has(email)) n.delete(email); else n.add(email);
      return n;
    });
  }

  const pendientes = personas?.filter((p) => !p.paso).length ?? 0;

  return (
    <div className="adm-card adm-card-pad">
      <div className="adm-card-head">
        <div className="adm-card-titlerow"><h2 className="adm-card-title">Probadoras de ECOS Life</h2></div>
        <span className="adm-card-sub">{cargando ? "Cargando…" : personas ? `${personas.length} en la app vieja · ${pendientes} por pasar` : ""}</span>
      </div>
      <p className="adm-ecos-note">
        Quien usaba la app vieja de ECOS Life. Al pasarla se le crea la cuenta en el Básico con su mismo correo (si no tiene)
        y le llega un correo con el botón para entrar sin contraseña. Sus hábitos, racha, metas y diario pasan solos la primera
        vez que abre su panel.
      </p>
      {error && <p className="adm-ecos-note adm-ecos-error">{error}</p>}
      {resultado && (
        <ul className="adm-ecos-note">
          {resultado.map((r) => <li key={r.email}>{r.ok ? "Listo" : "No se pudo"}: {r.email}. {r.detalle}</li>)}
        </ul>
      )}

      {personas && personas.length > 0 && (
        <>
          <table className="adm-vend-table adm-ecos-breakdown">
            <thead><tr><th /><th>Persona</th><th>Hábitos</th><th>Cómo va</th></tr></thead>
            <tbody>
              {personas.map((p) => {
                const e = estado(p);
                return (
                  <tr key={p.email}>
                    <td>
                      <input type="checkbox" aria-label={`Elegir a ${p.nombre || p.email}`} disabled={!!p.paso || cargando}
                        checked={elegidos.has(p.email)} onChange={() => alternar(p.email)} />
                    </td>
                    <td><strong>{p.nombre || "Sin nombre"}</strong><br /><small className="adm-ecos-sub">{p.email}</small></td>
                    <td className="adm-ecos-sub">{p.habitos}</td>
                    <td>{e.clase ? <span className={`adm-pill ${e.clase}`}>{e.texto}</span> : <span className="adm-ecos-sub">{e.texto}</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div style={{ display: "flex", gap: 12, marginTop: 16, flexWrap: "wrap" }}>
            <button type="button" className="adm-add-btn" disabled={cargando || elegidos.size === 0} onClick={pasar}>
              {elegidos.size === 0 ? "Elige a quién pasar" : `Pasar y avisar a ${elegidos.size}`}
            </button>
            <button type="button" className="adm-add-btn" disabled={cargando} onClick={ver}>Actualizar</button>
          </div>
        </>
      )}
      {personas && personas.length === 0 && <p className="adm-tx-empty">No hay nadie con perfil en la app vieja.</p>}
    </div>
  );
}
