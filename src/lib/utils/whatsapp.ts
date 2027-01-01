/**
 * Builds a wa.me link. Nothing is sent by the app: WhatsApp opens with the text filled in and the user presses send.
 * A number is only used when its country code is certain; otherwise WhatsApp asks the user to pick the contact.
 */
export function whatsappLink(text: string, phone?: string | null, country?: string | null) {
  const raw = (phone ?? "").trim();
  let digits = raw.replace(/\D/g, "");
  if (raw.startsWith("+")) digits = digits.replace(/^(\d{1,3})0(?=\d{9}$)/, "$1");
  else if (digits.startsWith("00")) digits = digits.slice(2);
  else if (country === "MA" && /^0[5-7]\d{8}$/.test(digits)) digits = `212${digits.slice(1)}`;
  else digits = "";
  if (digits.length < 8 || digits.length > 15) digits = "";
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
