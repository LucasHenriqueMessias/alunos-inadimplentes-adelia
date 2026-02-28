"use client";

import React, { useEffect, useMemo, useState } from "react";
import { DataGrid, GridToolbar } from "@mui/x-data-grid";
import * as XLSX from "xlsx";
import {
  DueStudent,
  addDueStudent,
  getDueStudents,
  updateDueStudent,
  deleteDueStudent,
} from "../lib/studentsDueSoon";
import { Student as DelinquentStudent, getStudents as getDelinquentStudents } from "../lib/students";

type ImportResult = {
  imported: number;
  updated: number;
  skipped: number;
  deleted: number;
  ignoredInadimplentes: number;
  errors: string[];
};

function sanitizeKey(value: string | number | undefined | null) {
  if (value == null) return "";
  return String(value).trim();
}

function getNormalizedKey(contrato?: string | number | null, nome?: string | null): string | undefined {
  const contract = sanitizeKey(contrato);
  if (contract) return contract;
  const name = sanitizeKey(nome);
  return name || undefined;
}

function getRecordKey(student: Pick<DueStudent, "contrato" | "aluno">): string | undefined {
  return getNormalizedKey(student.contrato, student.aluno);
}

function parseDate(value: any) {
  if (value == null || value === "") return "";
  if (typeof value === "number") {
    const parsed = (XLSX as any).SSF?.parse_date_code?.(value);
    if (parsed) {
      const date = new Date(Date.UTC(parsed.y, parsed.m - 1, parsed.d));
      return date.toISOString().slice(0, 10);
    }
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return "";
    const isoCandidate = new Date(trimmed);
    if (!Number.isNaN(isoCandidate.getTime())) return isoCandidate.toISOString().slice(0, 10);
    const ddmmyyyy = trimmed.match(/^(\d{1,2})[\/](\d{1,2})[\/](\d{2,4})$/);
    if (ddmmyyyy) {
      const dd = ddmmyyyy[1].padStart(2, "0");
      const mm = ddmmyyyy[2].padStart(2, "0");
      const yyyy = ddmmyyyy[3].length === 2 ? `20${ddmmyyyy[3]}` : ddmmyyyy[3];
      return `${yyyy}-${mm}-${dd}`;
    }
  }
  return "";
}

function parseNumber(value: any) {
  if (value == null || value === "") return 0;
  if (typeof value === "number") return value;
  if (typeof value === "string") {
    const cleaned = value.replace(/\s+/g, "").replace(/\./g, "").replace(/,/g, ".");
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

function formatDate(value?: string) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleDateString();
}

function formatCurrency(value?: number) {
  if (value == null) return "-";
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);
}

