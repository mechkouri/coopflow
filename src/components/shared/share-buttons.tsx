"use client";
import { Copy, MessageCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button, buttonStyles } from "@/components/ui/button";

export function ShareButtons({ url, message }: { url: string; message: string }) {
  const t = useTranslations("share");
  return (
    <>
      <a href={message} target="_blank" rel="noreferrer" className={buttonStyles({ variant: "outline" })}><MessageCircle className="size-4" />{t("whatsapp")}</a>
      <Button variant="outline" onClick={async () => { await navigator.clipboard.writeText(url); toast.success(t("copied")); }}><Copy className="size-4" />{t("copy")}</Button>
    </>
  );
}
