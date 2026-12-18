import { NextResponse } from 'next/server';
import { Resend } from 'resend';
import { getClientIp } from '@/lib/client-ip';
import { consume } from '@/lib/rate-limit';

const CONTACT_EMAIL = process.env.CONTACT_EMAIL || "contact@damiendagory.fr";

// Anti-abus
const RATE_LIMIT = { limit: 3, windowMs: 15 * 60 * 1000 }; // 3 tentatives / IP / 15 min
const MAX_BODY_BYTES = 16 * 1024;
const LIMITS = { email: 254, subject: 150, message: 5000 };
const HONEYPOT_FIELD = "website";

// RFC 5321 simplifiée : pas d'espace, de chevron ni de caractère de contrôle
const EMAIL_REGEX = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const LINE_BREAKS = /[\r\n\u2028\u2029]+/g;

// Instanciation à la demande : la clé n'est lue qu'à l'exécution,
// ce qui permet de builder (ex. image Docker) sans exposer RESEND_API_KEY.
let resend;
const getResend = () => (resend ??= new Resend(process.env.RESEND_API_KEY));

const fail = (status, error, headers) => NextResponse.json({ error }, { status, headers });

const escapeHtml = (s) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

const asString = (v) => (typeof v === "string" ? v : "");

export async function POST(req) {
  // 1. Limitation de débit (chaque tentative compte, y compris invalide)
  const ip = getClientIp(req);
  const rl = consume(`send:${ip}`, RATE_LIMIT);
  if (!rl.allowed) {
    const minutes = Math.ceil(rl.retryAfter / 60);
    return fail(429, `Trop de tentatives. Merci de réessayer dans ${minutes} minute${minutes > 1 ? "s" : ""}.`, {
      "Retry-After": String(rl.retryAfter),
    });
  }

  // 2. Configuration serveur (aucune valeur n'est journalisée)
  const fromEmail = process.env.FROM_EMAIL;
  if (!process.env.RESEND_API_KEY || !fromEmail) {
    console.error("[api/send] Configuration manquante : RESEND_API_KEY et/ou FROM_EMAIL");
    return fail(500, "Le service d'envoi est temporairement indisponible.");
  }

  // 3. Taille et format de la requête
  const declared = Number(req.headers.get("content-length") || 0);
  if (declared > MAX_BODY_BYTES) return fail(413, "Message trop volumineux.");
  let body;
  try {
    const raw = await req.text();
    if (Buffer.byteLength(raw, "utf8") > MAX_BODY_BYTES) return fail(413, "Message trop volumineux.");
    body = JSON.parse(raw);
  } catch {
    return fail(400, "Requête invalide.");
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) return fail(400, "Requête invalide.");

  // 4. Honeypot : un robot a rempli le champ invisible → faux succès, rien n'est envoyé
  if (asString(body[HONEYPOT_FIELD]).trim() !== "") {
    return NextResponse.json({ id: "ok" }, { status: 200 });
  }

  // 5. Validation et normalisation
  const rawEmail = asString(body.email).trim();
  const rawSubject = asString(body.subject);
  const rawMessage = asString(body.message);
  if (rawEmail.length > LIMITS.email || rawSubject.length > LIMITS.subject || rawMessage.length > LIMITS.message) {
    return fail(400, `Champs trop longs (email ${LIMITS.email}, sujet ${LIMITS.subject}, message ${LIMITS.message} caractères maximum).`);
  }
  const email = rawEmail;
  // Sujet sur une seule ligne (pas d'injection d'en-tête), sans caractère de contrôle
  const subject = rawSubject.replace(LINE_BREAKS, " ").replace(CONTROL_CHARS, "").trim();
  const message = rawMessage.replace(/\r\n?/g, "\n").replace(CONTROL_CHARS, "").trim();
  if (!EMAIL_REGEX.test(email) || !subject) {
    return fail(400, "Merci de renseigner un email valide et un sujet.");
  }

  // 6. Contenu échappé (HTML) + version texte
  const html = [
    `<h1>${escapeHtml(subject)}</h1>`,
    `<p>Nouveau message envoyé depuis le formulaire du portfolio.</p>`,
    `<p><strong>De :</strong> ${escapeHtml(email)}</p>`,
    `<p>${message ? escapeHtml(message).replace(/\n/g, "<br>") : "<em>(message vide)</em>"}</p>`,
  ].join("\n");
  const text = `${subject}\n\nNouveau message envoyé depuis le formulaire du portfolio.\nDe : ${email}\n\n${message || "(message vide)"}`;

  try {
    const { data, error } = await getResend().emails.send({
      from: fromEmail,
      to: [CONTACT_EMAIL],
      replyTo: email,
      subject: `[Portfolio] ${subject}`,
      html,
      text,
    });

    if (error || !data?.id) {
      // Log technique uniquement : pas d'adresse, de sujet ni de contenu
      console.error(`[api/send] Échec Resend : ${error?.name ?? "unknown_error"} (HTTP ${error?.statusCode ?? "?"})`);
      return fail(502, "L'envoi du message a échoué. Merci de réessayer plus tard.");
    }

    return NextResponse.json({ id: data.id }, { status: 200 });
  } catch (err) {
    console.error(`[api/send] Exception lors de l'envoi : ${err?.name ?? "Error"}`);
    return fail(500, "L'envoi du message a échoué. Merci de réessayer plus tard.");
  }
}
