import { NextResponse } from 'next/server';
import { Resend } from 'resend';

// Instanciation à la demande : la clé n'est lue qu'à l'exécution,
// ce qui permet de builder (ex. image Docker) sans exposer RESEND_API_KEY.
let resend;
const getResend = () => (resend ??= new Resend(process.env.RESEND_API_KEY));

export async function POST(req, res) {
    const fromEmail = process.env.FROM_EMAIL;
    const { email, subject, message }= await req.json();
    console.log(email,)
    const client = getResend();
  try {
    const data = await client.emails.send({
      from: fromEmail,
      to: ["contact@damiendagory.fr", email],
      subject: subject ,
      react: (
        <>
        <h1>{subject}</h1> 
        <p>Merci de m&apos;avoir contacter</p>
        <p>Nouveau message envoyé</p>
        <p>{message}</p>
        </>
      )
    });

    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json({ error });
  }
}
