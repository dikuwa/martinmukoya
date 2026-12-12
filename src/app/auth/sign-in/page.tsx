import { Suspense } from "react";
import { AuthCard } from "@/components/auth/auth-card";
import { noIndexRobots } from "@/lib/seo";
import { isFinanceHostingerStaging } from "@/lib/hostinger-finance-staging";
import type { Metadata } from "next";

export const metadata: Metadata = {
  robots: noIndexRobots,
  // Authentication is noindex on both temporary hosts; it has no marketing
  // canonical, share preview or inherited Martin portfolio metadata in staging.
  ...(isFinanceHostingerStaging()
    ? { title: "Sign in", description: null, alternates: null, openGraph: null, twitter: null }
    : {})
};

export default function SignInPage() {
  return (
    <div className="grid min-h-screen place-items-center px-4 py-12">
      <Suspense>
        <AuthCard mode="sign-in" />
      </Suspense>
    </div>
  );
}
