import Link from "next/link";

export default function Home() {
  return (
    <div className="min-h-screen flex items-center justify-center px-6">
      <div className="max-w-xl w-full text-center space-y-8">
        <div className="flex flex-col items-center gap-3">
          <img
            src="https://images.educamaisbrasil.com.br/content/tecnico/instituicao/logo/g/colegio-adelia-guaruja.png"
            alt="Colégio Adélia"
            width={64}
            height={64}
          />
          <h1 className="text-2xl sm:text-3xl font-semibold">Sistema de Controle</h1>
          <p className="text-sm sm:text-base text-muted">
            Selecione uma opção para acessar as ferramentas administrativas.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <Link href="/alunos/inadimplentes" className="w-full sm:w-auto">
            <button className="btn-primary w-full">Alunos inadimplentes</button>
          </Link>
          <Link href="/alunos/a-vencer" className="w-full sm:w-auto">
            <button className="btn-primary w-full">
              Alunos próximos do vencimento
            </button>
          </Link>
        </div>
      </div>
    </div>
  );
}
