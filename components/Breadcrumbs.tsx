"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ROUTE_CRUMBS: Record<string, { label: string; href?: string }[]> = {
  "/alunos/inadimplentes": [
    { label: "Home", href: "/" },
    { label: "Alunos inadimplentes" },
  ],
  "/alunos/a-vencer": [
    { label: "Home", href: "/" },
    { label: "Alunos a vencer" },
  ],
  "/dashboard": [
    { label: "Home", href: "/" },
    { label: "Dashboard" },
  ],
};

const DEFAULT_HOME = [{ label: "Home", href: "/" }];

function buildFallback(pathname: string) {
  if (!pathname || pathname === "/") return DEFAULT_HOME;
  const segments = pathname.split("/").filter(Boolean);
  if (segments.length === 0) return DEFAULT_HOME;
  const crumbs: { label: string; href?: string }[] = [{ label: "Home", href: "/" }];
  let current = "";
  segments.forEach((segment, index) => {
    current += `/${segment}`;
    const label = segment.replace(/[-_]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
    crumbs.push({ label, href: index === segments.length - 1 ? undefined : current });
  });
  return crumbs;
}

export default function Breadcrumbs() {
  const pathname = usePathname();
  const crumbs = ROUTE_CRUMBS[pathname] ?? buildFallback(pathname);
  if (!crumbs || crumbs.length <= 1) return null;

  const lastIndex = crumbs.length - 1;

  return (
    <div className="bg-transparent">
      <nav aria-label="Breadcrumb" className="container mx-auto px-6 pt-6 text-sm text-muted">
        <ol className="flex flex-wrap items-center gap-2 sm:gap-3">
          {crumbs.map((crumb, index) => {
            const isLast = index === lastIndex;
            const content = crumb.href && !isLast ? (
              <Link href={crumb.href} className="hover:text-primary transition-colors">
                {crumb.label}
              </Link>
            ) : (
              <span className={isLast ? "text-primary font-medium" : undefined}>{crumb.label}</span>
            );
            return (
              <li key={`${crumb.label}-${index}`} className="flex items-center gap-2">
                {content}
                {index < lastIndex && <span className="text-muted">&gt;</span>}
              </li>
            );
          })}
        </ol>
      </nav>
    </div>
  );
}
