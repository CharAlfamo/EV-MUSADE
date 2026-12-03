
import Link from "next/link";

export default function LandingHero() {
  return (
    <main className="min-h-screen flex flex-col bg-white text-[#263D78]">

      {/* Encabezado */}
      <header className="w-full px-6 md:px-14 py-5 flex items-center justify-between border-b border-gray-100">
        <div className="flex items-center gap-4">
          <img
            src="/musade-logo.jpg"
            alt="Logo de MUSADE"
            className="h-20 w-20 md:h-24 md:w-24 rounded-2xl object-contain"
          />

          <div>
            <h2 className="text-xl md:text-2xl font-bold tracking-wide">
              MUSADE
            </h2>
            <p className="text-xs md:text-sm text-gray-500">
              Mujeres Unidas en Salud y Desarrollo
            </p>
          </div>
        </div>

        <Link
          href="/auth"
          className="rounded-xl bg-[#263D78] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#1D2F60]"
        >
          Iniciar sesión
        </Link>
      </header>

      {/* Sección principal */}
      <section className="flex flex-1 items-center justify-center px-6 py-20 md:py-28">
        <div className="mx-auto max-w-4xl text-center">

          <span className="mb-6 inline-block rounded-full bg-[#D71935]/10 px-5 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#D71935]">
            Plataforma de gestión institucional
          </span>

          <h1 className="text-4xl font-bold leading-tight tracking-tight md:text-6xl">
            Bienvenidos a{" "}
            <span className="text-[#D71935]">EV-MUSADE</span>
          </h1>

          <p className="mx-auto mt-7 max-w-2xl text-base leading-8 text-gray-600 md:text-lg">
            Un espacio diseñado para centralizar y facilitar la gestión
            administrativa, el seguimiento de expedientes y la organización
            de los procesos de atención de MUSADE.
          </p>

          <div className="mt-10 flex justify-center">
            <Link
              href="/auth"
              className="rounded-xl bg-[#263D78] px-9 py-4 text-base font-semibold text-white shadow-lg shadow-[#263D78]/20 transition hover:-translate-y-1 hover:bg-[#1D2F60]"
            >
              Acceder al sistema
            </Link>
          </div>

          <div className="mx-auto mt-12 h-1 w-20 rounded-full bg-[#D71935]" />
        </div>
      </section>

      {/* Información institucional */}
      <section className="bg-[#F5F6FA] px-6 py-16 md:py-20">
        <div className="mx-auto max-w-5xl text-center">
          <h2 className="text-2xl font-bold md:text-3xl">
            Una gestión más organizada
          </h2>

          <p className="mx-auto mt-5 max-w-3xl leading-8 text-gray-600">
            EV-MUSADE busca apoyar el trabajo de la organización mediante
            herramientas digitales que permitan mantener la información
            centralizada y facilitar el seguimiento de sus procesos internos.
          </p>
        </div>
      </section>

      {/* Pie de página */}
      <footer className="border-t border-gray-100 px-6 py-6 text-center">
        <p className="text-sm text-gray-500">
          © {new Date().getFullYear()} MUSADE. Todos los derechos reservados.
        </p>
      </footer>

    </main>
  );
}
