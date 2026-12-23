// Sends email through Resend. alert-notifier and garden-expeditions use it, both with the
// RESEND_API_KEY and RESEND_FROM secrets.

/** Holds one email to send: the sender, one recipient, and the HTML and plain-text bodies. */
export interface ResendEmail {
  from: string;
  to: string;
  subject: string;
  html: string;
  text: string;
}

/** Sends one email through Resend, and throws with Resend's answer when it refuses. */
export async function sendResendEmail(apiKey: string, email: ResendEmail): Promise<void> {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: email.from,
      to: [email.to],
      subject: email.subject,
      html: email.html,
      text: email.text,
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Resend ${res.status}: ${body}`);
  }
}
