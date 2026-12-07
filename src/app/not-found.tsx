import { Compass } from "lucide-react";
import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-soft text-primary">
        <Compass className="h-5 w-5" />
      </div>
      <h1 className="text-xl font-semibold text-fg">Page not found</h1>
      <p className="mt-1 text-sm text-muted">The page or record you&apos;re looking for doesn&apos;t exist.</p>
      <Link href="/dashboard" className="mt-5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-fg hover:bg-primary-hover">
        Back to dashboard
      </Link>
    </div>
  );
}
