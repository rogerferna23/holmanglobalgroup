// Supabase Edge Function: receptor de webhooks de Stripe.
// Verifica firma y registra ventas exitosas en manual_sales.
//
// Deploy:
//   supabase functions deploy stripe-webhook --no-verify-jwt
//
// Env vars:
//   STRIPE_SECRET_KEY        - sk_live_... o sk_test_...
//   STRIPE_WEBHOOK_SECRET    - whsec_... (de Stripe Dashboard -> Webhooks)
//   SUPABASE_URL             - automaticamente disponible
//   SUPABASE_SERVICE_ROLE_KEY - automaticamente disponible
//   PRODUCTS_JSON            - mismo array que create-payment-intent
//   RESEND_API_KEY           - correo de confirmación al cliente (el mismo de ECOS)
//   HGG_REMITENTE            - opcional; por defecto "Holman Global Group <equipo@mkt.holmanglobalgroup.com>"
//   HGG_AVISO_VENTAS         - opcional; a quién le llega el aviso de cada venta
//                              (por defecto equipo@holmanglobalgroup.com). "no" lo apaga.
//   SITE_URL                 - opcional; por defecto https://holmanglobalgroup.com

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
// @ts-expect-error npm specifier
import Stripe from "npm:stripe@22.1.1";
// @ts-expect-error npm specifier
import { createClient } from "npm:@supabase/supabase-js@2.105.4";

// Webhook: solo Stripe lo llama (server-to-server). CORS irrelevante,
// pero respondemos vacio para evitar abuso desde browsers.
const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "https://api.stripe.com",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, stripe-signature",
};

type Product = { id: string; title: string; basePrice: number };

async function loadProduct(sb: ReturnType<typeof getSupabaseAdmin>, id: string): Promise<Product | null> {
  const { data, error } = await sb
    .from("products")
    .select("id, title, base_price")
    .eq("id", id)
    .maybeSingle();
  // Un fallo de la base no es «no existe»: se lanza para que Stripe reintente.
  if (error) throw new Error(`products: ${error.message}`);
  if (!data) return null;
  return { id: data.id, title: data.title, basePrice: Number(data.base_price) };
}

/**
 * La clave de servidor de Supabase. Desde dic 2026 es la que se llama
 * «hgg_servidor» (Settings → API Keys), no la «default»: así se puede cambiar
 * una clave sin tocar las demás. Sin ella, usa la que pone Supabase.
 */
function claveServidor(): string {
  try {
    const claves = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
    if (claves.hgg_servidor) return claves.hgg_servidor;
  } catch {
    // sin claves nuevas: sigue con la de siempre
  }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
}

