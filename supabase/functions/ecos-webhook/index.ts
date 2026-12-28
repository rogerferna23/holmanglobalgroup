// ecos-webhook — Stripe avisa aqui de todo lo que pasa con las suscripciones
// de ECOS, y esta funcion es la UNICA que escribe el estado de un miembro.
// El navegador nunca toca `status`, `price_usd` ni las fechas.
//
// Endpoint en Stripe: https://<proyecto>.supabase.co/functions/v1/ecos-webhook
// Eventos a suscribir:
//   checkout.session.completed
//   customer.subscription.updated
//   customer.subscription.deleted
//   invoice.paid
//   invoice.payment_failed
//
// Variables: STRIPE_SECRET_KEY, ECOS_STRIPE_WEBHOOK_SECRET (+ las de Supabase)
// Desplegar con --no-verify-jwt: Stripe no manda JWT de Supabase, manda su firma.

import {
  adminClient,
  env,
  invoiceSubscriptionId,
  periodEnd,
  statusFromStripe,
  Stripe,
  stripeClient,
} from "../_shared/ecos.ts";

const stripe = stripeClient();
const db = adminClient();

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Método no permitido", { status: 405 });

  const sig = req.headers.get("stripe-signature");
  if (!sig) return new Response("Sin firma", { status: 400 });

  // deno-lint-ignore no-explicit-any
  let event: any;
  try {
    event = await stripe.webhooks.constructEventAsync(
      await req.text(),
      sig,
      env("ECOS_STRIPE_WEBHOOK_SECRET"),
      undefined,
      Stripe.createSubtleCryptoProvider()
    );
  } catch (err) {
    console.error("[ecos-webhook] firma inválida", err);
    return new Response("Firma inválida", { status: 400 });
  }

  // Idempotencia: Stripe reintenta; cada evento se aplica una sola vez.
  const { error: dupe } = await db
    .from("ecos_webhook_events")
    .insert({ id: event.id, type: event.type });
  if (dupe?.code === "23505") return new Response("ya procesado", { status: 200 });
  // Cualquier otro error (la base caída) no es «repetido»: que Stripe reintente.
  if (dupe) {
    console.error("[ecos-webhook] no se pudo anotar el evento", dupe);
    return new Response("error", { status: 500 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const s = await completo(event.data.object, "mode", (id) => stripe.checkout.sessions.retrieve(id));
        if (s.mode !== "subscription" || !s.subscription) break;
        const userId = s.client_reference_id ?? (s.metadata?.user_id as string | undefined);
        if (!userId) break;
        const sub = await stripe.subscriptions.retrieve(s.subscription as string);
        await applySubscription(userId, sub);
        break;
      }
      case "customer.subscription.updated":
      case "customer.subscription.deleted": {
        const sub = await completo(event.data.object, "status", (id) => stripe.subscriptions.retrieve(id));
        const userId = await miembroDe(sub);
        if (userId) await applySubscription(userId, sub);
        break;
      }
      case "invoice.paid": {
        const inv = await completo(event.data.object, "amount_paid", (id) => stripe.invoices.retrieve(id));
        // Las cuotas de la tienda (Sentido y Marca) y los planes mensuales por
        // enlace de pago también son suscripciones, pero no son del club: las
        // registra stripe-webhook.
        // Una factura sin suscripción (las que Holman manda a mano) tampoco es del club.
        if (!invoiceSubscriptionId(inv) || await esCuotaDeTienda(inv)) break;
        await recordPayment(inv);
        await causarComision(inv);
        await creditReferrerIfDue(inv);
        break;
      }
      case "invoice.payment_failed": {
        const inv = await completo(event.data.object, "customer", (id) => stripe.invoices.retrieve(id));
        // Solo la suscripción del club pausa el club: una factura suelta o el
        // mensual de otro producto con la misma tarjeta no cuentan.
        const subId = invoiceSubscriptionId(inv);
        const userId = subId ? await miembroDe(await stripe.subscriptions.retrieve(subId)) : null;
        if (userId) {
          const { data: cur } = await db.from("ecos_members").select("inactive_since").eq("id", userId).maybeSingle();
          await db.from("ecos_members").update({
            status: "pausado",
            inactive_since: cur?.inactive_since ?? new Date().toISOString(),
          }).eq("id", userId);
        }
        break;
      }
    }
  } catch (err) {
    console.error("[ecos-webhook] error aplicando", event.type, err);
    // 500 para que Stripe reintente; el registro de idempotencia se borra.
    await db.from("ecos_webhook_events").delete().eq("id", event.id);
    return new Response("error", { status: 500 });
  }

  return new Response("ok", { status: 200 });
});


/**
 * Stripe puede mandar el objeto completo («instantánea») o solo su id
 * («resumen»), según cómo esté configurado el destino de eventos. Esto acepta
 * las dos formas: si falta el campo que se necesita, pide el objeto completo.
 */
// deno-lint-ignore no-explicit-any
async function completo(obj: any, campo: string, traer: (id: string) => Promise<any>) {
  if (obj && typeof obj === "object" && obj[campo] !== undefined) return obj;
  const id = typeof obj === "string" ? obj : obj?.id;
  if (!id) return obj;
  try {
    return await traer(id);
  } catch (err) {
    console.error("[ecos-webhook] no se pudo traer el objeto", id, err);
    return obj;
  }
}

