"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import { createClient } from "@/lib/supabase";

type Identidad = {
  nombre_comercial: string;
  logo_url: string | null;
  color_principal: string;
  color_secundario: string;
};

const identidadInicial: Identidad = {
  nombre_comercial: "Seguridad e Higiene",
  logo_url: null,
  color_principal: "#2563EB",
  color_secundario: "#122340",
};

const IdentidadContext =
  createContext<Identidad>(identidadInicial);

function colorValido(color: unknown): color is string {
  return (
    typeof color === "string" &&
    /^#[0-9a-fA-F]{6}$/.test(color)
  );
}

function contraste(hex: string) {
  const rgb = [1, 3, 5].map((i) => {
    const c =
      parseInt(hex.slice(i, i + 2), 16) / 255;

    return c <= 0.04045
      ? c / 12.92
      : Math.pow((c + 0.055) / 1.055, 2.4);
  });

  const luminosidad =
    rgb[0] * 0.2126 +
    rgb[1] * 0.7152 +
    rgb[2] * 0.0722;

  return luminosidad > 0.179
    ? "#000000"
    : "#FFFFFF";
}

export function IdentidadProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [identidad, setIdentidad] =
    useState<Identidad>(identidadInicial);

  useEffect(() => {
    const supabase = createClient();

    let activo = true;
    let solicitud = 0;

    async function cargarIdentidad() {
      const actual = ++solicitud;

      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!activo || actual !== solicitud) return;

        if (!user) {
          setIdentidad(identidadInicial);
          return;
        }

        const { data, error } = await supabase
          .from("configuracion_identidad")
          .select(`
            nombre_comercial,
            logo_url,
            color_principal,
            color_secundario
          `)
          .eq("id", 1)
          .single();

        if (!activo || actual !== solicitud) return;

        if (error || !data) {
          console.error(
            "Error al cargar identidad:",
            error
          );
          return;
        }

        setIdentidad({
          nombre_comercial:
            data.nombre_comercial?.trim() ||
            identidadInicial.nombre_comercial,

          logo_url:
            data.logo_url || null,

          color_principal:
            colorValido(data.color_principal)
              ? data.color_principal
              : identidadInicial.color_principal,

          color_secundario:
            colorValido(data.color_secundario)
              ? data.color_secundario
              : identidadInicial.color_secundario,
        });
      } catch (error) {
        console.error(
          "Error de identidad visual:",
          error
        );
      }
    }

    function actualizarIdentidad() {
      void cargarIdentidad();
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(
      (evento) => {
        if (evento === "SIGNED_OUT") {
          solicitud++;
          setIdentidad(identidadInicial);
        } else if (
          evento === "SIGNED_IN" ||
          evento === "INITIAL_SESSION"
        ) {
          setTimeout(() => {
            if (activo) {
              void cargarIdentidad();
            }
          }, 0);
        }
      }
    );

    void cargarIdentidad();

    window.addEventListener(
      "identidad-actualizada",
      actualizarIdentidad
    );

    window.addEventListener(
      "focus",
      actualizarIdentidad
    );

    return () => {
      activo = false;
      solicitud++;

      subscription.unsubscribe();

      window.removeEventListener(
        "identidad-actualizada",
        actualizarIdentidad
      );

      window.removeEventListener(
        "focus",
        actualizarIdentidad
      );
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;

    const principal =
      identidad.color_principal;

    const secundario =
      identidad.color_secundario;

    root.style.setProperty(
      "--primary",
      principal
    );

    root.style.setProperty(
      "--primary-dark",
      `color-mix(in srgb, ${principal} 85%, black)`
    );

    root.style.setProperty(
      "--primary-soft",
      `color-mix(in srgb, ${principal} 10%, white)`
    );

    root.style.setProperty(
      "--primary-text",
      contraste(principal)
    );

    root.style.setProperty(
      "--sidebar-bg",
      secundario
    );

    root.style.setProperty(
      "--sidebar-text",
      contraste(secundario)
    );

    root.style.setProperty(
      "--sidebar-muted",
      `color-mix(in srgb, ${contraste(secundario)} 78%, ${secundario})`
    );

    document.title =
      identidad.nombre_comercial;

  }, [identidad]);

  return (
    <IdentidadContext.Provider value={identidad}>
      {children}
    </IdentidadContext.Provider>
  );
}

export function useIdentidad() {
  return useContext(IdentidadContext);
}
