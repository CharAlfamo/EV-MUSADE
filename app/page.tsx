
import Image from "next/image";
import Link from "next/link";

export default function Home() {
  return (
    <main className="min-h-screen bg-white text-[#24396F]">

      {/* Navegación */}
      <header className="flex items-center justify-between px-6 py-4 md:px-16">
        <Image
          src="/musade-logo.jpg"
          alt="Logotipo de MUSADE"
          width={150}
          height={180}
          priority
          className="h-24 w-auto object-contain"
        />

        <Link
          href="/auth"
          className="rounded-lg bg-[#24396F] px-6 py-3
          text-sm font-semibold text-white transition
          hover:bg-[#1b2c57]"
        >
          Iniciar sesión
        </Link>
      </header>

      {/* Sección principal */}
      <section className="flex min-h-[70vh] flex-col
        items-center justify-center px-6 text-center">

        <p className="mb-4 font-semibold uppercase
          tracking-[0.2em] text-[#C8102E]">
          Mujeres Unidas en Salud y Desarrollo
        </p>

        <h1 className="max-w-3xl text-4xl font-bold
          leading-tight md:text-6xl">
          Bienvenidos a EV-MUSADE
        </h1>

        <p className="mt-6 max-w-2xl text-lg
          leading-relaxed text-gray-600">
          Una plataforma para centralizar y facilitar
          la gestión administrativa y el seguimiento
          de los procesos de atención de MUSADE.
        </p>

        <Link
          href="/auth"
          className="mt-8 rounded-lg bg-[#24396F]
          px-8 py-3 font-semibold text-white
          transition hover:bg-[#1b2c57]"
        >
          Acceder al sistema
        </Link>

        <div className="mt-12 h-1 w-24 rounded-full
          bg-[#C8102E]" />
      </section>

      {/* Pie de página */}
      <footer className="border-t border-gray-200
        px-6 py-6 text-center text-sm text-gray-500">
        © 2026 MUSADE. Todos los derechos reservados.
      </footer>

    </main>
  );
}