/**
 * Si la factura es de la tienda y no del club: un plan en cuotas
 * (hgg_tipo=cuotas) o un plan mensual vendido por enlace de pago
 * (hgg_tipo=enlace, dic 2026: DelegaWork Básico). Las registra stripe-webhook.
 */
const TIPOS_DE_TIENDA = ["cuotas", "enlace"];
// deno-lint-ignore no-explicit-any
async function esCuotaDeTienda(inv: any): Promise<boolean> {
  const md = inv?.parent?.subscription_details?.metadata;
  if (md && typeof md === "object" && md.hgg_tipo) return TIPOS_DE_TIENDA.includes(md.hgg_tipo);
  const subId = invoiceSubscriptionId(inv);
  if (!subId) return false;
  try {
    const sub = await stripe.subscriptions.retrieve(subId);
    return TIPOS_DE_TIENDA.includes(sub.metadata?.hgg_tipo as string);
  } catch {
    return false;
  }
}

/**
 * De qué miembro es esta suscripción, o null si no toca su acceso: porque es de
 * la tienda o de DelegaWork, o porque es una vieja del club y ya tiene otra.
 * (Dic 2026: antes bastaba con que coincidiera el cliente de Stripe, y cancelar
 * otro producto le quitaba el VIP a un miembro al día.)
 */
// deno-lint-ignore no-explicit-any
async function miembroDe(sub: any): Promise<string | null> {
  if (sub?.metadata?.hgg_tipo) return null;
  const delMetadata = sub.metadata?.user_id as string | undefined;
  const { data, error } = await db
    .from("ecos_members")
    .select("id, stripe_subscription_id")
    .eq(delMetadata ? "id" : "stripe_customer_id", delMetadata ?? sub.customer)
    .maybeSingle();
  if (error) throw new Error(`ecos_members: ${error.message}`);
  if (data?.stripe_subscription_id === sub.id) return data.id;
  // No es la que tiene guardada: solo cuenta si es una del club y está activa
  // (acaba de entrar o volvió).
  return delMetadata && statusFromStripe(sub.status) === "activo" ? delMetadata : null;
}

async function userIdFromCustomer(customerId: string): Promise<string | null> {
  const { data } = await db
    .from("ecos_members")
    .select("id")
    .eq("stripe_customer_id", customerId)
    .maybeSingle();
  return data?.id ?? null;
}

/**
 * El perfil que la persona dio al crear su cuenta. Vive en el metadata de auth
 * y solo se copia a la ficha la primera vez, cuando el pago la crea.
 */
async function perfilDelUsuario(userId: string) {
  const { data, error } = await db.auth.admin.getUserById(userId);
  if (error || !data?.user) return {};
  const md = (data.user.user_metadata ?? {}) as Record<string, unknown>;
  const str = (k: string) => (typeof md[k] === "string" && (md[k] as string).trim() ? (md[k] as string).trim() : null);
  return {
    email: data.user.email ?? null,
    name: str("name"),
    whatsapp: str("whatsapp"),
    city: str("city"),
    country: str("country"),
    business: str("business"),
    goal: str("goal"),
    show_in_directory: md.show_in_directory !== false,
  };
}

// deno-lint-ignore no-explicit-any
async function applySubscription(userId: string, sub: any) {
  const price = sub.items.data[0]?.price;
  const priceUsd = price?.unit_amount ? price.unit_amount / 100 : null;
  const status = statusFromStripe(sub.status);

  const { data: current } = await db
    .from("ecos_members")
    .select("started_at, status, inactive_since, email, cortesia, teacher")
    .eq("id", userId)
    .maybeSingle();

  const wasActive = current?.status === "activo";
  const plan = (sub.metadata?.plan as string | undefined) === "anual" ? "anual" : undefined;

  // Gracia de 14 dias: al volver a estar activo, si paso el plazo, el avance se borra.
  if (status === "activo" && current?.inactive_since) {
    await db.rpc("ecos_apply_grace", { p_member: userId });
  }

  // upsert, no update: si es su primer pago la ficha todavia no existe. Antes se
  // creaba al abrir el checkout, y entonces cualquiera que mirara el pago y se
  // fuera quedaba registrado como miembro pendiente y ocupando cupo.
  // El correo va siempre: Postgres revisa el NOT NULL de la fila a insertar
  // antes de ver el conflicto, y sin él el upsert falla aunque la ficha exista.
  const perfil = current ? { email: current.email } : await perfilDelUsuario(userId);
  const { error } = await db
    .from("ecos_members")
    .upsert({
      id: userId,
      ...perfil,
      ...(sub.metadata?.founder === "true" ? { founder: true } : {}),
      ...(sub.metadata?.ref ? { referred_by: sub.metadata.ref as string } : {}),
      status,
      stripe_customer_id: sub.customer as string,
      stripe_subscription_id: sub.id,
      ...(priceUsd ? { price_usd: priceUsd } : {}),
      ...(plan ? { plan } : {}),
      // started_at se fija una sola vez: es la base del desbloqueo por permanencia.
      started_at: current?.started_at ?? new Date(sub.start_date * 1000).toISOString(),
      current_period_end: periodEnd(sub),
      cancelled_at: status === "cancelado" ? new Date().toISOString() : null,
      // Deja de estar activo → empieza a correr la gracia. Vuelve → se limpia.
      // Con cortesía o siendo profesor no hay gracia que contar: la suscripción
      // se canceló para no cobrarle, pero sigue dentro del club.
      inactive_since: status === "activo" || current?.cortesia || current?.teacher
        ? null
        : (wasActive || !current?.inactive_since ? new Date().toISOString() : current.inactive_since),
    }, { onConflict: "id" });
  // Sin esto el error se perdía y Stripe recibía 200: lanzar hace que reintente.
  if (error) throw new Error(`ecos_members: ${error.message}`);

  // Si entro como invitado a una masterclass, queda marcado como convertido. En
  // el primer pago la ficha no existia, asi que el correo sale del perfil.
  const correo = current?.email ?? (perfil as { email?: string | null }).email ?? null;
  if (status === "activo" && correo) {
    await db.from("ecos_guests").update({ converted_id: userId }).eq("email", correo).is("converted_id", null);
  }
}

