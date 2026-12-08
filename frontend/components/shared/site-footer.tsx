import Link from "next/link";
import { BizMateLogo } from "@/components/shared/bizmate-logo";

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-border/80 bg-card/40">
      <div className="mx-auto max-w-6xl px-4 py-9 sm:px-6 sm:py-10">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-3 sm:col-span-2 lg:col-span-1">
            <Link href="/" aria-label="BizMate AI Home">
              <BizMateLogo size="sm" />
            </Link>
            <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">
              AI-assisted financial record-keeping and daily insights built for Sri Lankan small
              businesses.
            </p>
          </div>

          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-foreground">Product</p>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li>
                <Link href="/downloads" className="transition-colors hover:text-brand">
                  Download Desktop &amp; Mobile
                </Link>
              </li>
              <li>
                <Link href="/register" className="transition-colors hover:text-brand">
                  Create account
                </Link>
              </li>
              <li>
                <Link href="/login" className="transition-colors hover:text-brand">
                  Sign in
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-foreground">Legal</p>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li>
                <Link href="/terms" className="transition-colors hover:text-brand">
                  Terms of Service
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="transition-colors hover:text-brand">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/cookies" className="transition-colors hover:text-brand">
                  Cookie Policy
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-foreground">Support</p>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Need help setting up your business or installers? Reach out via your workspace
              settings or{" "}
              <a
                href="https://github.com/Bocchi-Rock/biz-mate/issues"
                className="text-brand underline decoration-brand/40 underline-offset-4 hover:decoration-brand"
              >
                project repository.
              </a>
            </p>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-5 text-xs text-muted-foreground">
          <p>&copy; {new Date().getFullYear()} BizMate AI. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/terms" className="transition-colors hover:text-foreground">
              Terms
            </Link>
            <Link href="/privacy" className="transition-colors hover:text-foreground">
              Privacy
            </Link>
            <Link href="/cookies" className="transition-colors hover:text-foreground">
              Cookies
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
