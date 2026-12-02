-- VIP con tarjeta (2 dic 2026, Holman lo pidió).
--
-- El Básico (registro desde la masterclass) no paga nada ni pone tarjeta. Sus
-- 7 días VIP guardados ahora van CON tarjeta: el botón «Empezar mis 7 días
-- VIP» abre el pago (ecos-checkout), que crea la suscripción con prueba de 7
-- días y el primer cobro al terminar. Por eso se quita el atajo sin tarjeta.

drop function if exists public.ecos_activar_prueba();
