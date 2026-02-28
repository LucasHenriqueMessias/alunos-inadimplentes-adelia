"use client";
import React, { useEffect, useMemo, useState } from "react";
// Material UI DataGrid (install required packages: @mui/material @mui/x-data-grid @emotion/react @emotion/styled)
import { DataGrid, GridToolbar } from "@mui/x-data-grid";
import { Button } from "@mui/material";
import * as XLSX from "xlsx";
import {
  addStudent,
  getStudents,
  deleteStudent,
  updateStudent,
  Student,
} from "../lib/students";
import { addObservation, getObservationsForStudent, deleteObservation, updateObservation, Observation } from "../lib/observations";
import { doc, getDoc } from "firebase/firestore";
import { db, auth } from "../lib/firebase";

type FormState = {
  contrato: number | "";
  dataMatricula: string; // yyyy-mm-dd
  nomeAluno: string;
  telefoneAluno: string;
  parcelasInadimplente: number | "";
  mensagensEnviadas: number | "";
};

const PHONE_REGEX = /^\(\d{2}\) \d{5}-\d{4}$/; // (15) 99161-5085

function getStudentSearchKey(student: Student | null | undefined): string {
  if (!student) return "";
  if (student.id) return student.id;
  if (student.contrato != null) return String(student.contrato);
  return student.nomeAluno ?? "";
}

