import { useEffect } from "react";
import { SesionesView } from "@/components/admin/sesiones-view";

/** Torre → Clientes → Sesiones: el cuaderno y el historial de cada persona. */
export default function Sesiones() {
  useEffect(() => {
    document.title = "Sesiones · HGG Admin";
  }, []);
  return <SesionesView />;
}
