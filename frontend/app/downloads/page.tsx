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
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader />

      <main className="mx-auto w-full max-w-5xl flex-1 space-y-10 px-4 py-12 sm:px-6">
        <div className="space-y-3 text-center">
          <Badge variant="default">v0.1.0 · Web, Windows &amp; Android</Badge>
          <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Download BizMate AI Apps
          </h1>
          <p className="mx-auto max-w-2xl text-sm text-muted-foreground sm:text-base">
            Install BizMate AI on your shop computer or Android phone. Every app stays synced
            with the same business ledger, receipts, and AI assistant.
          </p>
        </div>

        <div className="mx-auto grid max-w-4xl gap-6 md:grid-cols-2">
          {INSTALLERS.map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.id} className="flex flex-col justify-between">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-brand">
                      <Icon className="h-5 w-5" />
                    </div>
                    <Badge variant="neutral">{item.badge}</Badge>
                  </div>
                  <CardTitle className="pt-3">{item.platform}</CardTitle>
                  <CardDescription>{item.subtitle}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-sm text-muted-foreground">{item.notes}</p>
                  <div className="space-y-2">
                    <a href={item.primaryHref} download className="block">
                      <Button className="w-full">
                        <Download className="h-4 w-4" />
                        {item.primaryLabel}
                      </Button>
                    </a>
                    {item.secondaryLabel && item.secondaryHref ? (
                      <a href={item.secondaryHref} download className="block">
                        <Button variant="outline" className="w-full">
                          <Download className="h-4 w-4" />
                          {item.secondaryLabel}
                        </Button>
                      </a>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

      </main>

      <SiteFooter />
    </div>
  );
}
