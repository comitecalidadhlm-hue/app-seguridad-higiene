import type { ReactNode } from "react";

import "./globals.css";

import {
  IdentidadProvider,
} from "@/components/IdentidadProvider";

export const metadata = {
  title: "Seguridad e Higiene",

  description:
    "Gestión integral para consultoras de Seguridad e Higiene",
};

export default function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <html lang="es">
      <body>
        <IdentidadProvider>
          {children}
        </IdentidadProvider>
      </body>
    </html>
  );
}