function getSupabaseAdmin() {
  const url = Deno.env.get("SUPABASE_URL")!;
  const key = claveServidor();
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function localDate(iso?: string): string {
  const tz = Deno.env.get("TIMEZONE") || "America/Bogota";
  const d = iso ? new Date(iso) : new Date();
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }
  if (req.method !== "POST") {
    return new Response("Método no permitido", {
      status: 405,
      headers: CORS_HEADERS,
    });
  }

  const signature = req.headers.get("stripe-signature");
  const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
  const stripeSecret = Deno.env.get("STRIPE_SECRET_KEY");

  if (!signature || !webhookSecret || !stripeSecret) {
    return new Response(JSON.stringify({ error: "No configurado" }), {
      status: 401,
      headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
    });
  }

  const rawBody = await req.text();
  const stripe = new Stripe(stripeSecret, { apiVersion: "2026-04-22.dahlia" });

  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(
      rawBody,
      signature,
      webhookSecret
    );
  } catch (err) {
    console.warn("[stripe-webhook] signature failed", err);
    return new Response(JSON.stringify({ error: "Firma inválida" }), {
      status: 401,
      headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
    });
  }

  // Idempotencia: si ya terminamos con este event.id, salir 200. La marca se
  // pone AL FINAL (dic 2026): antes iba primero y, si algo fallaba a mitad de
  // camino, el reintento de Stripe se tomaba por repetido y la venta se perdía.
  // Procesar dos veces no duplica nada: la venta tiene id propio y los correos
  // salen solo cuando la venta es nueva.
  try {
    const { data: ya } = await getSupabaseAdmin()
      .from("stripe_processed_events")
      .select("event_id")
      .eq("event_id", event.id)
      .maybeSingle();
    if (ya) {
      return new Response(JSON.stringify({ received: true, duplicate: true }), {
        status: 200,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }
  } catch (err) {
    console.warn("[stripe-webhook] idempotency check error", err);
  }

  try {
    switch (event.type) {
      case "payment_intent.succeeded": {
        const intent = event.data.object as Stripe.PaymentIntent;
        await handleSuccess(stripe, intent);
        break;
      }
      // Planes en cuotas (nov 2026) y mensuales por enlace de pago (dic 2026):
      // cada factura pagada es una venta.
      case "invoice.paid": {
        await handleCuota(stripe, event.data.object);
        break;
      }
      case "invoice.payment_failed": {
        await avisarCuotaFallida(stripe, event.data.object);
        break;
      }
      case "payment_intent.payment_failed": {
        const intent = event.data.object as Stripe.PaymentIntent;
        await logAudit({
          action: "payment_failed",
          resource: "stripe_payment",
          resource_id: intent.id,
          metadata: {
            amount: intent.amount / 100,
            failureReason: intent.last_payment_error?.message,
          },
          status: "failure",
        });
        break;
      }
      case "charge.refunded":
      case "charge.dispute.created": {
        const c = event.data.object as { id: string; amount?: number; amount_refunded?: number; currency?: string; billing_details?: { name?: string | null; email?: string | null } };
        const disputa = event.type === "charge.dispute.created";
        const monto = (disputa ? c.amount ?? 0 : c.amount_refunded ?? c.amount ?? 0) / 100;
        const cur = String(c.currency || "usd").toUpperCase();
        await logAudit({
          action: event.type,
          resource: "stripe_charge",
          resource_id: c.id,
          metadata: { amount: monto },
          status: "failure",
        });
        await avisar(
          disputa ? `⚠️ Un cliente reclamó un cobro: ${monto} ${cur}` : `Reembolso hecho: ${monto} ${cur}`,
          disputa
            ? `<p>Un cliente reclamó un cobro de <strong>${monto} ${cur}</strong> ante su banco. Stripe da pocos días para responder con pruebas: entra a Stripe, Disputas, y respóndelo hoy.</p>`
            : `<p>Se devolvieron <strong>${monto} ${cur}</strong>${c.billing_details?.email ? ` a ${esc(c.billing_details.name || "")} (${esc(c.billing_details.email)})` : ""}.</p>
<p>La venta sigue contando como cobrada. Si se devolvió completa, cámbiala a «Cancelado» en la Torre para que no sume ni cause comisión.</p>`,
        );
        break;
      }
    }
  } catch (err) {
    // 500: Stripe lo vuelve a intentar durante tres días, así no se pierde la venta.
    console.error("[stripe-webhook] handler error", err);
    return new Response(JSON.stringify({ error: "No se pudo procesar; reintentar" }), {
      status: 500,
      headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
    });
  }

  try {
    const { error } = await getSupabaseAdmin()
      .from("stripe_processed_events")
      .insert({ event_id: event.id, event_type: event.type });
    if (error && error.code !== "23505") console.warn("[stripe-webhook] sin marcar", error.message);
  } catch (err) {
    console.warn("[stripe-webhook] sin marcar", err);
  }

  return new Response(JSON.stringify({ received: true }), {
    status: 200,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
  });
});

/** Correo interno de ventas. Si falla, solo queda en el log. */
async function avisar(asunto: string, html: string) {
  const a = (Deno.env.get("HGG_AVISO_VENTAS") ?? "equipo@holmanglobalgroup.com").trim();
  if (!a || a === "no") return;
  const e = await enviarCorreo(a, asunto, html);
  if (e) console.error("[stripe-webhook] aviso:", e);
}

/**
 * Guarda la venta. Si no se puede, lanza el error para que Stripe reintente.
 * Devuelve true si es nueva y false si ya estaba (un reintento): con eso los
 * correos no salen dos veces. La atribución es un extra: si falla con ella, se
 * reintenta sin ella.
 */
async function guardarVenta(
  sb: ReturnType<typeof getSupabaseAdmin>,
  row: { id: string } & Record<string, unknown>,
  refCode: string,
  referrerId: string | null,
): Promise<boolean> {
  const guardar = (fila: Record<string, unknown>) =>
    sb.from("manual_sales").upsert(fila, { onConflict: "id", ignoreDuplicates: true }).select("id");
  let { data, error } = await guardar(refCode ? { ...row, ref_code: refCode, referred_by: referrerId } : row);
  if (error && refCode) {
    console.warn("[stripe-webhook] venta sin atribucion:", error.message);
    ({ data, error } = await guardar(row));
  }
  if (error) throw new Error(`venta ${row.id} sin guardar: ${error.message}`);
  return (data?.length ?? 0) > 0;
}

