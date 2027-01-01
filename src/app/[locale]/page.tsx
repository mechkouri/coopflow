import { getLocale } from "next-intl/server";
import { getUser } from "@/lib/auth/context";
import { redirect } from "@/lib/i18n/routing";

export default async function Home() {
  redirect({ href: (await getUser()) ? "/dashboard" : "/login", locale: await getLocale() });
}
