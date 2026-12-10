"use client";

import { Download, Monitor, Smartphone } from "lucide-react";
import { SiteFooter } from "@/components/shared/site-footer";
import { SiteHeader } from "@/components/shared/site-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useT } from "@/lib/i18n";
import { UI_MOTION } from "@bizmate/shared";
import { motion } from "motion/react";

const INSTALLERS = [
  {
    id: "windows",
    platform: "Windows Desktop",
    subtitle: "Windows 10 / 11 (64-bit)",
    badge: "Desktop",
    icon: Monitor,
    primaryLabel: "Download .exe Installer",
    primaryHref:
      process.env.NEXT_PUBLIC_DESKTOP_WINDOWS_EXE_URL?.trim() ||
      "/downloads/bizmate-ai-setup.exe",
    secondaryLabel: "Download .msi Package",
    secondaryHref:
      process.env.NEXT_PUBLIC_DESKTOP_WINDOWS_MSI_URL?.trim() ||
      "/downloads/bizmate-ai.msi",
    notes:
      "Standalone native window with system tray shortcuts and drag-and-drop receipt capture.",
  },
  {
    id: "android",
    platform: "Android Mobile",
    subtitle: "Android 8.0+ (.apk)",
    badge: "Mobile",
    icon: Smartphone,
    primaryLabel: "Download Android .apk",
    primaryHref:
      process.env.NEXT_PUBLIC_MOBILE_ANDROID_APK_URL?.trim() ||
      "/downloads/bizmate-ai.apk",
    secondaryLabel: null,
    secondaryHref: null,
    notes:
      "Capture receipts straight from your phone camera and review proposals on the go.",
  },
] as const;

export default function DownloadsPage() {
  const { t } = useT();

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader />

      <main className="mx-auto w-full max-w-5xl flex-1 space-y-10 px-4 py-12 sm:px-6">
        <motion.div
          initial={{ opacity: 0, y: UI_MOTION.entranceOffsetPx }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: UI_MOTION.entranceDurationMs / 1000, ease: "easeOut" }}
          className="space-y-3 text-center"
        >
          <Badge variant="default">{t("v0.1.0 · Web, Windows & Android")}</Badge>
          <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            {t("Download BizMate AI Apps")}
          </h1>
          <p className="mx-auto max-w-2xl text-sm text-muted-foreground sm:text-base">
            {t(
              "Install BizMate AI on your shop computer or Android phone. Every app stays synced with the same business ledger, receipts, and AI assistant."
            )}
          </p>
        </motion.div>

        <motion.div
          initial="hidden"
          animate="visible"
          variants={{ visible: { transition: { staggerChildren: 0.08 } } }}
          className="mx-auto grid max-w-4xl gap-6 md:grid-cols-2"
        >
          {INSTALLERS.map((item) => {
            const Icon = item.icon;
            return (
              <motion.div
                key={item.id}
                variants={{ hidden: { opacity: 0, y: 14 }, visible: { opacity: 1, y: 0 } }}
                transition={{ duration: 0.35, ease: "easeOut" }}
                whileHover={{ y: -4 }}
                whileTap={{ scale: 0.99 }}
              >
              <Card className="flex h-full flex-col justify-between">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-brand">
                      <Icon className="h-5 w-5" />
                    </div>
                    <Badge variant="neutral">{t(item.badge)}</Badge>
                  </div>
                  <CardTitle className="pt-3">{t(item.platform)}</CardTitle>
                  <CardDescription>{t(item.subtitle)}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-sm text-muted-foreground">{t(item.notes)}</p>
                  <div className="space-y-2">
                    <a href={item.primaryHref} download className="block">
                      <Button className="w-full">
                        <Download className="h-4 w-4" />
                        {t(item.primaryLabel)}
                      </Button>
                    </a>
                    {item.secondaryLabel && item.secondaryHref ? (
                      <a href={item.secondaryHref} download className="block">
                        <Button variant="outline" className="w-full">
                          <Download className="h-4 w-4" />
                          {t(item.secondaryLabel)}
                        </Button>
                      </a>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
              </motion.div>
            );
          })}
        </motion.div>

      </main>

      <SiteFooter />
    </div>
  );
}
