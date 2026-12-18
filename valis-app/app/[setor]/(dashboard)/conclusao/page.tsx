"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  HiOutlinePlus,
  HiOutlineMagnifyingGlass,
  HiOutlineCheckCircle,
  HiOutlineXCircle,
  HiOutlinePencilSquare,
  HiOutlineTrash,
  HiOutlineDocumentCheck,
  HiOutlineExclamationTriangle,
} from "react-icons/hi2";
import s from "@/styles/shared.module.css";
import { ApiError, apiGet, apiSend, mensagemErro } from "@/lib/api";
import { useList } from "@/lib/use-list";
import { useCatalogos } from "@/lib/use-catalogos";
import { dateInput, formatDate, numeroOuTexto, opcoesAnalito, rotuloStatus, textoValor } from "@/lib/format";
import { classeSituacao } from "@/lib/badges";
import { confirmar, notificar } from "@/lib/notificar";
import { useRota } from "@/components/SetorProvider/SetorProvider";
import Pager from "@/components/Pager";
import CatalogSelect from "@/components/CatalogSelect";
import ModalCabecalho from "@/components/ModalCabecalho";
import { VALORES_CONCORDANCIA, type ControleValidacao, type ValidacaoDetalhe } from "@/lib/types";

interface ResultadoForm {
  valorReferencia: string;
  erroPermitido: string;
  valorObtido: string;
}

interface FormControle {
  data: string;
  equipamentoId: string;
  analitoId: string;
  analitoNome: string;
  erroTotalPermitido: string;
  observacoes: string;
  resultados: [ResultadoForm, ResultadoForm, ResultadoForm];
}

function resultadoVazio(): ResultadoForm {
  return { valorReferencia: "", erroPermitido: "", valorObtido: "" };
}

function formVazio(): FormControle {
  return {
    data: "",
    equipamentoId: "",
    analitoId: "",
    analitoNome: "",
    erroTotalPermitido: "",
    observacoes: "",
    resultados: [resultadoVazio(), resultadoVazio(), resultadoVazio()],
  };
}

function doRegistro(item: ControleValidacao): FormControle {
  return {
    data: dateInput(item.data),
    equipamentoId: item.equipamentoId,
    analitoId: item.analitoId ?? "",
    analitoNome: item.analito ?? "",
    erroTotalPermitido: textoValor(item.erroTotalPermitido),
    observacoes: item.observacoes ?? "",
    resultados: [1, 2, 3].map((ordem) => {
      const resultado = item.resultados.find((atual) => atual.ordem === ordem);
      return {
        valorReferencia: textoValor(resultado?.valorReferencia),
        erroPermitido: textoValor(resultado?.erroPermitido),
        valorObtido: textoValor(resultado?.valorObtido),
      };
    }) as FormControle["resultados"],
  };
}

function ValorConcordancia({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (valor: string) => void }) {
  return (
    <div className={s.formGroup}>
      <label className={s.formLabel} htmlFor={id}>{label}</label>
      <select id={id} className={s.formSelect} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Selecione...</option>
        {VALORES_CONCORDANCIA.map((valor) => <option key={valor} value={valor}>{valor}</option>)}
      </select>
    </div>
  );
}