export default function StudentsDueSoonManager() {
  const [students, setStudents] = useState<DueStudent[]>([]);
  const [delinquentStudents, setDelinquentStudents] = useState<DelinquentStudent[]>([]);
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);

  useEffect(() => {
    load();
  }, []);

  async function load() {
    setLoading(true);
    try {
      const [dueSoon, delinquent] = await Promise.all([getDueStudents(), getDelinquentStudents()]);
      setStudents(dueSoon as DueStudent[]);
      setDelinquentStudents(delinquent as DelinquentStudent[]);
    } catch (err) {
      console.error("Erro ao carregar alunos a vencer", err);
    } finally {
      setLoading(false);
    }
  }

  const delinquentKeySet = useMemo(() => {
    const set = new Set<string>();
    delinquentStudents.forEach((student) => {
      const key = getNormalizedKey(student.contrato, student.nomeAluno);
      if (key) set.add(key);
    });
    return set;
  }, [delinquentStudents]);

  const columns = useMemo(() => {
    return [
      { field: "aluno", headerName: "Aluno", flex: 1.6, minWidth: 200 },
      { field: "turma", headerName: "Turma", flex: 1, minWidth: 150 },
      { field: "cpfResponsavel", headerName: "CPF Resp.", flex: 1, minWidth: 140 },
      { field: "nomeResponsavel", headerName: "Responsável", flex: 1.4, minWidth: 180 },
      { field: "contrato", headerName: "Contrato", flex: 0.7, minWidth: 90 },
      { field: "conta", headerName: "Conta", flex: 0.7, minWidth: 90 },
      {
        field: "mensalidade",
        headerName: "Mensalidade",
        flex: 0.7,
        minWidth: 110,
        valueFormatter: (params: any) => {
          if (params?.value == null) return "-";
          const value = Number(params.value);
          return Number.isFinite(value) ? String(value) : "-";
        },
      },
      { field: "nossoNumero", headerName: "Nosso Número", flex: 1, minWidth: 140 },
      {
        field: "dataVencimento",
        headerName: "Data vencimento",
        flex: 1,
        minWidth: 150,
        valueFormatter: (params: any) => formatDate(params?.value),
      },
      { field: "forma", headerName: "Forma", flex: 1.2, minWidth: 160 },
      {
        field: "valor",
        headerName: "Valor",
        flex: 0.8,
        minWidth: 120,
        valueFormatter: (params: any) => formatCurrency(params?.value),
      },
      {
        field: "valorDesconto",
        headerName: "Desconto",
        flex: 0.8,
        minWidth: 120,
        valueFormatter: (params: any) => formatCurrency(params?.value),
      },
      {
        field: "valorLiquido",
        headerName: "Valor líquido",
        flex: 0.8,
        minWidth: 120,
        valueFormatter: (params: any) => formatCurrency(params?.value),
      },
      { field: "situacao", headerName: "Situação", flex: 1, minWidth: 140 },
      { field: "funcionario", headerName: "Funcionário", flex: 1, minWidth: 160 },
      {
        field: "dataPagamento",
        headerName: "Data pagamento",
        flex: 1,
        minWidth: 150,
        valueFormatter: (params: any) => formatDate(params?.value),
      },
      {
        field: "valorPago",
        headerName: "Valor pago",
        flex: 0.8,
        minWidth: 120,
        valueFormatter: (params: any) => formatCurrency(params?.value),
      },
      {
        field: "dataCredito",
        headerName: "Data crédito",
        flex: 1,
        minWidth: 150,
        valueFormatter: (params: any) => formatDate(params?.value),
      },
    ];
  }, []);

  async function handleFileImport(file?: File) {
    if (!file) return;
    setImporting(true);
    setImportResult(null);
    const importTimestamp = new Date().toISOString();
    const existingBefore = students.slice();

    try {
      let currentDelinquentKeys = new Set<string>(delinquentKeySet);
      try {
        const latestDelinquent = await getDelinquentStudents();
        setDelinquentStudents(latestDelinquent as DelinquentStudent[]);
        currentDelinquentKeys = new Set<string>();
        (latestDelinquent as DelinquentStudent[]).forEach((student) => {
          const key = getNormalizedKey(student.contrato, student.nomeAluno);
          if (key) currentDelinquentKeys.add(key);
        });
      } catch (refreshErr) {
        console.error("Erro ao atualizar inadimplentes antes da importação", refreshErr);
      }

      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data, { type: "array" });
      const worksheet = workbook.Sheets[workbook.SheetNames[0]];
      const rows: any[] = XLSX.utils.sheet_to_json(worksheet, { defval: "" });

      const candidateUpdates: { payload: Omit<DueStudent, "id">; key: string }[] = [];
      const errors: string[] = [];
      let skipped = 0;
      let ignoredInadimplentes = 0;

      const findKey = (row: any, options: string[]) => {
        const keys = Object.keys(row || {});
        for (const option of options) {
          const target = option.toLowerCase();
          const result = keys.find((k) => k.toLowerCase() === target);
          if (result) return result;
          const normalizedTarget = target.replace(/[^a-z0-9]/gi, "");
          const match = keys.find((k) => k.toLowerCase().replace(/[^a-z0-9]/gi, "") === normalizedTarget);
          if (match) return match;
        }
        return null;
      };

      rows.forEach((row, index) => {
        const alunoKey = findKey(row, ["Aluno"]);
        const contratoKey = findKey(row, ["Contrato"]);
        if (!alunoKey) {
          skipped++;
          errors.push(`Linha ${index + 2}: coluna Aluno não encontrada`);
          return;
        }
        const aluno = sanitizeKey(String(row[alunoKey] ?? ""));
        if (!aluno) {
          skipped++;
          errors.push(`Linha ${index + 2}: aluno sem nome`);
          return;
        }

        const contratoValue = contratoKey ? sanitizeKey(String(row[contratoKey] ?? "")) : "";
        const key = getRecordKey({ aluno, contrato: contratoValue });
        if (!key) {
          skipped++;
          errors.push(`Linha ${index + 2}: sem contrato ou identificador`);
          return;
        }

        if (currentDelinquentKeys.has(key)) {
          ignoredInadimplentes++;
          return;
        }

        const payload: Omit<DueStudent, "id"> = {
          aluno,
          turma: sanitizeKey(String(row[findKey(row, ["Turma"]) ?? ""] ?? "")),
          cpfResponsavel: sanitizeKey(String(row[findKey(row, ["CPF Responsável Financeiro"]) ?? ""] ?? "")),
          nomeResponsavel: sanitizeKey(String(row[findKey(row, ["Nome Responsável Financeiro"]) ?? ""] ?? "")),
          contrato: contratoValue,
          conta: sanitizeKey(String(row[findKey(row, ["Conta"]) ?? ""] ?? "")),
          mensalidade: parseNumber(row[findKey(row, ["Mensalidade"]) ?? ""] ?? ""),
          nossoNumero: sanitizeKey(String(row[findKey(row, ["Nosso Número"]) ?? ""] ?? "")),
          dataVencimento: parseDate(row[findKey(row, ["Data Vencto", "Data Vencimento"]) ?? ""] ?? ""),
          forma: sanitizeKey(String(row[findKey(row, ["Forma"]) ?? ""] ?? "")),
          valor: parseNumber(row[findKey(row, ["Valor"]) ?? ""] ?? ""),
          valorDesconto: parseNumber(row[findKey(row, ["Valor do Desconto"]) ?? ""] ?? ""),
          valorLiquido: parseNumber(row[findKey(row, ["Valor Líquido"]) ?? ""] ?? ""),
          situacao: sanitizeKey(String(row[findKey(row, ["Situação"]) ?? ""] ?? "")),
          funcionario: sanitizeKey(String(row[findKey(row, ["Funcionário"]) ?? ""] ?? "")),
          dataPagamento: parseDate(row[findKey(row, ["Data Pagto", "Data Pagamento"]) ?? ""] ?? ""),
          valorPago: parseNumber(row[findKey(row, ["Valor Pago"]) ?? ""] ?? ""),
          dataCredito: parseDate(row[findKey(row, ["Data Crédito"]) ?? ""] ?? ""),
          data_importacao_planilha: importTimestamp,
        };

        candidateUpdates.push({ payload, key });
      });

      let imported = 0;
      let updated = 0;

      for (const item of candidateUpdates) {
        const existing = existingBefore.find((student) => getRecordKey(student) === item.key);
        if (existing && existing.id) {
          const updatedDoc = await updateDueStudent(existing.id, item.payload);
          if (updatedDoc) {
            setStudents((prev) => prev.map((s) => (s.id === existing.id ? (updatedDoc as DueStudent) : s)));
          } else {
            setStudents((prev) => prev.map((s) => (s.id === existing.id ? { ...s, ...item.payload } : s)));
          }
          updated++;
        } else {
          const created = await addDueStudent(item.payload);
          setStudents((prev) => [...prev, created]);
          imported++;
        }
      }

      const importedKeys = new Set(candidateUpdates.map((item) => item.key));
      let deleted = 0;
      for (const existing of existingBefore) {
        const key = getRecordKey(existing);
        if (!key || importedKeys.has(key)) continue;
        if (existing.id) {
          await deleteDueStudent(existing.id);
          deleted++;
          setStudents((prev) => prev.filter((s) => s.id !== existing.id));
        }
      }

      setImportResult({ imported, updated, skipped, deleted, ignoredInadimplentes, errors });
    } catch (err: any) {
      console.error("Erro ao importar", err);
      setImportResult({ imported: 0, updated: 0, skipped: 0, deleted: 0, ignoredInadimplentes: 0, errors: [String(err?.message ?? err)] });
    } finally {
      setImporting(false);
    }
  }

  return (
    <section className="w-full">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-semibold">Alunos próximos do vencimento</h2>
          <p className="text-sm text-muted">Importe a planilha e acompanhe os próximos vencimentos.</p>
        </div>
        <div className="flex items-center gap-3">
          <label className="btn-primary cursor-pointer inline-flex items-center gap-2">
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) handleFileImport(file);
                event.target.value = "";
              }}
            />
            Importar planilha
          </label>
        </div>
      </div>

      {importing && <div className="text-sm text-primary mb-4">Importando... aguarde</div>}
      {importResult && (
        <div className="text-sm mb-4">
          <div>Importados: {importResult.imported}</div>
          <div>Atualizados: {importResult.updated}</div>
          <div>Pulados: {importResult.skipped}</div>
          <div>Excluídos: {importResult.deleted}</div>
          <div>Ignorados (já inadimplentes): {importResult.ignoredInadimplentes}</div>
          {importResult.errors.length > 0 && (
            <details className="mt-1 text-red-600">
              <summary>Erros ({importResult.errors.length})</summary>
              <ul className="list-disc pl-5 space-y-1">
                {importResult.errors.map((message, index) => (
                  <li key={index}>{message}</li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}

      {loading ? (
        <p>Carregando...</p>
      ) : (
        <div style={{ width: "100%", maxWidth: "100%" }}>
          <DataGrid
            rows={students.map((student, index) => {
              const fallbackId = student.id ?? getRecordKey(student);
              return {
                ...student,
                id: fallbackId ?? `local-${index}`,
              };
            })}
            columns={columns}
            autoHeight
            disableRowSelectionOnClick
            pageSizeOptions={[10, 25, 50]}
            initialState={{ pagination: { paginationModel: { pageSize: 10, page: 0 } } }}
            slots={{ toolbar: GridToolbar }}
            sx={{
              "& .MuiDataGrid-cell": { whiteSpace: "normal", wordBreak: "break-word", lineHeight: 1.2 },
              "& .MuiDataGrid-columnHeader": { whiteSpace: "normal" },
              "& .MuiDataGrid-virtualScroller": { overflowX: "visible !important" },
            }}
          />
        </div>
      )}
    </section>
  );
}
