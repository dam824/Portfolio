import { NextResponse } from 'next/server';
import { Resend } from 'resend';

const CONTACT_EMAIL = "contact@damiendagory.fr";
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Instanciation à la demande : la clé n'est lue qu'à l'exécution,
// ce qui permet de builder (ex. image Docker) sans exposer RESEND_API_KEY.
let resend;
const getResend = () => (resend ??= new Resend(process.env.RESEND_API_KEY));

const fail = (status, error) => NextResponse.json({ error }, { status });

export async function POST(req) {
  // Configuration serveur (aucune valeur n'est journalisée)
  const fromEmail = process.env.FROM_EMAIL;
  if (!process.env.RESEND_API_KEY || !fromEmail) {
    console.error("[api/send] Configuration manquante : RESEND_API_KEY et/ou FROM_EMAIL");
    return fail(500, "Le service d'envoi est temporairement indisponible.");
  }

  // Validation de la requête
  let body;
  try {
    body = await req.json();
  } catch {
    return fail(400, "Requête invalide.");
  }
  const email = typeof body?.email === "string" ? body.email.trim() : "";
  const subject = typeof body?.subject === "string" ? body.subject.trim() : "";
  const message = typeof body?.message === "string" ? body.message : "";
  if (!EMAIL_REGEX.test(email) || !subject) {
    return fail(400, "Merci de renseigner un email valide et un sujet.");
  }

  const emailContent = (
    <>
    <h1>{subject}</h1>
    <p>Merci de m&apos;avoir contacter</p>
    <p>Nouveau message envoyé</p>
    <p>{message}</p>
    </>
  );

  try {
    const { data, error } = await getResend().emails.send({
      from: fromEmail,
      to: [CONTACT_EMAIL, email],
      subject: subject,
      react: emailContent,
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