async function handleSuccess(stripe: Stripe, intent: Stripe.PaymentIntent) {
  const productId = intent.metadata?.productId;
  const productTitle = intent.metadata?.productTitle;
  const reference = intent.metadata?.reference;

  // Sin producto de la tienda: puede ser un enlace de pago de Stripe
  // (buy.stripe.com) que Holman manda por WhatsApp. Antes se ignoraban.
  if (!productId) {
    await handleEnlaceDePago(stripe, intent);
    return;
  }

  const sbForLookup = getSupabaseAdmin();
  const encontrado = await loadProduct(sbForLookup, productId);

  // base_price está en USD. Si el cobro fue en EUR, el importe esperado es
  // round(base_price / EUR_TO_USD). Mantener EUR_TO_USD en sync con el front.
  const EUR_TO_USD = 1.08;
  const cur = (intent.currency || "usd").toLowerCase();
  const amountCharged = intent.amount / 100;
  // Con el descuento de miembro de ECOS se cobra menos que el precio de lista:
  // el esperado se calcula igual que en create-payment-intent. (Antes se
  // comparaba contra el precio de lista y estas ventas se descartaban.)
  const pctMiembro = Number(intent.metadata?.descuentoMiembro) || 0;
  const listaMayor =
    cur === "eur"
      ? Math.round((encontrado?.basePrice ?? 0) / EUR_TO_USD)
      : Math.round(encontrado?.basePrice ?? 0);
  const expected = Math.round(listaMayor * 100 * ((100 - pctMiembro) / 100)) / 100;
  // El dinero ya entró: la venta se guarda siempre (dic 2026; antes estos dos
  // casos se descartaban). Se guarda por lo cobrado y se avisa para revisarla.
  const revisar = !encontrado
    ? `el producto «${productId}» ya no está en la tienda`
    : Math.abs(amountCharged - expected) > 1
    ? `se cobró ${amountCharged} ${cur.toUpperCase()} y el precio de hoy es ${expected}`
    : "";
  if (revisar) console.warn("[stripe-webhook] venta por revisar:", revisar, intent.id);
  const cobradoUsd = cur === "eur" ? Math.round(amountCharged * EUR_TO_USD * 100) / 100 : amountCharged;
  const product: Product = {
    id: productId,
    title: encontrado?.title || productTitle || productId,
    basePrice: encontrado && !revisar ? encontrado.basePrice : cobradoUsd,
  };
  const montoVenta = revisar ? cobradoUsd : Number(intent.metadata?.amountUsd) || product.basePrice;

  // Obtener email del cliente desde el charge
  let customerEmail: string | undefined;
  let customerName: string | undefined;
  const chargeId =
    typeof intent.latest_charge === "string"
      ? intent.latest_charge
      : intent.latest_charge?.id;

  if (chargeId) {
    try {
      const charge = await stripe.charges.retrieve(chargeId);
      customerEmail = charge.billing_details?.email || undefined;
      customerName = charge.billing_details?.name || undefined;
    } catch (err) {
      console.warn("[stripe-webhook] charge retrieve failed", err);
    }
  }
  if (!customerEmail && intent.receipt_email) {
    customerEmail = intent.receipt_email;
  }

  const sb = getSupabaseAdmin();
  const id = `stripe_${intent.id}`;
  const row = {
    id,
    date: localDate(new Date(intent.created * 1000).toISOString()),
    service_id: productId,
    service_title: productTitle || product.title,
    client_name: customerName || "Cliente Stripe",
    client_email: customerEmail || "—",
    client_phone: null,
    origin: "Stripe",
    notes: `Pago automático · Intent ${intent.id}${chargeId ? ` · Charge ${chargeId}` : ""}${reference ? ` · Ref ${reference}` : ""} · Cobrado ${amountCharged} ${cur.toUpperCase()}${revisar ? ` · REVISAR: ${revisar}` : ""}`,
    // Lo cobrado de verdad: con el descuento de miembro, no es el precio de lista.
    amount: montoVenta,
    status: "Aprobado",
  };

  // Quien trajo a este comprador, si llego por el enlace de alguien. Se guarda
  // en la venta y se causa la comision. La regla de si cobra siempre o solo la
  // primera vez vive en la base, no aqui.
  const { refCode, referrerId } = await quienLoTrajo(sb, intent.metadata?.ref, customerEmail);

  const nueva = await guardarVenta(sb, row, refCode, referrerId);

  if (referrerId) {
    const { error: comErr } = await sb.rpc("hgg_award_commission", {
      p_referrer: referrerId,
      p_source: "producto",
      p_source_id: id,
      // Si compro con su sesion, se sabe quien es: asi nadie cobra comision
      // por su propia compra con su propio enlace.
      p_buyer_id: intent.metadata?.buyerId || null,
      p_buyer_email: customerEmail || null,
      p_buyer_name: customerName || null,
      p_concept: productTitle || product.title,
      p_base: montoVenta,
      p_pct: 10.0,
    });
    if (comErr) {
      console.error("[stripe-webhook] comision:", comErr.message);
      await avisar("⚠️ Una comisión no se guardó", `<p>La venta ${esc(id)} quedó registrada, pero su comisión no. Revísala en Torre, ECOS, Comisiones.</p>`);
    }
  }
  if (!nueva) return;
  if (revisar) {
    await avisar("⚠️ Venta por revisar", `<p>Entró un pago de <strong>${amountCharged} ${cur.toUpperCase()}</strong> por ${esc(productTitle || product.title)} y quedó guardado, pero ${esc(revisar)}.</p>
<p>Mírala en la Torre, Ventas de la tienda. Referencia: ${esc(reference || intent.id)}</p>`);
  }

  // Confirmación al cliente con su siguiente paso, y aviso de la venta. Si el
  // correo falla, la venta ya quedó guardada: solo se anota en el log.
  if (customerEmail) {
    const e = await enviarCorreo(
      customerEmail,
      `Tu compra está confirmada: ${productTitle || product.title}`,
      correoCliente({
        nombre: customerName,
        producto: productTitle || product.title,
        productId,
        monto: `${amountCharged.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 })} ${cur.toUpperCase()}`,
        reference,
      }),
    );
    if (e) console.error("[stripe-webhook] correo cliente:", e);
  }
  const aviso = (Deno.env.get("HGG_AVISO_VENTAS") ?? "equipo@holmanglobalgroup.com").trim();
  if (aviso && aviso !== "no") {
    const e = await enviarCorreo(
      aviso,
      `💰 Venta: ${productTitle || product.title} · ${amountCharged} ${cur.toUpperCase()}`,
      `<p><strong>${esc(productTitle || product.title)}</strong> — ${amountCharged} ${cur.toUpperCase()}${pctMiembro ? ` (con ${pctMiembro}% de miembro)` : ""}</p>
<p>Cliente: ${esc(customerName || "sin nombre")} · ${esc(customerEmail || "sin correo")}</p>
<p>Referencia: ${esc(reference || "—")}${refCode ? ` · Llegó con el código ${esc(refCode)}` : ""}</p>
<p>Siguiente paso: escríbele hoy para darle la bienvenida.</p>`,
    );
    if (e) console.error("[stripe-webhook] aviso de venta:", e);
  }

  await logAudit({
    action: "stripe.capture",
    resource: "sale",
    resource_id: id,
    user_email: customerEmail,
    metadata: { amount: product.basePrice, charged: amountCharged, currency: cur.toUpperCase(), productId, intentId: intent.id },
    status: "success",
  });
}

