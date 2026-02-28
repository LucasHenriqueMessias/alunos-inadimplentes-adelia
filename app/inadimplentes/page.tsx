import StudentsManager from "../../components/StudentsManager";
import AuthGate from "../../components/AuthGate";
import Link from "next/link";

export default function InadimplentesPage() {
  return (
    <div className="min-h-screen py-12">
      <header className="container mx-auto px-6 mb-8">
        <div className="flex items-center justify-between">
          <div className="brand">
            <div className="brand-logo">
              <img
                src="https://images.educamaisbrasil.com.br/content/tecnico/instituicao/logo/g/colegio-adelia-guaruja.png"
                alt="Colégio Adélia"
                width={44}
                height={44}
              />
            </div>
            <div>
              <div className="text-lg font-semibold">Colégio Adélia</div>
              <div className="text-sm text-primary">Sistema de Controle de Alunos Inadimplentes</div>
            </div>
          </div>
          <div className="header-actions flex gap-2">
            <Link href="/">
              <button className="bg-gray-100 px-4 py-2 rounded">Menu principal</button>
            </Link>
            <Link href="/dashboard">
              <button className="btn-primary">Dashboard</button>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full px-6 max-w-[1430px]">
        <div className="card w-full">
          <AuthGate>
            <StudentsManager />
          </AuthGate>
        </div>
      </main>
    </div>
  );
}
