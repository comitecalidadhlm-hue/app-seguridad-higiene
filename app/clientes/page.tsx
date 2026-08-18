import { Nav } from "@/components/Nav";

export default function ClientesPage() {
  return <>
    <Nav />
    <main className="container">
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
        <h1>Clientes</h1>
        <button className="btn">Nuevo cliente</button>
      </div>
      <div className="card">
        <p>Todavía no hay clientes cargados.</p>
      </div>
    </main>
  </>;
}
