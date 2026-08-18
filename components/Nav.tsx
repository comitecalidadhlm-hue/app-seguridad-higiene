import Link from "next/link";

export function Nav() {
  return (
    <nav>
      <strong style={{marginRight: 24}}>Seguridad e Higiene</strong>
      <Link href="/dashboard">Inicio</Link>
      <Link href="/clientes">Clientes</Link>
    </nav>
  );
}
