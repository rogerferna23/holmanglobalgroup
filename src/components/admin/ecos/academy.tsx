import { useMemo, useState } from "react";
import { fmtDate } from "@/lib/ecos";
import { useAcademyLista, useEcosMembers, type AcademyRow } from "@/lib/ecos-admin-store";

/**
 * Quien dejó sus datos en /academy («Próximamente»). A Holman le llega un correo
 * por cada persona (función academy-aviso); aquí queda la lista completa.
 */
export function EcosAcademy() {
  const { data: lista, loading, error, update, remove } = useAcademyLista();
  const { data: miembros } = useEcosMembers();
  const [fallo, setFallo] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);

  const porCodigo = useMemo(
    () => new Map(miembros.filter((m) => m.referral_code).map((m) => [m.referral_code!.toUpperCase(), m.name])),
    [miembros],
  );

  function origen(f: AcademyRow): string {
    if (f.ref) return `Por ${porCodigo.get(f.ref.toUpperCase()) || f.ref}`;
    return f.campana?.utm_source ? `Campaña: ${f.campana.utm_source}` : "Directo";
  }

  async function guardarNota(f: AcademyRow, texto: string) {
    const notas = texto.trim() || null;
    if (notas === (f.notas ?? null)) return;
    setFallo(await update(f.id, { notas }));
  }

  async function borrar(f: AcademyRow) {
    if (!window.confirm(`¿Quitar a ${f.nombre} de la lista? No se puede deshacer.`)) return;
    setFallo(await remove(f.id));
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText([...new Set(lista.map((f) => f.email))].join("\n"));
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      setFallo("No se pudieron copiar los correos.");
    }
  }

  return (
    <div className="adm-card adm-card-pad">
      <div className="adm-card-head">
        <div className="adm-card-titlerow"><h2 className="adm-card-title">Lista de Academy</h2></div>
        <span className="adm-card-sub">{loading ? "Cargando…" : `${lista.length} ${lista.length === 1 ? "persona" : "personas"}`}</span>
      </div>
      <p className="adm-ecos-note">
        Personas que dejaron sus datos en <a href="/academy" target="_blank" rel="noreferrer">holmanglobalgroup.com/academy</a> para
        que les avises cuando abra. Cada vez que alguien se anota te llega un correo.
      </p>
      {(fallo || error) && <p className="adm-ecos-note adm-ecos-error">{fallo || error}</p>}

      {!loading && !error && lista.length === 0 && <p className="adm-tx-empty">Todavía no hay nadie en la lista.</p>}
      {lista.length > 0 && (
        <>
          <div className="adm-academy-tabla">
            <table className="adm-vend-table">
              <thead><tr><th>Persona</th><th>WhatsApp</th><th>Se anotó</th><th>Cómo llegó</th><th>Tu nota</th><th /></tr></thead>
              <tbody>
                {lista.map((f) => (
                  <tr key={f.id}>
                    <td><strong>{f.nombre}</strong><br /><a className="adm-ecos-sub" href={`mailto:${f.email}`}>{f.email}</a></td>
                    <td><a href={`https://wa.me/${f.whatsapp.replace(/\D/g, "")}`} target="_blank" rel="noreferrer">{f.whatsapp}</a></td>
                    <td className="adm-ecos-sub">{fmtDate(f.created_at)}</td>
                    <td className="adm-ecos-sub">{origen(f)}</td>
                    <td>
                      <input className="adm-academy-nota" type="text" defaultValue={f.notas ?? ""} placeholder="Escribe una nota" maxLength={500}
                        aria-label={`Nota sobre ${f.nombre}`} onBlur={(e) => void guardarNota(f, e.target.value)}
                        onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} />
                    </td>
                    <td><button type="button" className="adm-ecos-del" onClick={() => void borrar(f)}>Quitar</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button type="button" className="adm-add-btn" style={{ marginTop: 16 }} onClick={() => void copiar()}>
            {copiado ? "Correos copiados" : "Copiar los correos"}
          </button>
        </>
      )}
    </div>
  );
}
