import type { Metadata } from "next";
import { AccountDeletionConfirmation } from "./confirmation";

export const metadata: Metadata = {
  title: "Confirm account deletion",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function AccountDeletionConfirmPage() {
  return <AccountDeletionConfirmation />;
}
