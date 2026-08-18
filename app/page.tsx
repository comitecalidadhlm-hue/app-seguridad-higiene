import Link from "next/link";

export default function HomePage() {
  return (
    <main className="container">
      <h1>Seguridad e Higiene</h1>
      <p>Plataforma de gestión de clientes, visitas, actividades y cobranzas.</p>
      <Link className="btn" href="/login">Ingresar</Link>
    </main>
  );
}