/**
 * Pagos por enlace de pago de Stripe (nov 2026). No traen productId: se busca
 * la sesión de checkout del enlace y se guarda la venta con el nombre del
 * producto del enlace. Solo cuenta lo que viene de un enlace: las suscripciones
 * de ECOS y las cuotas tienen su propio camino y no pasan por aquí.
 */
async function handleEnlaceDePago(stripe: Stripe, intent: Stripe.PaymentIntent) {
  let sesion: Stripe.Checkout.Session | undefined;
  try {
    const lista = await stripe.checkout.sessions.list({
      payment_intent: intent.id,
      limit: 1,
      expand: ["data.line_items"],
    });
    sesion = lista.data[0];
  } catch (err) {
    throw new Error(`enlace: no se pudo leer la sesión: ${err}`);
  }
  if (!sesion?.payment_link) return;
  // El primer mes de un enlace mensual también llega como pago suelto: lo
  // registra handleMensualDeEnlace con su factura. Aquí quedaría repetido.
  if (sesion.mode === "subscription") return;

  const linkId = typeof sesion.payment_link === "string" ? sesion.payment_link : sesion.payment_link.id;
  const item = sesion.line_items?.data?.[0];
  const titulo = item?.description || "Pago por enlace de Stripe";
  const cur = (intent.currency || "usd").toLowerCase();
  const cobrado = intent.amount_received / 100 || intent.amount / 100;
  const email = sesion.customer_details?.email?.trim().toLowerCase() || undefined;
  const nombre = sesion.customer_details?.name?.trim() || undefined;
  const telefono = sesion.customer_details?.phone || null;
  const chargeId = typeof intent.latest_charge === "string" ? intent.latest_charge : intent.latest_charge?.id;

  const sb = getSupabaseAdmin();
  const id = `stripe_${intent.id}`;
  const row = {
    id,
    date: localDate(new Date(intent.created * 1000).toISOString()),
    service_id: `enlace-${linkId}`,
    service_title: titulo,
    client_name: nombre || "Cliente Stripe",
    client_email: email || "—",
    client_phone: telefono,
    origin: "Stripe (enlace de pago)",
    notes: `Enlace de pago ${linkId} · Intent ${intent.id}${chargeId ? ` · Charge ${chargeId}` : ""} · Cobrado ${cobrado} ${cur.toUpperCase()}`,
    // Los enlaces de Holman cobran en USD; si fuera otra moneda, queda el número cobrado y la nota lo dice.
    amount: cobrado,
    status: "Aprobado",
  };

  const { refCode, referrerId } = await quienLoTrajo(sb, undefined, email);
  const nueva = await guardarVenta(sb, row, refCode, referrerId);
  if (!nueva) return;

  // Solo el aviso interno: estos pagos ya los acordó Holman con la persona,
  // así que no se manda el correo de «compra confirmada» de la tienda.
  const aviso = (Deno.env.get("HGG_AVISO_VENTAS") ?? "equipo@holmanglobalgroup.com").trim();
  if (aviso && aviso !== "no") {
    const e = await enviarCorreo(
      aviso,
      `💰 Pago por enlace: ${titulo} · ${cobrado} ${cur.toUpperCase()}`,
      `<p><strong>${esc(titulo)}</strong> — ${cobrado} ${cur.toUpperCase()}</p>
<p>Cliente: ${esc(nombre || "sin nombre")} · ${esc(email || "sin correo")}${telefono ? ` · ${esc(telefono)}` : ""}</p>
<p>Ya quedó en Ventas de la tienda y en el Tablero. No lo anotes otra vez en Finanzas.</p>`,
    );
    if (e) console.error("[stripe-webhook] aviso de enlace:", e);
  }

  await logAudit({
    action: "stripe.capture",
    resource: "sale",
    resource_id: id,
    user_email: email,
    metadata: { charged: cobrado, currency: cur.toUpperCase(), paymentLink: linkId, intentId: intent.id },
    status: "success",
  });
}

