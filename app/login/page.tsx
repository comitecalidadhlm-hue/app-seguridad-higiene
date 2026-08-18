"use client";

import { FormEvent, useState } from "react";
import { createClient } from "@/lib/supabase";

export default function LoginPage() {
  const [error, setError] = useState("");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email"));
    const password = String(form.get("password"));
    const supabase = createClient();

    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return setError(error.message);
    window.location.href = "/dashboard";
  }

  return (
    <main className="container" style={{maxWidth: 440}}>
      <div className="card">
        <h1>Ingresar</h1>
        <form onSubmit={onSubmit}>
          <label>Correo</label>
          <input className="input" name="email" type="email" required />
          <label>Contraseña</label>
          <input className="input" name="password" type="password" required />
          {error && <p>{error}</p>}
          <button className="btn" type="submit">Entrar</button>
        </form>
      </div>
    </main>
  );
}