/** Cada factura pagada queda registrada: es la base del reparto historico real. */
// deno-lint-ignore no-explicit-any
async function recordPayment(inv: any) {
  if (inv.amount_paid <= 0) return;
  const userId = await userIdFromCustomer(inv.customer as string);
  const subId = invoiceSubscriptionId(inv);
  let plan: string | null = null;
  if (subId) {
    try {
      const sub = await stripe.subscriptions.retrieve(subId);
      plan = (sub.metadata?.plan as string | undefined) ?? null;
    } catch { /* sin plan */ }
  }
  await db.from("ecos_payments").upsert({
    stripe_invoice_id: inv.id,
    member_id: userId,
    amount_usd: inv.amount_paid / 100,
    plan,
    paid_at: new Date((inv.status_transitions?.paid_at ?? inv.created) * 1000).toISOString(),
  }, { onConflict: "stripe_invoice_id" });
}

/**
 * Comision de quien lo trajo, por cada mes que el referido paga.
 *
 * La regla de si cobra siempre (embajador) o solo la primera vez (afiliado)
 * vive en la base, en hgg_award_commission, y no se repite aqui: tenerla en
 * dos sitios es tenerla mal en uno de los dos tarde o temprano.
 */
// deno-lint-ignore no-explicit-any
async function causarComision(inv: any) {
  if (!inv?.id || inv.amount_paid <= 0) return;
  const userId = await userIdFromCustomer(inv.customer as string);
  if (!userId) return;

  const { data: m } = await db
    .from("ecos_members")
    .select("referred_by, name, email")
    .eq("id", userId)
    .maybeSingle();
  if (!m?.referred_by) return;

  const { error } = await db.rpc("hgg_award_commission", {
    p_referrer: m.referred_by,
    p_source: "club",
    p_source_id: inv.id,
    p_buyer_id: userId,
    p_buyer_email: m.email ?? null,
    p_buyer_name: m.name ?? null,
    p_concept: "Membresia de ECOS",
    p_base: inv.amount_paid / 100,
    p_pct: 10.0,
  });
  if (error) console.error("[ecos-webhook] comision:", error.message);
}

/**
 * Referidos: cuando el referido paga su SEGUNDO mes, quien lo trajo recibe XP
 * en las tres habilidades (una sola vez). La comision del 10% por productos
 * de HGG la gestiona Delega Work (NETWORK) a partir de referred_by.
 */
// deno-lint-ignore no-explicit-any
async function creditReferrerIfDue(inv: any) {
  const subId = invoiceSubscriptionId(inv);
  if (!subId || inv.amount_paid <= 0) return;
  const userId = await userIdFromCustomer(inv.customer as string);
  if (!userId) return;

  const { data: m } = await db.from("ecos_members").select("referred_by, referral_credited").eq("id", userId).maybeSingle();
  if (!m?.referred_by || m.referral_credited) return;

  const paid = await stripe.invoices.list({ subscription: subId, status: "paid", limit: 10 });
  // deno-lint-ignore no-explicit-any
  const realPayments = paid.data.filter((i: any) => i.amount_paid > 0).length;
  if (realPayments < 2) return;

  await db.from("ecos_members").update({ referral_credited: true }).eq("id", userId);
  const pts = 30;
  await db.from("ecos_xp_events").insert([
    { member_id: m.referred_by, skill: "ventas", points: pts, reason: "referido", note: "Trajiste a alguien que se quedó" },
    { member_id: m.referred_by, skill: "marketing", points: pts, reason: "referido", note: "Trajiste a alguien que se quedó" },
    { member_id: m.referred_by, skill: "oratoria", points: pts, reason: "referido", note: "Trajiste a alguien que se quedó" },
  ]);
  await db.rpc("ecos_refresh_badges", { m: m.referred_by });
}