/**
 * Quien trajo al comprador: el código que viajó en la compra o, si no hay,
 * el embajador que lo llevó a su Sesión de Claridad (pagó desde otro celular
 * o con el enlace que le mandó el closer).
 */
async function quienLoTrajo(
  sb: ReturnType<typeof getSupabaseAdmin>,
  ref: string | undefined,
  email: string | undefined,
): Promise<{ refCode: string; referrerId: string | null }> {
  let refCode = (ref || "").trim();
  let referrerId: string | null = null;
  if (refCode) {
    const { data } = await sb.rpc("hgg_resolve_code", { p_code: refCode });
    referrerId = (data as string | null) ?? null;
  }
  if (!refCode && email) {
    const { data: cita } = await sb.from("hgg_citas").select("ref_code, referrer")
      .eq("email", email.trim().toLowerCase()).not("referrer", "is", null)
      .order("created_at", { ascending: true }).limit(1).maybeSingle();
    if (cita?.referrer) {
      refCode = String(cita.ref_code ?? "");
      referrerId = String(cita.referrer);
    }
  }
  return { refCode, referrerId };
}

// deno-lint-ignore no-explicit-any
function subIdDe(inv: any): string | null {
  const d = inv?.subscription;
  if (typeof d === "string") return d;
  if (d?.id) return d.id;
  const n = inv?.parent?.subscription_details?.subscription;
  if (typeof n === "string") return n;
  return n?.id ?? null;
}

/**
 * Una cuota pagada de un plan en cuotas (suscripción con hgg_tipo=cuotas,
 * creada por create-payment-intent). Cada cuota se guarda como venta con su
 * comisión; al pagar la última, la suscripción se cancela al final del
 * periodo, así Stripe no cobra una más. Las suscripciones de ECOS no llevan
 * hgg_tipo y se ignoran aquí (las atiende ecos-webhook).
 */
