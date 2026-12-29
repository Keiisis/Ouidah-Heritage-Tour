import type { ComponentProps, ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";

/** Bouton « Pastille double » du site (globals.css, .oht-btn), en vrai <button>, ou en <a> vers une adresse hors des pages. */
export function Bouton({ children, clair = false, className = "", ...reste }: { children: ReactNode; clair?: boolean } & (({ href: string } & ComponentProps<"a">) | ({ href?: undefined } & ComponentProps<"button">))) {
  const classes = `oht-btn ${clair ? "is-clair" : ""} ${className}`;
  const contenu = (
    <>
      <span className="oht-btn-pastille is-gauche" aria-hidden="true">
        <Icon name="arrow-right" />
      </span>
      <span className="oht-btn-pilule">{children}</span>
      <span className="oht-btn-pastille is-droite" aria-hidden="true">
        <Icon name="arrow-right" />
      </span>
    </>
  );
  return reste.href !== undefined ? (
    <a {...reste} className={classes}>
      {contenu}
    </a>
  ) : (
    <button type="button" {...reste} className={classes}>
      {contenu}
    </button>
  );
}
