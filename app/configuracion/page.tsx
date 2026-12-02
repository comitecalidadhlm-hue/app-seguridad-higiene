                        </div>
                      </form>
                    )}
                  </>
                )}
              </section>
            ) : seccionActiva === "identidad" ? (
              <IdentidadVisual />
            ) : (
              <section className="card">
                <div
                  style={{
                    color: "#2563eb",
                    marginBottom: 14,
                  }}
                >
                  <Icono
                    nombre={seccion?.icono || "settings"}
                  />
                </div>

                <h2>{seccion?.titulo}</h2>

                <p
                  style={{
                    color: "#64748b",
                    lineHeight: 1.6,
                  }}
                >
                  {seccion?.detalle}
                </p>

                <div
                  style={{
                    background: "#eff6ff",
                    border: "1px solid #bfdbfe",
                    borderRadius: 10,
                    padding: 14,
                    color: "#1d4ed8",
                  }}
                >
                  Próxima implementación
                </div>
              </section>
            )}
          </>
        )}

        <footer
          style={{
            marginTop: 32,
            paddingTop: 16,
            borderTop: "1px solid #e2e8f0",
            color: "#64748b",
            fontSize: 13,
          }}
        >
          Seguridad e Higiene · Configuración V1.2
        </footer>
      </main>
    </>
  );
}

function Icono({ nombre }: { nombre: string }) {
  const trazos: Record<string, ReactNode> = {
    "building-2": (
      <>
        <rect
          x="4"
          y="3"
          width="16"
          height="18"
          rx="2"
        />
        <path d="M9 21v-5h6v5M9 7h.01M15 7h.01M9 11h.01M15 11h.01" />
      </>
    ),
    palette: (
      <>
        <path d="M12 3a9 9 0 1 0 0 18h1.5a2 2 0 0 0 1.4-3.4 1.5 1.5 0 0 1 1.1-2.6H18a3 3 0 0 0 3-3c0-5-4-9-9-9Z" />
        <path d="M7.5 11h.01M10 7h.01M15 7h.01M18 11h.01" />
      </>
    ),
    settings: (
      <>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3" />
      </>
    ),
    bell: (
      <>
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
      </>
    ),
    database: (
      <>
        <ellipse
          cx="12"
          cy="5"
          rx="8"
          ry="3"
        />
        <path d="M4 5v14c0 4 16 4 16 0V5M4 12c0 4 16 4 16 0" />
      </>
    ),
    "file-text": (
      <>
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
        <path d="M14 2v6h6M8 13h8M8 17h8" />
      </>
    ),
  };

  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {trazos[nombre]}
    </svg>