// deno-lint-ignore no-explicit-any
async function handleCuota(stripe: Stripe, obj: any) {
  // deno-lint-ignore no-explicit-any
  const inv: any = obj?.amount_paid !== undefined ? obj : await stripe.invoices.retrieve(obj?.id ?? obj);
  const subId = subIdDe(inv);
  if (!subId || !(inv.amount_paid > 0)) return;
  const sub = await stripe.subscriptions.retrieve(subId, { expand: ["default_payment_method"] });
  const md = (sub.metadata ?? {}) as Record<string, string>;
  if (md.hgg_tipo !== "cuotas") {
    await handleMensualDeEnlace(stripe, inv, subId);
    return;
  }

  const total = Number(md.cuotas) || 1;
  const pagadas = await stripe.invoices.list({ subscription: subId, status: "paid", limit: 30 });
  // deno-lint-ignore no-explicit-any
  const numero = pagadas.data.filter((i: any) => i.amount_paid > 0).length;

  // Correo y nombre: los dio en la ventana de pago (quedan en la tarjeta).
  // Se copian al cliente de Stripe para que las próximas facturas lo tengan.
  // deno-lint-ignore no-explicit-any
  const pm = sub.default_payment_method as any;
  const email: string | undefined = inv.customer_email || pm?.billing_details?.email || undefined;
  const nombre: string | undefined = inv.customer_name || pm?.billing_details?.name || undefined;
  const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer?.id;
  if (customerId && email && !inv.customer_email) {
    try { await stripe.customers.update(customerId, { email, ...(nombre ? { name: nombre } : {}) }); }
    catch (err) { console.warn("[stripe-webhook] cliente sin correo:", err); }
  }

  const cur = String(inv.currency || "usd").toUpperCase();
  const cobrado = inv.amount_paid / 100;
  const plan = (md.productTitle || md.productId || "Plan en cuotas").replace(/\s+—\s+1 de \d+ pagos$/, "");
  const concepto = `${plan} — pago ${numero} de ${total}`;
  const base = Number(md.amountUsd) || cobrado;

  const sb = getSupabaseAdmin();
  const id = `stripe_${inv.id}`;
  const row = {
    id,
    date: localDate(new Date((inv.status_transitions?.paid_at ?? inv.created) * 1000).toISOString()),
    service_id: md.productId || "cuotas",
    service_title: concepto,
    client_name: nombre || "Cliente Stripe",
    client_email: email || "—",
    client_phone: null,
    origin: "Stripe",
    notes: `Cuota automática ${numero}/${total} · Factura ${inv.id} · Suscripción ${subId}${md.reference ? ` · Ref ${md.reference}` : ""} · Cobrado ${cobrado} ${cur}`,
    amount: base,
    status: "Aprobado",
  };
  const { refCode, referrerId } = await quienLoTrajo(sb, md.ref, email);
  const nueva = await guardarVenta(sb, row, refCode, referrerId);

  if (referrerId) {
    const { error: comErr } = await sb.rpc("hgg_award_commission", {
      p_referrer: referrerId,
      p_source: "producto",
      p_source_id: id,
      p_buyer_id: md.buyerId || null,
      p_buyer_email: email || null,
      p_buyer_name: nombre || null,
      p_concept: concepto,
      p_base: base,
      p_pct: 10.0,
    });
    if (comErr) {
      console.error("[stripe-webhook] comision cuota:", comErr.message);
      await avisar("⚠️ Una comisión no se guardó", `<p>La cuota ${esc(id)} quedó registrada, pero su comisión no. Revísala en Torre, ECOS, Comisiones.</p>`);
    }
  }

  // Última cuota: que no cobre ninguna más.
  if (numero >= total && !sub.cancel_at_period_end) {
    // Si no se cierra, Stripe cobraría una cuota de más: se lanza y se reintenta.
    await stripe.subscriptions.update(subId, { cancel_at_period_end: true });
  }

  if (!nueva) return;

  // Al cliente: la confirmación completa solo con la primera cuota.
  if (numero === 1 && email) {
    const e = await enviarCorreo(email, `Tu compra está confirmada: ${plan}`, correoCliente({
      nombre, producto: `${plan} (pago 1 de ${total})`, productId: md.productId || "", reference: md.reference,
      monto: `${cobrado.toLocaleString("en-US", { maximumFractionDigits: 2 })} ${cur}`,
    }));
    if (e) console.error("[stripe-webhook] correo cliente:", e);
  }
  const aviso = (Deno.env.get("HGG_AVISO_VENTAS") ?? "equipo@holmanglobalgroup.com").trim();
  if (aviso && aviso !== "no") {
    const e = await enviarCorreo(aviso, `💰 Cuota ${numero} de ${total}: ${plan} · ${cobrado} ${cur}`,
      `<p><strong>${esc(concepto)}</strong> — ${cobrado} ${cur}</p>
<p>Cliente: ${esc(nombre || "sin nombre")} · ${esc(email || "sin correo")}</p>
<p>Referencia: ${esc(md.reference || "—")}${refCode ? ` · Llegó con el código ${esc(refCode)}` : ""}</p>
${numero >= total ? "<p>Era la última cuota: el plan quedó pagado completo.</p>" : `<p>Stripe cobra la siguiente en un mes.</p>`}`);
    if (e) console.error("[stripe-webhook] aviso de cuota:", e);
  }

  await logAudit({
    action: "stripe.cuota", resource: "sale", resource_id: id, user_email: email,
    metadata: { numero, total, charged: cobrado, currency: cur, productId: md.productId, subId, invoiceId: inv.id },
    status: "success",
  });
}

/** Una cuota que no se pudo cobrar: aviso a Holman para escribirle al cliente. */
// deno-lint-ignore no-explicit-any
async function avisarCuotaFallida(stripe: Stripe, obj: any) {
  // deno-lint-ignore no-explicit-any
  const inv: any = obj?.customer !== undefined ? obj : await stripe.invoices.retrieve(obj?.id ?? obj);
  const subId = subIdDe(inv);
  if (!subId) return;
  const sub = await stripe.subscriptions.retrieve(subId);
  const md = (sub.metadata ?? {}) as Record<string, string>;
  if (md.hgg_tipo !== "cuotas") {
    await avisarMensualFallido(stripe, inv, subId);
    return;
  }
  const plan = (md.productTitle || md.productId || "Plan en cuotas").replace(/\s+—\s+1 de \d+ pagos$/, "");
  const aviso = (Deno.env.get("HGG_AVISO_VENTAS") ?? "equipo@holmanglobalgroup.com").trim();
  if (aviso && aviso !== "no") {
    const e = await enviarCorreo(aviso, `⚠️ No se pudo cobrar una cuota: ${plan}`,
      `<p>Stripe no pudo cobrar una cuota de <strong>${esc(plan)}</strong> (${(inv.amount_due ?? 0) / 100} ${String(inv.currency || "usd").toUpperCase()}).</p>
<p>Cliente: ${esc(inv.customer_name || "sin nombre")} · ${esc(inv.customer_email || "sin correo")}</p>
<p>Stripe lo reintenta solo. Escríbele hoy para que revise su tarjeta.</p>`);
    if (e) console.error("[stripe-webhook] aviso cuota fallida:", e);
  }
  await logAudit({
    action: "stripe.cuota_fallida", resource: "stripe_invoice", resource_id: inv.id,
    metadata: { productId: md.productId, subId }, status: "failure",
  });
}

