import { Nav } from "@/components/Nav";

const cards = [
  ["Visitas próximas", "0"],
  ["Actividades pendientes", "0"],
  ["Actividades vencidas", "0"],
  ["Cobros pendientes", "$ 0"],
];

export default function DashboardPage() {
  return <>
    <Nav />
    <main className="container">
      <h1>Panel de control</h1>
      <div className="grid">
        {cards.map(([title,value]) => (
          <div className="card" key={title}>
            <small>{title}</small>
            <h2>{value}</h2>
          </div>
        ))}
      </div>
    </main>
  </>;
}