export default function StudentsManager() {
  const [students, setStudents] = useState<Student[]>([]);
  const [lastObservations, setLastObservations] = useState<Record<string, string>>({});
  const [lastImportDate, setLastImportDate] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState({
    contrato: "",
    dataFrom: "",
    dataTo: "",
    nome: "",
    telefone: "",
    parcelasMin: "",
    parcelasMax: "",
    mensagensMin: "",
    mensagensMax: "",
    dataUltimaFrom: "",
    dataUltimaTo: "",
    observacao: "",
  });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<FormState>({
    contrato: "",
    dataMatricula: "",
    nomeAluno: "",
    telefoneAluno: "",
    parcelasInadimplente: "",
    mensagensEnviadas: "",
  });
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [showObsModal, setShowObsModal] = useState(false);
  const [observations, setObservations] = useState<Observation[]>([]);
  const [obsText, setObsText] = useState("");
  const [obsEditingId, setObsEditingId] = useState<string | null>(null);
  const [obsEditText, setObsEditText] = useState("");
  const [obsFilterText, setObsFilterText] = useState("");

  // import state
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<{ imported: number; updated: number; skipped: number; deleted?: number; errors: string[] } | null>(null);
  const [searchName, setSearchName] = useState("");

  useEffect(() => { load(); }, []);

  async function load() {
    setLoading(true);
    try {
      const s = await getStudents();
      setStudents(s as Student[]);
      setLastImportDate(computeLatestImportDate(s as Student[]));
      // fetch last observation for each student
      try {
        const obsPromises = (s as Student[]).map(async (st) => {
          if (!st.id) return null;
          const o = await getObservationsForStudent(st.id);
          return [st.id, o?.[0]?.text ?? ""] as [string, string] | null;
        });
        const results = await Promise.all(obsPromises);
        const map: Record<string, string> = {};
        results.forEach((r) => {
          if (r && r[0]) map[r[0]] = r[1];
        });
        setLastObservations(map);
      } catch (err) {
        console.error("Erro ao buscar últimas observações:", err);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  function resetForm() {
    setEditingId(null);
    setForm({ contrato: "", dataMatricula: "", nomeAluno: "", telefoneAluno: "", parcelasInadimplente: "", mensagensEnviadas: "" });
  }

  function validate() {
    if (!form.contrato || Number(form.contrato) <= 0) return "Contrato inválido";
    if (!form.dataMatricula) return "Data de matrícula é obrigatória";
    if (!form.nomeAluno.trim()) return "Nome do aluno é obrigatório";
    if (form.telefoneAluno && !PHONE_REGEX.test(form.telefoneAluno)) return "Telefone inválido (use o formato (15) 99161-5085)";
    return null;
  }

  function formatDateTime(value?: string | null) {
    if (!value) return "-";
    try {
      const d = new Date(value);
      if (Number.isNaN(d.getTime())) return "-";
      return d.toLocaleString();
    } catch (err) {
      return "-";
    }
  }

  function computeLatestImportDate(list: Student[]): string | null {
    return list.reduce<string | null>((acc, st) => {
      const value = st.data_importacao_planilha;
      if (!value) return acc;
      return !acc || value > acc ? value : acc;
    }, null);
  }

  async function handleSubmit(e?: React.FormEvent) {
    e?.preventDefault();
    const err = validate();
    if (err) return alert(err);

    const payload: Omit<Student, "id"> = {
      contrato: Number(form.contrato),
      dataMatricula: form.dataMatricula,
      nomeAluno: form.nomeAluno.trim(),
      telefoneAluno: form.telefoneAluno.trim() || undefined,
      parcelasInadimplente: form.parcelasInadimplente === "" ? 0 : Number(form.parcelasInadimplente),
      mensagensEnviadas: form.mensagensEnviadas === "" ? 0 : Number(form.mensagensEnviadas),
    };

    try {
      if (editingId) {
        await updateStudent(editingId, payload);
        setStudents((p) => p.map((s) => (s.id === editingId ? { ...(s as Student), ...payload } : s)));
      } else {
        const created = await addStudent(payload);
        setStudents((p) => [...p, created]);
      }
      resetForm();
      setShowForm(false);
    } catch (err) {
      console.error(err);
      alert("Erro ao salvar");
    }
  }

  // --- Import helpers ---
  function parseDateString(value: any) {
    if (!value && value !== 0) return "";
    if (typeof value === "number") {
      const date = (XLSX as any).SSF ? (XLSX as any).SSF.parse_date_code(value) : null;
      if (date) {
        const d = new Date(Date.UTC(date.y, date.m - 1, date.d));
        return d.toISOString().slice(0, 10);
      }
    }
    if (typeof value === "string") {
      const v = value.trim();
      const parts = v.split(/[-\/]/);
      if (parts.length === 3 && parts[2].length === 4) {
        const dd = parts[0].padStart(2, "0");
        const mm = parts[1].padStart(2, "0");
        const yyyy = parts[2];
        return `${yyyy}-${mm}-${dd}`;
      }
      const d = new Date(v);
      if (!isNaN(d.getTime())) return d.toISOString().slice(0, 10);
    }
    return "";
  }

  function findKey(obj: any, candidates: string[]) {
    const keys = Object.keys(obj || {});
    for (const c of candidates) {
      const lc = c.toLowerCase();
      for (const k of keys) {
        if (k.toLowerCase().replace(/\s|\.|-|_/g, "").includes(lc.replace(/\s|\.|-|_/g, ""))) return k;
      }
    }
    return null;
  }

  async function handleFileImport(file?: File) {
    if (!file) return;
    setImporting(true);
    setImportResult(null);
    const importTimestamp = new Date().toISOString();
    // capture existing students before making changes so we can remove any
    // that are no longer present in the imported list
    const existingBeforeImport = students.slice();
    try {
      const data = await file.arrayBuffer();
      const wb = XLSX.read(data, { type: "array" });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const rows: any[] = XLSX.utils.sheet_to_json(ws, { defval: "" });

      const toImport: Omit<Student, "id">[] = [];
      const errors: string[] = [];
      let skipped = 0;

      rows.forEach((r, idx) => {
        const kContrato = findKey(r, ["Contrato", "contrato", "A"]);
        const kData = findKey(r, ["Dt.Matrícula", "Data Matrícula", "data", "Dt.Matricula"]);
        const kAluno = findKey(r, ["Aluno", "Nome", "nome"]);
        const kTelefone = findKey(r, ["RF - Tel Celular", "Telefone", "Tel", "Telefone Celular"]);
        const kParcelas = findKey(r, ["Nº Parcelas Inadimplente", "Parcelas", "parcelas"]);
        const kMensagens = findKey(r, ["Nº Mensagens enviadas", "Mensagens", "mensagens"]);

        const contratoRaw = kContrato ? r[kContrato] : undefined;
        const dataRaw = kData ? r[kData] : undefined;
        const nomeRaw = kAluno ? r[kAluno] : undefined;
        const telRaw = kTelefone ? r[kTelefone] : undefined;
        const parcelasRaw = kParcelas ? r[kParcelas] : undefined;
        const mensagensRaw = kMensagens ? r[kMensagens] : undefined;

        const contrato = contratoRaw === "" || contratoRaw == null ? null : Number(String(contratoRaw).replace(/\D/g, ""));
        const dataMat = parseDateString(dataRaw);
        const nomeAluno = nomeRaw ? String(nomeRaw).trim() : "";
        const telefoneAluno = telRaw ? String(telRaw).trim() : "";
    let parcelas = 0;
    if (parcelasRaw === "" || parcelasRaw == null || parcelasRaw === "-") parcelas = 0;
    else parcelas = Number(String(parcelasRaw).replace(/\D/g, "")) || 0;

    // Always reset message counters for fresh imports

        if (!contrato || !dataMat || !nomeAluno) {
          skipped++;
          errors.push(`Linha ${idx + 2}: dados insuficientes (contrato/data/nome)`);
          return;
        }

        toImport.push({
          contrato,
          dataMatricula: dataMat,
          nomeAluno,
          telefoneAluno: telefoneAluno || undefined,
          parcelasInadimplente: parcelas,
          mensagensEnviadas: 0,
          data_importacao_planilha: importTimestamp,
        });
      });

      let imported = 0;
      let updated = 0;
      for (const item of toImport) {
        try {
          // check if student with same name already exists (case-insensitive)
          const existing = students.find((s) => (s.nomeAluno || "").trim().toLowerCase() === (item.nomeAluno || "").trim().toLowerCase());
          if (existing && existing.id) {
            // update parcelasInadimplente and refresh import timestamp
            const updatePayload: Partial<Student> = {
              parcelasInadimplente: item.parcelasInadimplente,
              data_importacao_planilha: importTimestamp,
            };
            const updatedDoc = await updateStudent(existing.id, updatePayload);
            if (updatedDoc) {
              setStudents((p) => p.map((s) => (s.id === existing.id ? (updatedDoc as Student) : s)));
            } else {
              setStudents((p) => p.map((s) => (s.id === existing.id ? { ...s, ...updatePayload } : s)));
            }
            updated++;
          } else {
            const created = await addStudent(item);
            setStudents((p) => [...p, created]);
            imported++;
          }
        } catch (e: any) {
          errors.push(`Erro insert/update contrato ${item.contrato}: ${String(e?.message ?? e)}`);
        }
      }

      // remove any existing students whose name is not present in the imported list
      const importedNameSet = new Set(toImport.map((t) => (t.nomeAluno || "").trim().toLowerCase()));
      let deleted = 0;
      for (const es of existingBeforeImport) {
        try {
          const name = (es.nomeAluno || "").trim().toLowerCase();
          if (!name) continue;
          if (!importedNameSet.has(name)) {
            if (es.id) {
              await deleteStudent(es.id);
              deleted++;
              setStudents((p) => p.filter((s) => s.id !== es.id));
              setLastObservations((p) => {
                const next = { ...(p ?? {}) };
                delete next[es.id as string];
                return next;
              });
            }
          }
        } catch (e: any) {
          errors.push(`Erro ao excluir ${es.nomeAluno}: ${String(e?.message ?? e)}`);
        }
      }

      setLastImportDate(importTimestamp);
      setImportResult({ imported, updated, skipped, deleted, errors });
    } catch (err: any) {
      console.error(err);
      setImportResult({ imported: 0, updated: 0, skipped: 0, deleted: 0, errors: [String(err?.message ?? err)] });
    } finally {
      setImporting(false);
    }
  }

  async function handleDelete(id?: string) {
    if (!id) return;
    if (!confirm("Confirmar exclusão deste aluno?")) return;
    await deleteStudent(id);
    setStudents((prev) => {
      const next = prev.filter((s) => s.id !== id);
      setLastImportDate(computeLatestImportDate(next));
      return next;
    });
    setLastObservations((prev) => {
      if (!prev) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }

  function startEdit(s: Student) {
    setEditingId(s.id ?? null);
    setForm({
      contrato: s.contrato ?? "",
      dataMatricula: s.dataMatricula ?? "",
      nomeAluno: s.nomeAluno ?? "",
      telefoneAluno: s.telefoneAluno ?? "",
      parcelasInadimplente: s.parcelasInadimplente ?? "",
      mensagensEnviadas: s.mensagensEnviadas ?? "",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function openObservations(s: Student) {
    setSelectedStudent(s);
    setShowObsModal(true);
    try {
      const obs = await getObservationsForStudent(s.id as string);
      setObservations(obs);
    } catch (err) {
      console.error(err);
      setObservations([]);
    }
  }

  const filteredObservations = useMemo(() => {
    if (!obsFilterText.trim()) return observations;
    const q = obsFilterText.trim().toLowerCase();
    return observations.filter((o) => (o.text || "").toLowerCase().includes(q));
  }, [observations, obsFilterText]);

  const filteredStudents = useMemo(() => {
    return students.filter((s) => {
      // contrato exact
      if (filters.contrato) {
        if (String(s.contrato) !== String(filters.contrato)) return false;
      }
      // data matricula range
      if (filters.dataFrom) {
        if (!s.dataMatricula || s.dataMatricula < filters.dataFrom) return false;
      }
      if (filters.dataTo) {
        if (!s.dataMatricula || s.dataMatricula > filters.dataTo) return false;
      }
      // nome contains
      if (filters.nome && !((s.nomeAluno || "").toLowerCase().includes(filters.nome.toLowerCase()))) return false;
      // telefone contains
      if (filters.telefone && !((s.telefoneAluno || "").toLowerCase().includes(filters.telefone.toLowerCase()))) return false;
      // parcelas range
      if (filters.parcelasMin) {
        if ((s.parcelasInadimplente ?? 0) < Number(filters.parcelasMin)) return false;
      }
      if (filters.parcelasMax) {
        if ((s.parcelasInadimplente ?? 0) > Number(filters.parcelasMax)) return false;
      }
      // mensagens range
      if (filters.mensagensMin) {
        if ((s.mensagensEnviadas ?? 0) < Number(filters.mensagensMin)) return false;
      }
      if (filters.mensagensMax) {
        if ((s.mensagensEnviadas ?? 0) > Number(filters.mensagensMax)) return false;
      }
      // dataUltima range (compare ISO)
      if (filters.dataUltimaFrom) {
        if (!s.dataUltimaMensagem || s.dataUltimaMensagem < new Date(filters.dataUltimaFrom).toISOString()) return false;
      }
      if (filters.dataUltimaTo) {
        if (!s.dataUltimaMensagem || s.dataUltimaMensagem > new Date(filters.dataUltimaTo).toISOString()) return false;
      }
      // observacao contains (use lastObservations map)
      if (filters.observacao) {
        const last = lastObservations[s.id ?? ""] ?? "";
        if (!last.toLowerCase().includes(filters.observacao.toLowerCase())) return false;
      }

      return true;
    });
  }, [students, filters, lastObservations]);

  const searchMatches = useMemo(() => {
    const term = searchName.trim().toLowerCase();
    if (!term) return [] as Student[];
    const seen = new Set<string>();
    const results: Student[] = [];
    for (const s of filteredStudents) {
      if (!(s.nomeAluno || "").toLowerCase().includes(term)) continue;
      const key = getStudentSearchKey(s);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      results.push(s);
      if (results.length >= 25) break;
    }
    return results;
  }, [filteredStudents, searchName]);

  const tableRows = useMemo(() => {
    const base = filteredStudents;
    const term = searchName.trim().toLowerCase();
    if (!term) return base;
    return base.filter((s) => (s.nomeAluno || "").toLowerCase().includes(term));
  }, [filteredStudents, searchName]);

  function clearFilters() {
    setFilters({ contrato: "", dataFrom: "", dataTo: "", nome: "", telefone: "", parcelasMin: "", parcelasMax: "", mensagensMin: "", mensagensMax: "", dataUltimaFrom: "", dataUltimaTo: "", observacao: "" });
  }

  function handleSearchNameChange(value: string) {
    setSearchName(value);
  }

  async function handleAddObservation(e?: React.FormEvent) {
    e?.preventDefault();
    if (!selectedStudent) return;
    const text = obsText.trim();
    if (!text) return alert("Digite uma observação");
    try {
      // pass the student's name as well so observations can be linked by name
      const created = await addObservation(selectedStudent.id as string, text, selectedStudent.nomeAluno);
      setObservations((p) => [created, ...p]);
      setObsText("");
      // update last observation for this student
      setLastObservations((p) => ({ ...(p ?? {}), [selectedStudent.id as string]: created.text }));
    } catch (err) {
      console.error(err);
      alert("Erro ao salvar observação");
    }
  }

  async function handleDeleteObservation(id?: string) {
    if (!id) return;
    if (!confirm("Confirmar exclusão da observação?")) return;
    try {
      await deleteObservation(id);
      setObservations((p) => p.filter((o) => o.id !== id));
      // refresh last observation for selected student
      if (selectedStudent?.id) {
        try {
          const obs = await getObservationsForStudent(selectedStudent.id);
          setLastObservations((p) => ({ ...(p ?? {}), [selectedStudent.id as string]: obs?.[0]?.text ?? "" }));
        } catch (err) {
          console.error("Erro ao atualizar última observação após exclusão", err);
        }
      }
    } catch (err) {
      console.error(err);
      alert("Erro ao excluir observação");
    }
  }

  function startEditObservation(o: Observation) {
    setObsEditingId(o.id ?? null);
    setObsEditText(o.text);
  }

  async function saveEditObservation(e?: React.FormEvent) {
    e?.preventDefault();
    if (!obsEditingId) return;
    const text = obsEditText.trim();
    if (!text) return alert("Digite uma observação");
    try {
      await updateObservation(obsEditingId, text);
      setObservations((p) => p.map((it) => (it.id === obsEditingId ? { ...it, text } : it)));
      setObsEditingId(null);
      setObsEditText("");
      // update last observation for selected student (if this was the latest)
      if (selectedStudent?.id) {
        // if the edited observation was the first in the list, update map accordingly
        setLastObservations((p) => {
          const currentFirst = observations[0];
          if (currentFirst && currentFirst.id === obsEditingId) {
            return { ...(p ?? {}), [selectedStudent.id as string]: text };
          }
          return p ?? {};
        });
        // fallback: ensure by refetching latest
        try {
          const obs = await getObservationsForStudent(selectedStudent.id);
          setLastObservations((p) => ({ ...(p ?? {}), [selectedStudent.id as string]: obs?.[0]?.text ?? "" }));
        } catch (err) {
          console.error("Erro ao atualizar última observação após edição", err);
        }
      }
    } catch (err) {
      console.error(err);
      alert("Erro ao atualizar observação");
    }
  }

  // WhatsApp link builder
  function buildWhatsAppLink(s: Student) {
    const phoneRaw = String(s.telefoneAluno ?? "");
    const digits = phoneRaw.replace(/\D/g, "");
    const normalized = digits.startsWith("55") ? digits : `55${digits}`;
    const firstName = (s.nomeAluno || "").split(" ")[0] || s.nomeAluno || "";

  // Messages sequence (0..10). If beyond last index, use last message.
  const messages = [
          `Olá, tudo bem?\nMe chamo Yasmin, sou consultora educacional da escola técnica Adélia\nNotamos que sua parcela vence hoje. Caso ainda não tenha realizado o pagamento, podemos enviar o boleto aqui pelo WhatsApp para sua comodidade.\nSe você já efetuou o pagamento, basta desconsiderar esta mensagem.\nEstamos à disposição para qualquer dúvida!`,
          `Olá, tudo bem?\nMe chamo Yasmin, consultora educacional da Escola Técnica Adélia.\nVerificamos que há parcela pendente em sua matrícula. Caso queira continuar no curso, confirme seu interesse para que possamos enviar as informações e avaliar um possível acordo.\nLembrando que o curso técnico é uma excelente oportunidade para o seu futuro profissional — não desista dos seus objetivos!\nSe não desejar prosseguir, cancele sua matrícula diretamente na plataforma.\nAguardamos seu retorno.`,
          `Olá, tudo bem?\nAqui é Yasmin, da Escola Técnica Adélia.\nNotamos uma parcela em aberto em sua matrícula. Para manter o curso ativo, por favor, regularize o pagamento ou cancele sua matrícula na plataforma.\nInvestir na sua formação técnica é investir em novas oportunidades no mercado de trabalho. Pense com carinho antes de desistir.\n\nPrecisamos do seu retorno com urgência.`,
          `Olá, tudo bem?\n Sou Yasmin, consultora educacional da Escola Técnica Adélia.\nSua parcela está pendente. Confirme se deseja continuar e regularizar o débito ou faça o cancelamento pela plataforma para encerrar sua matrícula.\nLembre-se: o curso técnico pode ser o diferencial que vai abrir portas para o seu futuro profissional.\n\nPrecisamos do seu retorno com urgência para resolvermos essa pendência.`,
          `Olá, tudo bem?\n Aqui é Yasmin, da Escola Técnica Adélia.\nSua parcela encontra-se em atraso. Para evitar encaminhamentos, regularize o pagamento imediatamente ou cancele sua matrícula na plataforma.\nNão deixe de lado essa oportunidade — o curso técnico é um passo importante para conquistar estabilidade e crescimento profissional.\n\nLembrando que, sem regularização, o débito poderá ser encaminhado ao SERASA.`,
          `Olá, tudo bem?\nSou Yasmin, da Escola Técnica Adélia.\nIdentificamos atraso no pagamento. Se deseja permanecer no curso, quite o débito ou confirme interesse. Caso contrário, cancele sua matrícula na plataforma.\nVocê está muito perto de concluir uma formação que pode transformar seu futuro — não desista agora!\n\nSem pagamento, o débito poderá ser enviado ao SERASA. Precisamos do seu retorno urgente.`,
          `Olá, tudo bem?\nAqui é Yasmin, consultora educacional da Escola Técnica Adélia.\nSua matrícula apresenta parcelas em atraso. É imprescindível que você pague o débito ou cancele pela plataforma.\nO curso técnico é uma chance real de crescimento e valorização no mercado. Não perca essa oportunidade por uma pendência.\n\nCaso não regularize, poderemos encaminhar o débito ao SERASA.`,
          `Olá, tudo bem?\nSou Yasmin, da Escola Técnica Adélia.\nSua parcela continua em atraso. Por favor, regularize o pagamento ou cancele sua matrícula na plataforma imediatamente.\nO conhecimento adquirido no curso técnico é um investimento que ninguém pode tirar de você. Continue firme na sua formação.\n\nSe permanecer sem solução, o débito poderá ser encaminhado ao SERASA.`,
          `Olá, tudo bem?\nAqui é Yasmin, da Escola Técnica Adélia.\nA parcela pendente ainda não foi regularizada. Pague o débito agora para manter o curso ou cancele sua matrícula na plataforma caso não queira seguir.\nNão interrompa seu progresso — seu futuro profissional depende das escolhas que faz hoje.\n\nAviso: débito não quitado pode ser enviado ao SERASA.`,
          `Olá, tudo bem?\n\nSou Yasmin, consultora educacional da Escola Técnica Adélia.\nSeu pagamento está em atraso e não tivemos retorno. Regularize o débito ou proceda ao cancelamento pela plataforma o quanto antes.\nEstamos falando do seu futuro profissional. O curso técnico pode ser a base para novas oportunidades — não desista agora.\nSe não houver resolução, tomaremos as medidas de cobrança, incluindo encaminhamento ao SERASA.`,
          `Olá, tudo bem?\nAqui é Yasmin, da Escola Técnica Adélia.\nSua parcela permanece em atraso e não recebemos posicionamento. Pague agora para manter sua matrícula ou cancele pela plataforma se não quiser continuar.\nVocê já investiu tempo e esforço até aqui — não deixe que essa pendência atrapalhe seu futuro profissional. O curso técnico pode fazer toda a diferença.\n\nSem pagamento, encaminharemos o débito ao SERASA.`,
    ];

    const idx = Number(s.mensagensEnviadas ?? 0);
    const message = messages[Math.min(idx, messages.length - 1)];
    return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
  }

  // Open WhatsApp and increment mensagensEnviadas in Firestore and local state
  async function handleWhatsAppClick(e: React.MouseEvent, s: Student) {
    e.preventDefault();
    const url = buildWhatsAppLink(s);
    // open in new tab
    try {
      window.open(url, "_blank");
    } catch (err) {
      // ignore if popup blocked
    }

    // increment counter locally and in Firestore
    const current = Number(s.mensagensEnviadas ?? 0);
    const next = current + 1;
    const nowIso = new Date().toISOString();
    if (s.id) {
      try {
        // use return value from updateStudent to keep local state in sync with Firestore
        const updated = await updateStudent(s.id, { mensagensEnviadas: next, dataUltimaMensagem: nowIso } as any);
        if (updated) {
          console.info("Aluno atualizado (whatsapp):", updated);
          setStudents((p) => p.map((it) => (it.id === s.id ? (updated as Student) : it)));
        } else {
          setStudents((p) => p.map((it) => (it.id === s.id ? { ...it, mensagensEnviadas: next, dataUltimaMensagem: nowIso } : it)));
        }
      } catch (err) {
        console.error("Erro atualizando contador de mensagens:", err);
      }
    }
  }

  // Ligação: preenche nomeLigacao com o nome do usuário atual, vindo da coleção approved_users
  async function handleLigacaoClick(e: React.MouseEvent, s: Student) {
    e.preventDefault();
    try {
      const userEmail = auth.currentUser?.email;
      if (!userEmail) {
        alert("Usuário não autenticado");
        return;
      }

      const id = userEmail.toLowerCase().replace(/\./g, ",");
      const d = await getDoc(doc(db, "approved_users", id));
      if (!d.exists()) {
        alert("Registro do usuário não encontrado em 'approved_users'.");
        return;
      }

      const data = d.data() as any;
      // aceitar campos name / Name / nome
      const callerName = data?.name ?? data?.Name ?? data?.nome ?? data?.Nome;
      if (!callerName) {
        alert("Campo 'name' não encontrado no documento do usuário aprovado.");
        return;
      }

      // atualizar student — gravar também a data da ligação e usar o retorno para manter o estado local em sincronia
      if (s.id) {
        const nowIso = new Date().toISOString();
        const payload: any = { nomeLigacao: callerName, dataUltimaLigacao: nowIso };
        const updated = await updateStudent(s.id, payload);
        if (updated) {
          console.info("Aluno atualizado (nomeLigacao + dataUltimaLigacao):", updated);
          setStudents((p) => p.map((it) => (it.id === s.id ? (updated as Student) : it)));
        } else {
          // fallback: update local state optimistically
          setStudents((p) => p.map((it) => (it.id === s.id ? { ...it, ...payload } : it)));
        }
      }
    } catch (err) {
      console.error("Erro ao preencher nome da ligação:", err);
      alert("Erro ao preencher nome da ligação. Veja console para detalhes.");
    }
  }

  return (
  <section className="w-full">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between mb-6">
        <div>
          <h2 className="text-2xl font-semibold">Alunos</h2>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 w-full sm:w-auto">
          <label className="w-full sm:w-72">
            <span className="block text-sm font-semibold mb-1">Buscar aluno</span>
            <input
              list="student-search-options"
              className="w-full border p-2 rounded"
              placeholder="Digite o nome do aluno"
              value={searchName}
              onChange={(e) => handleSearchNameChange(e.target.value)}
            />
            <datalist id="student-search-options">
              {searchMatches.map((student) => {
                const optionValue = student.nomeAluno ?? "";
                if (!optionValue) return null;
                const optionLabel = student.contrato ? `${optionValue} — Contrato ${student.contrato}` : optionValue;
                return <option key={getStudentSearchKey(student)} value={optionValue} label={optionLabel} />;
              })}
            </datalist>
          </label>
          <button className="btn-primary w-full sm:w-auto" onClick={() => { resetForm(); setShowForm(true); }}>
            Cadastrar inadimplência manualmente
          </button>
        </div>
      </div>

      {searchName.trim() && searchMatches.length === 0 && (
        <div className="text-xs text-muted mb-4">Nenhum aluno encontrado para "{searchName}".</div>
      )}

      {showForm && (
        <div className="modal-overlay" role="dialog" aria-modal="true">
          <div className="modal">
            <div className="modal-header">
              <div>
                <h3 className="text-lg font-semibold">Cadastrar Inadimplência</h3>
                <div className="text-sm text-muted">Preencha os dados do aluno</div>
              </div>
              <div>
                <button className="modal-close" onClick={() => setShowForm(false)} aria-label="Fechar">✕</button>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-3 mb-0">
              <div className="flex gap-2">
                <label className="flex-1">
                  <div className="text-sm">Contrato</div>
                  <input type="number" className="w-full border p-2 rounded" value={form.contrato}
                    onChange={(e) => setForm((f) => ({ ...f, contrato: e.target.value === "" ? "" : Number(e.target.value) }))}
                    required min={1} />
                </label>

                <label className="flex-1">
                  <div className="text-sm">Data Matrícula</div>
                  <input type="date" className="w-full border p-2 rounded" value={form.dataMatricula}
                    onChange={(e) => setForm((f) => ({ ...f, dataMatricula: e.target.value }))} required />
                </label>
              </div>

              <label>
                <div className="text-sm">Nome do Aluno</div>
                <input className="w-full border p-2 rounded" value={form.nomeAluno}
                  onChange={(e) => setForm((f) => ({ ...f, nomeAluno: e.target.value }))} required />
              </label>

              <div className="flex gap-2">
                <label className="flex-1">
                  <div className="text-sm">Telefone (ex: (15) 99161-5085)</div>
                  <input className="w-full border p-2 rounded" value={form.telefoneAluno}
                    onChange={(e) => setForm((f) => ({ ...f, telefoneAluno: e.target.value }))}
                    placeholder="(15) 99161-5085" pattern="\(\d{2}\) \d{5}-\d{4}" />
                </label>

                <label>
                  <div className="text-sm">Parcelas Inadimplente</div>
                  <input type="number" className="w-40 border p-2 rounded" value={form.parcelasInadimplente}
                    onChange={(e) => setForm((f) => ({ ...f, parcelasInadimplente: e.target.value === "" ? "" : Number(e.target.value) }))}
                    min={0} />
                </label>

                <label>
                  <div className="text-sm">Mensagens Enviadas</div>
                  <input type="number" className="w-40 border p-2 rounded" value={form.mensagensEnviadas}
                    onChange={(e) => setForm((f) => ({ ...f, mensagensEnviadas: e.target.value === "" ? "" : Number(e.target.value) }))}
                    min={0} />
                </label>
              </div>

              <div className="flex gap-2">
                <button type="submit" className="btn-primary">{editingId ? "Salvar" : "Adicionar"}</button>
                <button type="button" className="bg-gray-200 px-4 py-2 rounded" onClick={() => resetForm()}>Limpar</button>
                <button type="button" className="bg-gray-100 px-4 py-2 rounded" onClick={() => { resetForm(); setShowForm(false); }}>Cancelar</button>
                <button type="button" className="bg-gray-100 px-4 py-2 rounded" onClick={() => load()}>Atualizar Lista</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showObsModal && selectedStudent && (
        <div className="modal-overlay" role="dialog" aria-modal="true">
          <div className="modal max-w-2xl">
            <div className="modal-header">
              <div>
                <h3 className="text-lg font-semibold">Observações — {selectedStudent.nomeAluno}</h3>
                <div className="text-sm text-muted">Registros de observações para este aluno</div>
              </div>
              <div>
                <button className="modal-close" onClick={() => { setShowObsModal(false); setSelectedStudent(null); }} aria-label="Fechar">✕</button>
              </div>
            </div>

            <div className="p-4">
              <form onSubmit={handleAddObservation} className="mb-4">
                <label className="block mb-2">
                  <div className="text-sm">Nova observação</div>
                  <textarea className="w-full border p-2 rounded" value={obsText} onChange={(e) => setObsText(e.target.value)} rows={3} />
                </label>
                <div className="flex gap-2">
                  <button type="submit" className="btn-primary">Adicionar observação</button>
                  <button type="button" className="bg-gray-100 px-4 py-2 rounded" onClick={() => { setObsText(""); }}>Limpar</button>
                </div>
              </form>

              <div>
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold mb-2">Histórico de observações ({filteredObservations.length})</h4>
                  <div className="flex gap-2 items-center">
                    <input className="border p-1 rounded text-sm" placeholder="Filtrar histórico" value={obsFilterText} onChange={(e) => setObsFilterText(e.target.value)} />
                    <button className="text-sm text-blue-600" onClick={() => setObsFilterText("")}>Limpar</button>
                  </div>
                </div>
                {filteredObservations.length === 0 ? (
                  <div className="text-sm text-muted">Nenhuma observação registrada.</div>
                ) : (
                  <ul className="space-y-3">
                    {filteredObservations.map((o) => (
                      <li key={o.id} className="border p-3 rounded">
                        <div className="flex justify-between items-start">
                          <div>
                            <div className="text-sm text-muted">{new Date(o.createdAt).toLocaleString()}</div>
                          </div>
                          <div className="flex gap-2">
                            {obsEditingId === o.id ? (
                              <>
                                <button className="bg-green-600 text-white px-3 py-1 rounded" onClick={(e) => saveEditObservation(e)}>Salvar</button>
                                <button className="bg-gray-200 px-3 py-1 rounded" onClick={() => { setObsEditingId(null); setObsEditText(""); }}>Cancelar</button>
                              </>
                            ) : (
                              <>
                                <button className="text-blue-600" onClick={() => startEditObservation(o)}>Editar</button>
                                <button className="text-red-600" onClick={() => handleDeleteObservation(o.id)}>Excluir</button>
                              </>
                            )}
                          </div>
                        </div>
                        <div className="mt-2">
                          {obsEditingId === o.id ? (
                            <textarea className="w-full border p-2 rounded" value={obsEditText} onChange={(e) => setObsEditText(e.target.value)} rows={3} />
                          ) : (
                            <div>{o.text}</div>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="mb-6">
        <label className="text-sm block mb-2">Importar planilha (XLSX / CSV)</label>
        <div className="flex items-center gap-2">
          <input type="file" accept=".xlsx,.xls,.csv" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFileImport(f); e.currentTarget.value = ""; }} className="input" />
          
        </div>

        {importing && <div className="text-sm text-primary mt-2">Importando... aguarde</div>}
        {importResult && (
          <div className="mt-2 text-sm">
            <div>Importados: {importResult.imported}</div>
            <div>Atualizados: {importResult.updated}</div>
            <div>Pulados: {importResult.skipped}</div>
            <div>Excluídos: {importResult.deleted ?? 0}</div>
            {importResult.errors.length > 0 && (
              <details className="mt-1 text-red-600">
                <summary>Erros ({importResult.errors.length})</summary>
                <ul className="list-disc pl-5">
                  {importResult.errors.map((err, i) => (<li key={i}>{err}</li>))}
                </ul>
              </details>
            )}
          </div>
        )}
      </div>
      <div className="mb-3">
        <h3 className="text-xl font-semibold">Alunos Cadastrados ({tableRows.length}/{filteredStudents.length})</h3>
        <div className="text-sm text-muted">
          Última importação da planilha: {lastImportDate ? formatDateTime(lastImportDate) : "Nenhum registro"}
        </div>
      </div>

      {loading ? (
        <p>Carregando...</p>
      ) : (
  <div style={{ width: "100%", maxWidth: "100%" }}>
          {/* DataGrid with built-in filters/toolbar */}
          <DataGrid
            rows={tableRows.map((s) => ({ ...s, id: getStudentSearchKey(s) || s.id || s.contrato || s.nomeAluno, observacaoText: lastObservations[s.id ?? ""] ?? "-" }))}
            sx={{
              // allow cells to wrap and avoid horizontal internal scrollbar when possible
              '& .MuiDataGrid-cell': { whiteSpace: 'normal', wordBreak: 'break-word', lineHeight: '1.2' },
              '& .MuiDataGrid-columnHeader': { whiteSpace: 'normal' },
              '& .MuiDataGrid-virtualScroller': { overflowX: 'visible !important' },
            }}
            autoHeight
            columns={[
              // { field: "contrato", headerName: "Contrato", flex: 0.6, minWidth: 80 },
              // { field: "dataMatricula", headerName: "Data Matrícula", flex: 1, minWidth: 120 },
              {
                field: "nomeAluno",
                headerName: "Nome",
                flex: 2,
                minWidth: 180,
                renderCell: (params: any) => {
                  const row = params?.row as Student | undefined;
                  return (
                    <button
                      type="button"
                      className="text-left underline text-blue-700 student-name"
                      onClick={() => row && openObservations(row)}
                      style={{ border: 'none', background: 'transparent', padding: 0, cursor: 'pointer' }}
                    >
                      {params.value}
                    </button>
                  );
                },
              },
              { field: "telefoneAluno", headerName: "Telefone", flex: 1, minWidth: 120 },
              { field: "parcelasInadimplente", headerName: "Parcelas", flex: 0.8, minWidth: 80, type: "number" },
              {
                field: "contato",
                headerName: "Contato",
                // slightly wider so the buttons have more room without changing overall layout much
                flex: 1.6,
                minWidth: 200,
                sortable: false,
                filterable: false,
                renderCell: (params: any) => {
                  const row = params?.row as Student | undefined;
                  return (
                    <div style={{ display: "flex", gap: 8 }}>
                      <Button variant="contained" size="small" onClick={(e: any) => row && handleWhatsAppClick(e, row)}>
                        WhatsApp
                      </Button>
                      <Button variant="outlined" size="small" onClick={(e: any) => row && handleLigacaoClick(e, row)}>
                        Ligação
                      </Button>
                    </div>
                  );
                },
              },
              {
                field: "observacao",
                headerName: "Observação",
                flex: 1.6,
                minWidth: 200,
                renderCell: (params: any) => {
                  const row = params?.row || {};
                  const v = row.observacaoText ?? (lastObservations[row.id ?? ""] ?? "-");
                  return <div style={{ whiteSpace: 'normal' }}>{v}</div>;
                },
              },
              {
                field: "mensagensEnviadas",
                headerName: "Nº Mensagens",
                flex: 0.9,
                minWidth: 100,
                type: "number",
              },
              {
                field: "dataUltimaMensagem",
                headerName: "Data última mensagem",
                flex: 1.2,
                minWidth: 160,
                renderCell: (params: any) => <div>{formatDateTime(params?.row?.dataUltimaMensagem)}</div>,
              },
              {
                field: "nomeLigacao",
                headerName: "Nome ligação",
                flex: 1,
                minWidth: 75,
                renderCell: (params: any) => {
                  const row = params?.row || {};
                  const v = row.nomeLigacao ?? "-";
                  return <div style={{ whiteSpace: 'normal' }}>{v}</div>;
                },
              },
              {
                field: "dataUltimaLigacao",
                headerName: "Data última ligação",
                flex: 1.2,
                minWidth: 160,
                renderCell: (params: any) => <div>{formatDateTime(params?.row?.dataUltimaLigacao)}</div>,
              },
              // {
              //   field: "data_importacao_planilha",
              //   headerName: "Data importação planilha",
              //   flex: 1.2,
              //   minWidth: 180,
              //   renderCell: (params: any) => <div>{formatDateTime(params?.row?.data_importacao_planilha)}</div>,
              // },
              {
                field: "acoes",
                headerName: "Ações",
                // slightly larger so the Edit/Excluir buttons have a bit more room
                flex: 1.4,
                minWidth: 180,
                sortable: false,
                filterable: false,
                renderCell: (params: any) => {
                  const row = params?.row as Student | undefined;
                  return (
                    <div className="flex gap-3">
                      <Button size="small" variant="outlined" style={{ marginRight: 12 }} onClick={() => { if (row) { startEdit(row); setShowForm(true); } }}>Editar</Button>
                      <Button size="small" color="error" variant="contained" onClick={() => row && handleDelete(row.id)}>Excluir</Button>
                    </div>
                  );
                },
              },
            ]}
            pageSizeOptions={[10, 25, 50]}
            initialState={{ pagination: { paginationModel: { pageSize: 10, page: 0 } } }}
            slots={{ toolbar: GridToolbar }}
            disableRowSelectionOnClick
          />
        </div>
      )}
    </section>
  );
}
