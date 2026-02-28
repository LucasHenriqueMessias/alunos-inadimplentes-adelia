"use client";
import React, { useEffect, useRef, useState } from "react";
import { getStudents, Student } from "../../lib/students";
import { getAllObservations, Observation } from "../../lib/observations";
import DashboardView from "../../components/DashboardView";
import { exportElementToPdf } from "../../lib/exportPdf";

export default function DashboardPage() {
  const [students, setStudents] = useState<Student[]>([]);
  const [observations, setObservations] = useState<Observation[]>([]);
  const [loading, setLoading] = useState(true);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const s = await getStudents();
        const o = await getAllObservations();
        setStudents(s as Student[]);
        setObservations(o as Observation[]);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  if (loading) return <div className="p-6">Carregando dashboard...</div>;

  return (
    <section className="p-6">
      <div className="flex items-start justify-between mb-4">
        <div ref={containerRef} style={{ flex: 1 }}>
          <div className="flex items-center gap-4 mb-4">
            <a href="/">
              <img
                src="/colegio-adelia-guaruja.webp"
                alt="Colégio Adélia"
                width={120}
                height={88}
                className="dashboard-logo"
                style={{ cursor: "pointer" }}
              />
            </a>
            <h1 className="text-2xl font-semibold">Relatório de Alunos Inadimplentes</h1>
          </div>

          <DashboardView students={students} observations={observations} />
        </div>

        <div className="ml-4">
          <button
            className="btn-icon"
            aria-label="Exportar PDF"
            title="Exportar PDF"
            onClick={async () => {
              try {
                await exportElementToPdf(containerRef.current);
              } catch (err) {
                console.error(err);
                alert("Erro ao exportar PDF: " + (err as Error).message);
              }
            }}
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
          </button>
        </div>
      </div>
    </section>
  );
}