/**
 * La sesión de checkout de un enlace de pago que creó esta suscripción, o
 * nada si la suscripción no salió de un enlace (ECOS, cuotas, etc.).
 */
async function sesionDeEnlace(stripe: Stripe, subId: string): Promise<Stripe.Checkout.Session | null> {
  try {
    const lista = await stripe.checkout.sessions.list({
      subscription: subId,
      limit: 1,
      expand: ["data.line_items"],
    });
    const sesion = lista.data[0];
    return sesion?.payment_link ? sesion : null;
  } catch (err) {
    throw new Error(`mensual: no se pudo leer la sesión: ${err}`);
  }
}

/**
 * Un cobro mensual de un plan vendido por enlace de pago (dic 2026: DelegaWork
 * Básico). Se registra por la factura de la suscripción, nunca por el pago
 * suelto (handleEnlaceDePago lo salta). Cada mes pagado queda como
 * venta en manual_sales, con el mismo service_id del enlace.
 */
// deno-lint-ignore no-explicit-any
async function handleMensualDeEnlace(stripe: Stripe, inv: any, subId: string) {
  const sesion = await sesionDeEnlace(stripe, subId);
  if (!sesion) return;

  const linkId = typeof sesion.payment_link === "string" ? sesion.payment_link : sesion.payment_link!.id;
  const plan = sesion.line_items?.data?.[0]?.description || "Plan mensual por enlace de Stripe";
  const pagadas = await stripe.invoices.list({ subscription: subId, status: "paid", limit: 100 });
  // deno-lint-ignore no-explicit-any
  const mes = pagadas.data.filter((i: any) => i.amount_paid > 0).length || 1;
  const concepto = `${plan} — mes ${mes}`;

  const cur = String(inv.currency || "usd").toUpperCase();
  const cobrado = inv.amount_paid / 100;
  const email: string | undefined =
    (inv.customer_email || sesion.customer_details?.email || "").trim().toLowerCase() || undefined;
  const nombre: string | undefined = inv.customer_name || sesion.customer_details?.name || undefined;
  const telefono = sesion.customer_details?.phone || null;

  const sb = getSupabaseAdmin();
  const id = `stripe_${inv.id}`;
  const row = {
    id,
    date: localDate(new Date((inv.status_transitions?.paid_at ?? inv.created) * 1000).toISOString()),
    service_id: `enlace-${linkId}`,
    service_title: concepto,
    client_name: nombre || "Cliente Stripe",
    client_email: email || "—",
    client_phone: telefono,
    origin: "Stripe (enlace de pago)",
    notes: `Cobro mensual ${mes} · Enlace de pago ${linkId} · Factura ${inv.id} · Suscripción ${subId} · Cobrado ${cobrado} ${cur}`,
    amount: cobrado,
    status: "Aprobado",
  };

  const { refCode, referrerId } = await quienLoTrajo(sb, undefined, email);
  const nueva = await guardarVenta(sb, row, refCode, referrerId);
  if (!nueva) return;

  const aviso = (Deno.env.get("HGG_AVISO_VENTAS") ?? "equipo@holmanglobalgroup.com").trim();
  if (aviso && aviso !== "no") {
    const e = await enviarCorreo(
      aviso,
      `💰 Cobro mensual: ${concepto} · ${cobrado} ${cur}`,
      `<p><strong>${esc(concepto)}</strong> — ${cobrado} ${cur}</p>
<p>Cliente: ${esc(nombre || "sin nombre")} · ${esc(email || "sin correo")}${telefono ? ` · ${esc(telefono)}` : ""}</p>
<p>Ya quedó en Ventas de la tienda y en el Tablero. No lo anotes otra vez en Finanzas. Stripe cobra el siguiente en un mes.</p>`,
    );
    if (e) console.error("[stripe-webhook] aviso mensual:", e);
  }

  await logAudit({
    action: "stripe.mensual", resource: "sale", resource_id: id, user_email: email,
    metadata: { mes, charged: cobrado, currency: cur, paymentLink: linkId, subId, invoiceId: inv.id },
    status: "success",
  });
}

