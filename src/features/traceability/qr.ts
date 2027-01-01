import "server-only";
import QRCode from "qrcode";
import { appUrl } from "@/lib/supabase/env";

export const traceUrl = (token: string) => `${appUrl}/t/${token}`;

export async function traceQr(token: string) {
  return `data:image/svg+xml;base64,${Buffer.from(await QRCode.toString(traceUrl(token), { type: "svg", margin: 1, errorCorrectionLevel: "M" })).toString("base64")}`;
}
