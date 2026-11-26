export const contactRecipient = 'vignesh.teach01@gmail.com';

/** A mail-client handoff keeps enquiries local until the visitor sends them. */
export function contactMailto({name, email, subject, message}) {
  const body = `${message.trim()}\n\nName: ${name.trim()}\nEmail: ${email.trim()}`;
  return `mailto:${contactRecipient}?subject=${encodeURIComponent(subject.trim())}&body=${encodeURIComponent(body)}`;
}