/** Un cobro mensual de enlace que no pasó: aviso a Holman para escribirle al cliente. */
// deno-lint-ignore no-explicit-any
async function avisarMensualFallido(stripe: Stripe, inv: any, subId: string) {
  const sesion = await sesionDeEnlace(stripe, subId);
  if (!sesion) return;
  const plan = sesion.line_items?.data?.[0]?.description || "Plan mensual por enlace de Stripe";
  const aviso = (Deno.env.get("HGG_AVISO_VENTAS") ?? "equipo@holmanglobalgroup.com").trim();
  if (aviso && aviso !== "no") {
    const e = await enviarCorreo(aviso, `⚠️ No se pudo cobrar el mes: ${plan}`,
      `<p>Stripe no pudo cobrar el mes de <strong>${esc(plan)}</strong> (${(inv.amount_due ?? 0) / 100} ${String(inv.currency || "usd").toUpperCase()}).</p>
<p>Cliente: ${esc(inv.customer_name || sesion.customer_details?.name || "sin nombre")} · ${esc(inv.customer_email || sesion.customer_details?.email || "sin correo")}${sesion.customer_details?.phone ? ` · ${esc(sesion.customer_details.phone)}` : ""}</p>
<p>Stripe lo reintenta solo. Escríbele hoy para que revise su tarjeta.</p>`);
    if (e) console.error("[stripe-webhook] aviso mensual fallido:", e);
  }
  await logAudit({
    action: "stripe.mensual_fallido", resource: "stripe_invoice", resource_id: inv.id,
    metadata: { subId }, status: "failure",
  });
}

async function logAudit(entry: {
  action: string;
  resource: string;
  resource_id: string;
  user_email?: string;
  metadata?: Record<string, unknown>;
  status: "success" | "failure";
}) {
  try {
    const sb = getSupabaseAdmin();
    await sb.from("audit_log").insert({
      ...entry,
      user_email: entry.user_email || null,
      metadata: entry.metadata || null,
    });
  } catch (err) {
    console.warn("[audit] failed", err);
  }
}

// ---------- Correos ----------

function esc(t: string): string {
  return t.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}

async function enviarCorreo(to: string, subject: string, html: string): Promise<string | null> {
  const clave = Deno.env.get("RESEND_API_KEY");
  if (!clave) return "Falta RESEND_API_KEY";
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${clave}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: Deno.env.get("HGG_REMITENTE") || "Holman Global Group <equipo@mkt.holmanglobalgroup.com>",
        reply_to: "equipo@holmanglobalgroup.com",
        to: [to],
        subject,
        html,
      }),
    });
    if (res.ok) return null;
    return `Resend ${res.status}: ${(await res.text()).slice(0, 300)}`;
  } catch (err) {
    return String(err);
  }
}

/**
 * Siguiente paso tras la compra. Misma regla que siguientePaso() en
 * src/lib/payments.ts: Sentido y Marca empiezan agendando la primera sesión;
 * lo demás, con una conversación por WhatsApp.
 */
function correoCliente(d: { nombre?: string; producto: string; productId: string; monto: string; reference?: string }): string {
  const site = (Deno.env.get("SITE_URL") || "https://holmanglobalgroup.com").replace(/\/$/, "");
  const agenda = d.productId.startsWith("sentido-") || d.productId.startsWith("marca-");
  const wa = `https://wa.me/573239103261?text=${encodeURIComponent(`Hola Holman, acabo de comprar ${d.producto}${d.reference ? ` (ref. ${d.reference})` : ""}.`)}`;
  const boton = (href: string, texto: string) =>
    `<p style="margin:22px 0;"><a href="${esc(href)}" style="display:inline-block;padding:13px 26px;background:#e8b923;color:#111111;text-decoration:none;border-radius:999px;font-weight:bold;">${esc(texto)}</a></p>`;
  const primer = (d.nombre || "").trim().split(/\s+/)[0];
  return `<div style="margin:0;padding:32px 16px;background:#f4f2ee;font-family:Arial,Helvetica,sans-serif;">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:14px;padding:36px 32px;color:#333333;font-size:15px;line-height:1.7;">
    <p style="margin:0 0 6px;font-size:12px;letter-spacing:3px;color:#b8860b;text-transform:uppercase;">Holman Global Group</p>
    <h1 style="margin:0 0 18px;font-size:22px;color:#111111;">${primer ? `${esc(primer)}, gracias` : "Gracias"} por confiar en nosotros.</h1>
    <p>Tu compra de <strong>${esc(d.producto)}</strong> está confirmada (${esc(d.monto)}).</p>
    ${agenda
      ? `<p>Tu siguiente paso es agendar tu primera sesión con Holman. Elige el día y la hora que te queden mejor:</p>${boton(`${site}/sesion`, "Agendar mi primera sesión")}<p>¿Alguna duda antes? Escríbenos por <a href="${esc(wa)}" style="color:#b8860b;">WhatsApp</a>.</p>`
      : `<p>Te escribimos por WhatsApp en menos de 24 horas para arrancar. Si prefieres adelantarte, escríbenos tú:</p>${boton(wa, "Escribir por WhatsApp")}`}
    ${d.reference ? `<p style="font-size:13px;color:#777777;">Referencia de tu compra: <strong>${esc(d.reference)}</strong></p>` : ""}
    <p>Nos vemos pronto,<br/>Holman</p>
    <p style="margin:28px 0 0;font-size:12px;color:#999999;">Holman Global Group LLC · <a href="${esc(site)}" style="color:#999999;">holmanglobalgroup.com</a><br/>Recibes este correo porque hiciste una compra en nuestro sitio.</p>
  </div>
</div>`;
}