export default function ConclusaoPage() {
  const rota = useRota();
  const list = useList<ControleValidacao>("/controles-validacao");
  const catalogos = useCatalogos(["equipamentos", "analitos"]);
  const [form, setForm] = useState<FormControle>(formVazio);
  const [editId, setEditId] = useState<string | null>(null);
  // Controle criado por uma validação: equipamento e exclusão seguem a validação (a API responde 409).
  const [validacaoId, setValidacaoId] = useState<string | null>(null);
  const [codigo, setCodigo] = useState("");
  const [aberto, setAberto] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [situacaoValidacao, setSituacaoValidacao] = useState<Record<string, { situacao: string; comOS: boolean }>>({});
  // Validação com O.S aceita apenas o resultado 1.
  const comOS = Boolean(validacaoId && situacaoValidacao[validacaoId]?.comOS);
  const analitoEscolhido = catalogos.analitos.find((item) => item.id === form.analitoId);
  // Analito de concordância clínica: resultado Reagente / Não Reagente, sem erro permitido.
  // Antes do catálogo carregar, deduz pelo resultado já gravado.
  const concordancia = analitoEscolhido
    ? Boolean(analitoEscolhido.concordanciaClinica)
    : (VALORES_CONCORDANCIA as readonly string[]).includes(form.resultados[0].valorReferencia);

  // A listagem de controles não traz a situação nem a O.S da validação vinculada; elas só vêm no detalhe da validação.
  useEffect(() => {
    const ids = [...new Set(list.items.flatMap((item) => (item.validacaoId ? [item.validacaoId] : [])))];
    if (ids.length === 0) return;
    const controller = new AbortController();
    Promise.all(
      ids.map((id) =>
        apiGet<ValidacaoDetalhe>(`/validacoes/${id}`, undefined, controller.signal)
          .then((res) => [id, { situacao: res.data.situacao as string, comOS: Boolean(res.data.comOS) }] as const)
          .catch(() => [id, { situacao: "", comOS: false }] as const),
      ),
    ).then((pares) => {
      if (!controller.signal.aborted) setSituacaoValidacao((atual) => ({ ...atual, ...Object.fromEntries(pares) }));
    });
    return () => controller.abort();
  }, [list.items]);

  function atualizarResultado(indice: number, campo: keyof ResultadoForm, valor: string) {
    const resultados = form.resultados.map((item, i) => (i === indice ? { ...item, [campo]: valor } : item)) as FormControle["resultados"];
    setForm({ ...form, resultados });
  }

  function abrirNovo() {
    setEditId(null);
    setValidacaoId(null);
    setCodigo("");
    setForm(formVazio());
    setAberto(true);
  }

  async function abrirEdicao(id: string) {
    try {
      const res = await apiGet<ControleValidacao>(`/controles-validacao/${id}`);
      setEditId(res.data.id);
      setValidacaoId(res.data.validacaoId ?? null);
      setCodigo(res.data.codigo);
      setForm(doRegistro(res.data));
      setAberto(true);
    } catch (erroCapturado) {
      notificar.erro(mensagemErro(erroCapturado));
    }
  }

  function payload() {
    return {
      data: form.data,
      ...(validacaoId ? {} : { equipamentoId: form.equipamentoId }),
      analitoId: form.analitoId,
      ...(editId || form.observacoes.trim() ? { observacoes: form.observacoes.trim() } : {}),
      resultados: form.resultados
        .map((resultado, indice) => ({
          ordem: (indice + 1) as 1 | 2 | 3,
          valorReferencia: numeroOuTexto(resultado.valorReferencia),
          ...(concordancia ? {} : { erroPermitido: numeroOuTexto(resultado.erroPermitido) }),
          valorObtido: numeroOuTexto(resultado.valorObtido),
        }))
        .filter((_, indice) => {
          if (comOS && indice > 0) return false;
          const r = form.resultados[indice];
          return r.valorReferencia.trim() && (concordancia || r.erroPermitido.trim()) && r.valorObtido.trim();
        }),
    };
  }

  async function salvar(e: FormEvent) {
    e.preventDefault();
    if (!form.data || !form.equipamentoId || !form.analitoId) {
      notificar.erro("Preencha data, equipamento e analito.");
      return;
    }
    const r1 = form.resultados[0];
    if (!r1.valorReferencia.trim() || (!concordancia && !r1.erroPermitido.trim()) || !r1.valorObtido.trim()) {
      notificar.erro(concordancia
        ? "Preencha o primeiro resultado (valor de referência e valor obtido)."
        : "Preencha o primeiro resultado (valor de referência, erro permitido e valor obtido).");
      return;
    }
    setSalvando(true);
    try {
      if (editId) {
        await apiSend("PATCH", `/controles-validacao/${editId}`, payload());
      } else {
        await apiSend("POST", "/controles-validacao", payload());
      }
      notificar.sucesso(editId ? "Controle de validação atualizado." : "Controle de validação cadastrado.");
      setAberto(false);
      list.reload();
    } catch (erroCapturado) {
      notificar.erro(mensagemErro(erroCapturado));
      // A validação vinculada foi aprovada enquanto a tela estava aberta: a edição não tem mais como ser salva.
      if (editId && erroCapturado instanceof ApiError && erroCapturado.status === 409) {
        setAberto(false);
        list.reload();
      }
    } finally {
      setSalvando(false);
    }
  }

  async function excluir(id: string) {
    if (!(await confirmar("Excluir este controle de validação?"))) return;
    try {
      await apiSend("DELETE", `/controles-validacao/${id}`);
      notificar.sucesso("Controle de validação excluído.");
      list.reload();
    } catch (erroCapturado) {
      notificar.erro(mensagemErro(erroCapturado));
    }
  }

  return (
    <div className={s.page}>
      <div className={s.header}>
        <div className={s.headerLeft}>
          <h1>Controle de Validação</h1>
          <p>Registre e monitore os controles de validação por resultado</p>
        </div>
        <div className={s.headerActions}>
          <button type="button" className={s.btnPrimary} onClick={abrirNovo}>
            <HiOutlinePlus /> Novo Controle
          </button>
        </div>
      </div>

      <div className={s.card}>
        <div className={s.searchBar}>
          <HiOutlineMagnifyingGlass className={s.searchIcon} />
          <input placeholder="Pesquisar por ID, analito, equipamento..." value={list.q} onChange={(e) => list.setQ(e.target.value)} />
        </div>

        {list.loading && (
          <div className={s.emptyState}>
            <div className={s.emptyText}>Carregando...</div>
          </div>
        )}

        {!list.loading && list.items.length === 0 && (
          <div className={s.emptyState}>
            <div className={s.emptyTitle}>Nenhum controle encontrado</div>
            <div className={s.emptyText}>Ainda não há controles de validação cadastrados.</div>
          </div>
        )}

        {!list.loading && list.items.map((c) => (
          <div key={c.id} className={s.card} style={{ marginBottom: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16, gap: 12 }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: 15 }}>{c.codigo} — {c.analito}</div>
                <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 2 }}>
                  {c.equipamento}
                  {c.erroTotalPermitido ? ` · Erro total ${c.erroTotalPermitido}` : ""} · {formatDate(c.data)} · por {c.criadoPor}
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span className={classeSituacao(c.status)}>{c.status}</span>
                {!(c.validacaoId && situacaoValidacao[c.validacaoId]?.situacao === "Aprovado") && (
                  <button type="button" className={s.iconBtn} title="Editar" onClick={() => abrirEdicao(c.id)}><HiOutlinePencilSquare /></button>
                )}
                {c.validacaoId ? (
                  <Link href={rota(`/validacao?id=${encodeURIComponent(c.validacaoId)}`)} style={{ fontSize: 12, fontWeight: 600, color: "var(--accent-blue)" }}>
                    Ver validação
                  </Link>
                ) : (
                  <button type="button" className={s.iconBtn} title="Excluir" onClick={() => excluir(c.id)}><HiOutlineTrash /></button>
                )}
              </div>
            </div>

            <div className={s.tableWrapper}>
              <table className={s.table}>
                <thead>
                  <tr>
                    <th>Resultado</th>
                    <th>Referência</th>
                    <th>Erro Perm.</th>
                    <th>Valor Obtido</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {[...c.resultados].sort((a, b) => a.ordem - b.ordem).map((n) => (
                    <tr key={n.ordem}>
                      <td style={{ fontWeight: 500 }}>Resultado {n.ordem}</td>
                      <td>{textoValor(n.valorReferencia)}</td>
                      <td>{textoValor(n.erroPermitido) || "—"}</td>
                      <td style={{ fontWeight: 600 }}>{textoValor(n.valorObtido)}</td>
                      <td>
                        {n.status ? (
                          <span className={classeSituacao(n.status)} style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                            {n.status === "aprovado" ? <HiOutlineCheckCircle /> : <HiOutlineXCircle />}
                            {rotuloStatus(n.status)}
                          </span>
                        ) : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {c.observacoes && (
              <div style={{ marginTop: 12, fontSize: 12, color: "var(--accent-yellow)", fontWeight: 500, display: "flex", alignItems: "center", gap: 6 }}>
                <HiOutlineExclamationTriangle size={14} /> {c.observacoes}
              </div>
            )}
          </div>
        ))}
        <Pager page={list.page} pageSize={list.pageSize} total={list.total} onPage={list.setPage} />
      </div>

      {aberto && (
        <div className={s.modalOverlay} onClick={() => setAberto(false)}>
          <div className={s.modal} onClick={(e) => e.stopPropagation()}>
            <ModalCabecalho titulo={editId ? `Editar ${codigo}` : "Novo Controle de Validação"} onFechar={() => setAberto(false)}>
              <button type="submit" form="form-controle" className={s.btnPrimary} disabled={salvando}><HiOutlineDocumentCheck />{salvando ? "Salvando..." : "Salvar Controle"}</button>
            </ModalCabecalho>
            <form id="form-controle" onSubmit={salvar}>
              <div className={s.formGrid}>
                <div className={s.formGroup}>
                  <label className={s.formLabel}>Data</label>
                  <input className={s.formInput} type="date" value={form.data} onChange={(e) => setForm({ ...form, data: e.target.value })} />
                </div>
                <CatalogSelect
                  label="Equipamento"
                  value={form.equipamentoId}
                  onChange={(equipamentoId) => setForm({ ...form, equipamentoId })}
                  items={catalogos.equipamentos}
                  disabled={Boolean(validacaoId)}
                  title={validacaoId ? "O equipamento segue o da validação. Altere pela validação." : undefined}
                />
                <CatalogSelect
                  label="Analito"
                  value={form.analitoId}
                  onChange={(analitoId) => {
                    const analito = catalogos.analitos.find((item) => item.id === analitoId);
                    const novoConcordancia = Boolean(analito?.concordanciaClinica);
                    const erro = novoConcordancia ? "" : textoValor(analito?.erroTotalPermitido);
                    // Trocar entre concordância clínica e quantitativo muda o tipo dos valores: os resultados recomeçam.
                    const resultados = novoConcordancia === concordancia
                      ? form.resultados.map((resultado) => ({ ...resultado, erroPermitido: erro }))
                      : form.resultados.map(() => ({ ...resultadoVazio(), erroPermitido: erro }));
                    setForm({
                      ...form,
                      analitoId,
                      analitoNome: analito?.nome ?? "",
                      erroTotalPermitido: erro,
                      resultados: resultados as FormControle["resultados"],
                    });
                  }}
                  items={opcoesAnalito(catalogos.analitos, { id: form.analitoId, nome: form.analitoNome, erroTotalPermitido: form.erroTotalPermitido })}
                />
              </div>

              {form.resultados.slice(0, comOS ? 1 : 3).map((resultado, indice) => (
                <div key={`resultado-${indice}`}>
                  <h3 style={{ fontSize: 13, fontWeight: 600, margin: "20px 0 12px", color: "var(--text-secondary)" }}>Resultado {indice + 1}</h3>
                  <div className={s.formGrid}>
                    {concordancia ? (
                      <>
                        <ValorConcordancia id={`referencia-${indice}`} label="Valor de Referência" value={resultado.valorReferencia} onChange={(valor) => atualizarResultado(indice, "valorReferencia", valor)} />
                        <ValorConcordancia id={`obtido-${indice}`} label="Valor Obtido" value={resultado.valorObtido} onChange={(valor) => atualizarResultado(indice, "valorObtido", valor)} />
                      </>
                    ) : (
                      <>
                        <div className={s.formGroup}><label className={s.formLabel}>Valor de Referência</label><input className={s.formInput} placeholder="Valor" value={resultado.valorReferencia} onChange={(e) => atualizarResultado(indice, "valorReferencia", e.target.value)} /></div>
                        <div className={s.formGroup}><label className={s.formLabel}>Erro Permitido</label><input className={s.formInput} value={resultado.erroPermitido} readOnly placeholder="Vem do erro total" /></div>
                        <div className={s.formGroup}><label className={s.formLabel}>Valor Obtido</label><input className={s.formInput} placeholder="Resultado" value={resultado.valorObtido} onChange={(e) => atualizarResultado(indice, "valorObtido", e.target.value)} /></div>
                      </>
                    )}
                  </div>
                </div>
              ))}

              <div className={s.formGroup} style={{ marginTop: 20 }}>
                <label className={s.formLabel}>Observações</label>
                <textarea className={s.formTextarea} placeholder="Observações..." value={form.observacoes} onChange={(e) => setForm({ ...form, observacoes: e.target.value })} />
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
