"use client";
import React, { useRef } from "react";
import { Student } from "../lib/students";
import { Observation } from "../lib/observations";
import { Bar, Pie, Line } from "react-chartjs-2";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
} from "chart.js";

// Explicitly register components required by react-chartjs-2
ChartJS.register(CategoryScale, LinearScale, BarElement, PointElement, LineElement, ArcElement, Title, Tooltip, Legend);
import html2canvas from "html2canvas";
import jsPDF from "jspdf";

type Props = {
  students: Student[];
  observations: Observation[];
  containerRef?: React.RefObject<HTMLDivElement | null>;
};

export default function DashboardView({ students, observations, containerRef }: Props) {
  const localRef = useRef<HTMLDivElement | null>(null);
  const rootRef = containerRef ?? localRef;

  const totalStudents = students.length;
  const delinquentStudents = students.filter((s) => (s.parcelasInadimplente ?? 0) > 0);
  const lastImportDate = students.reduce<string | null>((acc, s) => {
    const value = s.data_importacao_planilha;
    if (!value) return acc;
    return !acc || value > acc ? value : acc;
  }, null);
  const formattedLastImport = (() => {
    if (!lastImportDate) return "Nenhum registro";
    try {
      const d = new Date(lastImportDate);
      if (Number.isNaN(d.getTime())) return "Nenhum registro";
      return d.toLocaleString();
    } catch (err) {
      return "Nenhum registro";
    }
  })();

  // Bar: distribution of parcelasInadimplente (buckets 0,1-2,3-5,6+)
  const buckets = { zero: 0, oneTwo: 0, threeFive: 0, sixPlus: 0 };
  students.forEach((s) => {
    const p = s.parcelasInadimplente ?? 0;
    if (p <= 0) buckets.zero += 1;
    else if (p <= 2) buckets.oneTwo += 1;
    else if (p <= 5) buckets.threeFive += 1;
    else buckets.sixPlus += 1;
  });

  const barData = {
    labels: ["Sem atraso", "1-2", "3-5", "6+"],
    datasets: [
      {
        label: "Alunos",
        data: [buckets.zero, buckets.oneTwo, buckets.threeFive, buckets.sixPlus],
        backgroundColor: ["#023e6b", "#0f6b9e", "#4aa3d9", "#8fd3f4"],
      },
    ],
  };

  const barOptions: any = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      title: { display: false },
    },
    scales: {
      x: { ticks: { maxRotation: 0, autoSkip: false } },
    },
  };

  // Pie: messages sent distribution (0, 1-2, 3+)
  const msgBuckets = { zero: 0, oneTwo: 0, threePlus: 0 };
  students.forEach((s) => {
    const m = s.mensagensEnviadas ?? 0;
    if (m <= 0) msgBuckets.zero += 1;
    else if (m <= 2) msgBuckets.oneTwo += 1;
    else msgBuckets.threePlus += 1;
  });
  const pieData = {
    labels: ["0 mensagens", "1-2 mensagens", "3+ mensagens"],
    datasets: [
      {
        data: [msgBuckets.zero, msgBuckets.oneTwo, msgBuckets.threePlus],
        backgroundColor: ["#e6f2ff", "#69a6d1", "#023e6b"],
      },
    ],
  };

  const pieOptions: any = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { position: "bottom" } },
  };

  // Line: observations over time (group by day)
  const obsByDay: Record<string, number> = {};
  observations.forEach((o) => {
    if (!o.createdAt) return;
    const day = new Date(o.createdAt).toISOString().slice(0, 10);
    obsByDay[day] = (obsByDay[day] || 0) + 1;
  });
  const days = Object.keys(obsByDay).sort();
  const lineData = {
    labels: days,
    datasets: [
      {
        label: "Observações por dia",
        data: days.map((d) => obsByDay[d] || 0),
        fill: true,
        backgroundColor: "rgba(2,62,107,0.08)",
        borderColor: "#023e6b",
      },
    ],
  };

  const lineOptions: any = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: { x: { ticks: { maxRotation: 0 } } },
  };

  // export logic moved to lib/exportPdf so the container root can be supplied by the page

  return (
    <div ref={rootRef} className="space-y-6">
      <div className="flex gap-4 mb-8 flex-wrap">
        <div className="card flex-1">
          <div className="text-sm text-muted">Total de alunos</div>
          <div className="text-2xl font-bold">{totalStudents}</div>
        </div>
        <div className="card flex-1">
          <div className="text-sm text-muted">Alunos inadimplentes</div>
          <div className="text-2xl font-bold">{delinquentStudents.length}</div>
        </div>
        <div className="card flex-1">
          <div className="text-sm text-muted">Total observações</div>
          <div className="text-2xl font-bold">{observations.length}</div>
        </div>
        <div className="card flex-1 min-w-[220px]">
          <div className="text-sm text-muted">Última importação da planilha</div>
          <div className="text-base font-semibold mt-1 break-words">{formattedLastImport}</div>
        </div>
      </div>

      <div className="dashboard-grid">
        <div className="card">
          <h3 className="font-semibold mb-2">Distribuição de parcelas em atraso</h3>
          <div className="chart-container">
            <Bar data={barData} options={barOptions} />
          </div>
        </div>

        <div className="card">
          <h3 className="font-semibold mb-2">Distribuição de mensagens enviadas</h3>
          <div className="chart-container">
            <Pie data={pieData} options={pieOptions} />
          </div>
        </div>
      </div>

      <div className="card mt-2">
        <h3 className="font-semibold mb-2">Top 10 alunos por parcelas em atraso</h3>
        <div className="p-2">
          <ol className="list-decimal pl-5">
            {students
              .slice()
              .sort((a, b) => (b.parcelasInadimplente ?? 0) - (a.parcelasInadimplente ?? 0))
              .slice(0, 10)
              .map((s) => (
                <li key={s.id} className="mb-1">
                  <div className="font-semibold">{s.nomeAluno}</div>
                  <div className="text-sm text-muted">{s.parcelasInadimplente ?? 0} meses em atraso</div>
                </li>
              ))}
          </ol>
        </div>
      </div>

      {/* Export button moved to the page so the page can control the dashboard DOM ref */}
    </div>
  );
}
