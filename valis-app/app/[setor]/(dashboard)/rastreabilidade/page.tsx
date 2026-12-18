"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  HiOutlinePlus,
  HiOutlineMagnifyingGlass,
  HiOutlinePencilSquare,
  HiOutlineTrash,
  HiOutlineDocumentCheck,
  HiOutlineEye,
  HiOutlineCheck,
  HiOutlineBookOpen,
  HiOutlineBeaker,
} from "react-icons/hi2";
import s from "@/styles/shared.module.css";
import { apiGet, apiSend, mensagemErro } from "@/lib/api";
import { useList } from "@/lib/use-list";
import { useCatalogos } from "@/lib/use-catalogos";
import { cargoLabel, exibirErroTotal, fabricanteDoEquipamento, formatDate, situacaoLote } from "@/lib/format";
import { classeSituacao } from "@/lib/badges";
import { confirmar, notificar } from "@/lib/notificar";
import Pager from "@/components/Pager";
import CatalogSelect from "@/components/CatalogSelect";
import MenuAcoes, { type AcaoMenu } from "@/components/MenuAcoes";
import ModalCabecalho from "@/components/ModalCabecalho";
import { useAuth } from "@/components/AuthProvider/AuthProvider";
import { useRota } from "@/components/SetorProvider/SetorProvider";
import { cargoDe } from "@/lib/acesso";
import { TIPOS_MATERIAL, type RastreabilidadeDetalhe, type RastreabilidadeGrupo, type RastreabilidadeLista, type RastreabilidadeNoGrupo, type TipoMaterial } from "@/lib/types";

function rotulo(valor: unknown) {
  if (typeof valor === "string" || typeof valor === "number") return String(valor);
  if (valor && typeof valor === "object" && "nome" in valor) {
    const nome = (valor as { nome?: unknown }).nome;
    if (typeof nome === "string") return nome;
  }
  return "";
}

function lotesDoRegistro(valor: unknown): RastreabilidadeNoGrupo["lotes"] {
  if (!Array.isArray(valor)) return [];
  return valor.flatMap((lote) => {
    if (!lote || typeof lote !== "object") return [];
    const item = lote as Record<string, unknown>;
    return [{
      equipamento: rotulo(item.equipamento),
      numero: rotulo(item.numero) || "—",
      abertura: typeof item.abertura === "string" ? item.abertura : "",
      validade: typeof item.validade === "string" ? item.validade : "",
      fechamento: typeof item.fechamento === "string" ? item.fechamento : null,
    }];
  });
}

function ehGrupo(item: RastreabilidadeGrupo | RastreabilidadeLista): item is RastreabilidadeGrupo {
  return "rastreabilidades" in item && Array.isArray(item.rastreabilidades);
}

function acoesDoRegistro(
  podeValidar: boolean,
  acoes: {
    validar: () => void;
    detalhe: () => void;
    editar: () => void;
    excluir: () => void;
    finalizar: () => void;
    abertura: () => void;
  },
): AcaoMenu[] {
  return [
    ...(podeValidar ? [{ rotulo: "Validar", icone: <HiOutlineBeaker />, onClick: acoes.validar }] : []),
    { rotulo: "Ver detalhes", icone: <HiOutlineEye />, onClick: acoes.detalhe },
    { rotulo: "Editar", icone: <HiOutlinePencilSquare />, onClick: acoes.editar },
    { rotulo: "Finalizar", icone: <HiOutlineCheck />, onClick: acoes.finalizar },
    { rotulo: "Abertura", icone: <HiOutlineBookOpen />, onClick: acoes.abertura },
    { rotulo: "Excluir", icone: <HiOutlineTrash />, onClick: acoes.excluir, perigo: true },
  ];
}

function GrupoAnalito({
  grupo,
  erro,
  podeValidar,
  onValidar,
  onDetalhe,
  onEditar,
  onExcluir,
  onFinalizar,
  onAbertura,
}: {
  grupo: RastreabilidadeGrupo;
  erro: string;
  podeValidar: boolean;
  onValidar: (id: string) => void;
  onDetalhe: (id: string) => void;
  onEditar: (id: string) => void;
  onExcluir: (id: string) => void;
  onFinalizar: (item: RastreabilidadeNoGrupo) => void;
  onAbertura: (item: RastreabilidadeNoGrupo) => void;
}) {
  return (
    <>
      <tr className={s.groupRow}>
        <td colSpan={8}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <span className={s.badgeGreen}>{rotulo(grupo.analito) || "Sem analito"}</span>
            {erro ? <span style={{ fontSize: 12, color: "var(--text-secondary)" }}>Erro total {erro}</span> : null}
          </div>
        </td>
      </tr>
      {(grupo.rastreabilidades ?? []).map((r) => {
        const lotes = lotesDoRegistro(r.lotes);
        return (
        <tr
          key={r.id}
          onClick={podeValidar ? () => onValidar(r.id) : undefined}
          style={podeValidar ? { cursor: "pointer" } : undefined}
          title={podeValidar ? "Abrir validação" : undefined}
        >
          <td style={{ fontWeight: 600 }}>{rotulo(r.codigo)}</td>
          <td>{rotulo(r.nto)}</td>
          <td>{rotulo(r.setor)}</td>
          <td>{rotulo(r.tipoMaterial)}</td>
          <td>{rotulo(r.fabricante)}</td>
          <td>
            <div style={{ fontWeight: 600 }}>{rotulo(r.numero) || lotes[0]?.numero || "—"}</div>
            <div>{formatDate(r.validade || lotes[0]?.validade)}</div>
          </td>
          <td>
            {lotes.length === 0 && "—"}
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {lotes.map((lote) => {
                const situacao = situacaoLote(lote);
                return (
                  <div key={`${r.id}-${lote.equipamento}-${lote.abertura}`}>
                    <span style={{ fontWeight: 600 }}>{lote.equipamento || "—"}</span>
                    {" · "}
                    {formatDate(lote.abertura)}
                    {" "}
                    <span className={classeSituacao(situacao)}>{situacao}</span>
                  </div>
                );
              })}
            </div>
          </td>
          <td onClick={(e) => e.stopPropagation()}>
            <MenuAcoes
              acoes={acoesDoRegistro(podeValidar, {
                validar: () => onValidar(r.id),
                detalhe: () => onDetalhe(r.id),
                editar: () => onEditar(r.id),
                excluir: () => onExcluir(r.id),
                finalizar: () => onFinalizar(r),
                abertura: () => onAbertura(r),
              })}
            />
          </td>
        </tr>
        );
      })}
    </>
  );
}

const MAX_ABERTURAS = 3;

const formVazio = {
  ntoId: "",
  equipamentoId: "",
  tipoMaterial: "" as TipoMaterial | "",
  fabricanteId: "",
  analitoId: "",
  numero: "",
  validade: "",
  abertura: "",
  responsavelAbertura: "",
};

export default function RastreabilidadePage() {
  const router = useRouter();
  const rota = useRota();
  const { usuario } = useAuth();
  const cargo = cargoDe(usuario?.cargo);
  const podeValidar = cargo === "Bioquímico" || cargo === "Coordenador";
  const [filtroAnalito, setFiltroAnalito] = useState("");
  const list = useList<RastreabilidadeGrupo | RastreabilidadeLista>("/rastreabilidades", undefined, {
    agrupar: "analito",
    analitoId: filtroAnalito || undefined,
  });
  const catalogos = useCatalogos(["equipamentos", "fabricantes", "ntos", "analitos"]);
  const [salvando, setSalvando] = useState(false);
  const [criando, setCriando] = useState(false);
  const [form, setForm] = useState(formVazio);
  const [editando, setEditando] = useState<null | { id: string; codigo: string }>(null);
  const [detalhe, setDetalhe] = useState<RastreabilidadeDetalhe | null>(null);
  const [abertura, setAbertura] = useState<null | {
    id: string;
    codigo: string;
    numero: string;
    validade: string;
    equipamentoId: string;
    data: string;
    responsavel: string;
  }>(null);
  const [finalizar, setFinalizar] = useState<null | {
    id: string;
    codigo: string;
    loteId: string;
    lotes: RastreabilidadeDetalhe["lotes"];
    fechamento: string;
    responsavel: string;
  }>(null);

  async function carregarDetalhe(id: string) {
    const res = await apiGet<RastreabilidadeDetalhe>(`/rastreabilidades/${id}`);
    return res.data;
  }

  function abrirValidacao(id: string) {
    router.push(rota(`/validacao?rastreabilidade=${encodeURIComponent(id)}`));
  }

  async function verDetalhe(id: string) {
    try {
      setDetalhe(await carregarDetalhe(id));
    } catch (erroCapturado) {
      notificar.erro(mensagemErro(erroCapturado));
    }
  }

  async function abrirEdicao(id: string) {
    try {
      const registro = await carregarDetalhe(id);
      setForm({
        ...formVazio,
        ntoId: registro.ntoId,
        tipoMaterial: registro.tipoMaterial,
        fabricanteId: registro.fabricanteId,
        analitoId: registro.analitoId ?? "",
        numero: registro.numero || registro.lotes.at(-1)?.numero || "",
        validade: registro.validade || registro.lotes.at(-1)?.validade || "",
      });
      setEditando({ id: registro.id, codigo: registro.codigo });
    } catch (erroCapturado) {
      notificar.erro(mensagemErro(erroCapturado));
    }
  }

  async function abrirFinalizar(item: Pick<RastreabilidadeNoGrupo, "id">) {
    try {
      const registro = await carregarDetalhe(item.id);
      const abertos = registro.lotes.filter((lote) => !lote.fechamento);
      if (abertos.length === 0) {
        notificar.aviso("Não há abertura em aberto para finalizar.");
        return;
      }
      setFinalizar({
        id: registro.id,
        codigo: registro.codigo,
        loteId: abertos[0].id,
        lotes: abertos,
        fechamento: "",
        responsavel: usuario?.nome ?? "",
      });
    } catch (erroCapturado) {
      notificar.erro(mensagemErro(erroCapturado));
    }
  }

  async function salvarNovo(e: FormEvent) {
    e.preventDefault();
    if (!form.ntoId || !form.equipamentoId || !form.tipoMaterial || !form.fabricanteId || !form.analitoId) {
      notificar.erro("Preencha NTO, equipamento, material, fabricante e analito.");
      return;
    }
    if (!form.numero.trim() || !form.validade || !form.abertura || !form.responsavelAbertura.trim()) {
      notificar.erro("Preencha número, validade, abertura e responsável do lote.");
      return;
    }
    setSalvando(true);
    try {
      await apiSend("POST", "/rastreabilidades", {
        ntoId: form.ntoId,
        equipamentoId: form.equipamentoId,
        tipoMaterial: form.tipoMaterial,
        fabricanteId: form.fabricanteId,
        analitoId: form.analitoId,
        lote: {
          numero: form.numero.trim(),
          validade: form.validade,
          abertura: form.abertura,
          responsavelAbertura: form.responsavelAbertura.trim(),
        },
      });
      notificar.sucesso("Registro de rastreabilidade cadastrado.");
      setCriando(false);
      setForm(formVazio);
      list.reload();
    } catch (erroCapturado) {
      notificar.erro(mensagemErro(erroCapturado));
    } finally {
      setSalvando(false);
    }
  }

  async function salvarEdicao(e: FormEvent) {
    e.preventDefault();
    if (!editando) return;
    if (!form.ntoId || !form.tipoMaterial || !form.fabricanteId || !form.analitoId) {
      notificar.erro("Preencha NTO, material, fabricante e analito.");
      return;
    }
    setSalvando(true);
    try {
      await apiSend("PATCH", `/rastreabilidades/${editando.id}`, {
        ntoId: form.ntoId,
        tipoMaterial: form.tipoMaterial,
        fabricanteId: form.fabricanteId,
        analitoId: form.analitoId,
      });
      notificar.sucesso("Registro de rastreabilidade atualizado.");
      setEditando(null);
      list.reload();
    } catch (erroCapturado) {
      notificar.erro(mensagemErro(erroCapturado));
    } finally {
      setSalvando(false);
    }
  }

  async function abrirAbertura(id: string) {
    try {
      const registro = await carregarDetalhe(id);
      if (registro.lotes.length >= MAX_ABERTURAS) {
        notificar.aviso(`Este registro já atingiu o limite de ${MAX_ABERTURAS} aberturas.`);
        return;
      }
      const lote = registro.lotes.at(-1);
      const numero = registro.numero || lote?.numero || "";
      const validade = registro.validade || lote?.validade || "";
      if (!numero || !validade) {
        notificar.aviso("Este registro não tem lote e validade para uma nova abertura.");
        return;
      }
      setAbertura({
        id: registro.id,
        codigo: registro.codigo,
        numero,
        validade,
        equipamentoId: "",
        data: "",
        responsavel: usuario?.nome ?? "",
      });
    } catch (erroCapturado) {
      notificar.erro(mensagemErro(erroCapturado));
    }
  }

  async function salvarAbertura(e: FormEvent) {
    e.preventDefault();
    if (!abertura) return;
    if (!abertura.equipamentoId || !abertura.data || !abertura.responsavel.trim()) {
      notificar.erro("Escolha o equipamento, a data de abertura e o responsável.");
      return;
    }
    setSalvando(true);
    try {
      await apiSend("POST", `/rastreabilidades/${abertura.id}/lotes`, {
        equipamentoId: abertura.equipamentoId,
        abertura: abertura.data,
        responsavelAbertura: abertura.responsavel.trim(),
      });
      notificar.sucesso("Nova abertura registrada.");
      setAbertura(null);
      list.reload();
    } catch (erroCapturado) {
      notificar.erro(mensagemErro(erroCapturado));
    } finally {
      setSalvando(false);
    }
  }

  async function salvarFinalizacao(e: FormEvent) {
    e.preventDefault();
    if (!finalizar) return;
    if (!finalizar.fechamento || !finalizar.responsavel.trim()) {
      notificar.erro("Preencha a data de fechamento e o responsável.");
      return;
    }
    const aberturaLote = finalizar.lotes.find((lote) => lote.id === finalizar.loteId)?.abertura;
    if (aberturaLote && finalizar.fechamento < aberturaLote) {
      notificar.erro("A data de fechamento não pode ser anterior à abertura.");
      return;
    }
    setSalvando(true);
    try {
      await apiSend("POST", `/rastreabilidades/${finalizar.id}/lotes/${finalizar.loteId}/finalizar`, {
        fechamento: finalizar.fechamento,
        responsavelFechamento: finalizar.responsavel.trim(),
      });
      notificar.sucesso("Abertura finalizada.");
      setFinalizar(null);
      list.reload();
    } catch (erroCapturado) {
      notificar.erro(mensagemErro(erroCapturado));
    } finally {
      setSalvando(false);
    }
  }

  async function excluir(id: string) {
    if (!(await confirmar("Excluir este registro de rastreabilidade?"))) return;
    try {
      await apiSend("DELETE", `/rastreabilidades/${id}`);
      notificar.sucesso("Registro de rastreabilidade excluído.");
      list.reload();
    } catch (erroCapturado) {
      notificar.erro(mensagemErro(erroCapturado));
    }
  }

  return (
    <div className={s.page}>
      <div className={s.header}>
        <div className={s.headerLeft}>
          <h1>Rastreabilidade</h1>
          <p>Gerencie a rastreabilidade de lotes do laboratório</p>
        </div>
        <div className={s.headerActions}>
          <button type="button" className={s.btnPrimary} onClick={() => {
            setForm({ ...formVazio, responsavelAbertura: usuario?.nome ?? "" });
            setCriando(true);
          }}>
            <HiOutlinePlus /> Novo Registro
          </button>
        </div>
      </div>

      <div className={s.card}>
        <div style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 20, flexWrap: "wrap" }}>
          <div className={s.searchBar} style={{ flex: 1, marginBottom: 0, minWidth: 240 }}>
            <HiOutlineMagnifyingGlass className={s.searchIcon} />
            <input
              placeholder="Pesquisar por ID, equipamento, setor, fabricante, analito..."
              value={list.q}
              onChange={(e) => list.setQ(e.target.value)}
            />
          </div>
          <select
            className={s.formSelect}
            style={{ width: 240 }}
            value={filtroAnalito}
            onChange={(e) => setFiltroAnalito(e.target.value)}
            aria-label="Filtrar por analito"
          >
            <option value="">Todos os analitos</option>
            {catalogos.analitos.map((item) => (
              <option key={item.id} value={item.id}>{item.nome}</option>
            ))}
          </select>
        </div>

        <div className={s.tableWrapper}>
          <table className={s.table}>
            <thead>
              <tr>
                <th>ID</th>
                <th>NTO</th>
                <th>Setor</th>
                <th>Material</th>
                <th>Fabricante</th>
                <th>Lote</th>
                <th>Aberturas</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {list.loading && (
                <tr>
                  <td colSpan={8} style={{ textAlign: "center", color: "var(--text-secondary)", padding: "32px 16px" }}>Carregando...</td>
                </tr>
              )}
              {!list.loading && list.items.length === 0 && (
                <tr>
                  <td colSpan={8} style={{ textAlign: "center", color: "var(--text-secondary)", padding: "32px 16px" }}>Nenhum registro encontrado</td>
                </tr>
              )}
              {!list.loading && list.items.map((item) => {
                if (!ehGrupo(item)) {
                  return (
                    <tr
                      key={item.id}
                      onClick={podeValidar ? () => abrirValidacao(item.id) : undefined}
                      style={podeValidar ? { cursor: "pointer" } : undefined}
                      title={podeValidar ? "Abrir validação" : undefined}
                    >
                      <td style={{ fontWeight: 600 }}>{item.codigo}</td>
                      <td>{item.nto}</td>
                      <td>{item.setor}</td>
                      <td>{item.tipoMaterial}</td>
                      <td>{item.fabricante}</td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{item.numero || "—"}</div>
                        <div>{formatDate(item.validade)}</div>
                      </td>
                      <td>
                        <div>{item.equipamento || "—"}</div>
                        {item.analito ? <span className={s.badgeGreen}>{item.analito}</span> : null}
                        {typeof item.lotes === "number" ? <span className={s.badgeBlue} style={{ marginLeft: 8 }}>{item.lotes}</span> : null}
                      </td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <MenuAcoes
                          acoes={acoesDoRegistro(podeValidar, {
                            validar: () => abrirValidacao(item.id),
                            detalhe: () => verDetalhe(item.id),
                            editar: () => abrirEdicao(item.id),
                            excluir: () => excluir(item.id),
                            finalizar: () => abrirFinalizar(item),
                            abertura: () => abrirAbertura(item.id),
                          })}
                        />
                      </td>
                    </tr>
                  );
                }
                const erro = exibirErroTotal(item.erroTotalPermitido);
                return (
                  <GrupoAnalito
                    key={item.analitoId ?? `sem-analito-${item.analito}`}
                    grupo={item}
                    erro={erro}
                    podeValidar={podeValidar}
                    onValidar={abrirValidacao}
                    onDetalhe={verDetalhe}
                    onEditar={abrirEdicao}
                    onExcluir={excluir}
                    onFinalizar={abrirFinalizar}
                    onAbertura={(registro) => abrirAbertura(registro.id)}
                  />
                );
              })}
            </tbody>
          </table>
        </div>
        <Pager page={list.page} pageSize={list.pageSize} total={list.total} onPage={list.setPage} />
      </div>

      {(criando || editando) && (
        <div className={s.modalOverlay} onClick={() => { setCriando(false); setEditando(null); }}>
          <div className={s.modalWide} onClick={(e) => e.stopPropagation()}>
            <ModalCabecalho titulo={editando ? `Editar ${editando.codigo}` : "Nova Rastreabilidade"} onFechar={() => { setCriando(false); setEditando(null); }}>
              <button type="submit" form="form-rastreabilidade" className={s.btnPrimary} disabled={salvando}><HiOutlineDocumentCheck />{salvando ? "Salvando..." : "Salvar"}</button>
            </ModalCabecalho>
            <form id="form-rastreabilidade" onSubmit={editando ? salvarEdicao : salvarNovo}>
              <div className={s.formStack}>
                <section className={s.formSection}>
                  <h3 className={s.formSectionTitle}>Identificação</h3>
                  <div className={s.formGrid}>
                    <CatalogSelect label="NTO Associada" value={form.ntoId} onChange={(ntoId) => setForm({ ...form, ntoId })} items={catalogos.ntos} />
                    {criando && (
                      <CatalogSelect label="Equipamento" value={form.equipamentoId} onChange={(equipamentoId) => setForm({ ...form, equipamentoId, fabricanteId: fabricanteDoEquipamento(catalogos.equipamentos, equipamentoId) })} items={catalogos.equipamentos} />
                    )}
                    <div className={s.formGroup}>
                      <label className={s.formLabel}>Tipo de Material</label>
                      <select className={s.formSelect} value={form.tipoMaterial} onChange={(e) => setForm({ ...form, tipoMaterial: e.target.value as TipoMaterial })}>
                        <option value="">Selecione...</option>
                        {TIPOS_MATERIAL.map((tipo) => <option key={tipo} value={tipo}>{tipo}</option>)}
                      </select>
                    </div>
                    <CatalogSelect
                      label="Fabricante"
                      value={form.fabricanteId}
                      onChange={(fabricanteId) => setForm({ ...form, fabricanteId })}
                      items={catalogos.fabricantes}
                      disabled={criando && Boolean(fabricanteDoEquipamento(catalogos.equipamentos, form.equipamentoId))}
                      title={criando && fabricanteDoEquipamento(catalogos.equipamentos, form.equipamentoId) ? "Vem do cadastro do equipamento." : undefined}
                    />
                    <CatalogSelect label="Analito" value={form.analitoId} onChange={(analitoId) => setForm({ ...form, analitoId })} items={catalogos.analitos} />
                  </div>
                </section>

                {editando && (
                  <section className={s.formSection}>
                    <h3 className={s.formSectionTitle}>Lote</h3>
                    <div className={s.formGrid}>
                      <div className={s.formGroup}>
                        <label className={s.formLabel}>Número do Lote</label>
                        <input className={s.formInput} value={form.numero} readOnly />
                      </div>
                      <div className={s.formGroup}>
                        <label className={s.formLabel}>Data de Validade</label>
                        <input className={s.formInput} value={formatDate(form.validade)} readOnly />
                      </div>
                    </div>
                  </section>
                )}

                {criando && (
                  <div className={s.formSectionRow}>
                    <section className={s.formSection}>
                      <h3 className={s.formSectionTitle}>Lote</h3>
                      <div className={s.formGrid}>
                        <div className={s.formGroup}>
                          <label className={s.formLabel}>Número do Lote</label>
                          <input className={s.formInput} placeholder="Ex: LOT-2024-XX" value={form.numero} onChange={(e) => setForm({ ...form, numero: e.target.value })} />
                        </div>
                        <div className={s.formGroup}>
                          <label className={s.formLabel}>Data de Validade</label>
                          <input className={s.formInput} type="date" value={form.validade} onChange={(e) => setForm({ ...form, validade: e.target.value })} />
                        </div>
                      </div>
                    </section>

                    <section className={s.formSection}>
                      <h3 className={s.formSectionTitle}>Abertura</h3>
                      <div className={s.formGrid}>
                        <div className={s.formGroup}>
                          <label className={s.formLabel}>Data de Abertura</label>
                          <input className={s.formInput} type="date" value={form.abertura} onChange={(e) => setForm({ ...form, abertura: e.target.value })} />
                        </div>
                        <div className={s.formGroup}>
                          <label className={s.formLabel}>Responsável Abertura</label>
                          <input className={s.formInput} placeholder="Nome do responsável" value={form.responsavelAbertura} onChange={(e) => setForm({ ...form, responsavelAbertura: e.target.value })} />
                        </div>
                      </div>
                    </section>
                  </div>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {abertura && (
        <div className={s.modalOverlay} onClick={() => setAbertura(null)}>
          <div className={s.modalWide} onClick={(e) => e.stopPropagation()}>
            <ModalCabecalho titulo={`Abertura — ${abertura.codigo}`} onFechar={() => setAbertura(null)}>
              <button type="submit" form="form-abertura" className={s.btnPrimary} disabled={salvando}><HiOutlineBookOpen />{salvando ? "Salvando..." : "Registrar abertura"}</button>
            </ModalCabecalho>
            <p className={s.modalText}>
              Lote e validade permanecem iguais. Informe o equipamento e a nova data.
            </p>
            <form id="form-abertura" onSubmit={salvarAbertura}>
              <div className={s.formSectionRow}>
                <section className={s.formSection}>
                  <h3 className={s.formSectionTitle}>Lote</h3>
                  <div className={s.formGrid}>
                    <div className={s.formGroup}>
                      <label className={s.formLabel}>Número do Lote</label>
                      <input className={s.formInput} value={abertura.numero} readOnly />
                    </div>
                    <div className={s.formGroup}>
                      <label className={s.formLabel}>Data de Validade</label>
                      <input className={s.formInput} value={formatDate(abertura.validade)} readOnly />
                    </div>
                  </div>
                </section>

                <section className={s.formSection}>
                  <h3 className={s.formSectionTitle}>Nova abertura</h3>
                  <div className={s.formGrid}>
                    <CatalogSelect
                      label="Equipamento"
                      value={abertura.equipamentoId}
                      onChange={(equipamentoId) => setAbertura({ ...abertura, equipamentoId })}
                      items={catalogos.equipamentos}
                    />
                    <div className={s.formGroup}>
                      <label className={s.formLabel}>Data de Abertura</label>
                      <input className={s.formInput} type="date" value={abertura.data} onChange={(e) => setAbertura({ ...abertura, data: e.target.value })} />
                    </div>
                    <div className={s.formGroup}>
                      <label className={s.formLabel}>Responsável Abertura</label>
                      <input className={s.formInput} value={abertura.responsavel} onChange={(e) => setAbertura({ ...abertura, responsavel: e.target.value })} />
                    </div>
                  </div>
                </section>
              </div>
            </form>
          </div>
        </div>
      )}

      {finalizar && (
        <div className={s.modalOverlay} onClick={() => setFinalizar(null)}>
          <div className={s.modalWide} onClick={(e) => e.stopPropagation()}>
            <ModalCabecalho titulo={`Finalizar abertura — ${finalizar.codigo}`} onFechar={() => setFinalizar(null)}>
              <button type="submit" form="form-finalizar" className={s.btnPrimary} disabled={salvando}><HiOutlineCheck />{salvando ? "Salvando..." : "Finalizar"}</button>
            </ModalCabecalho>
            <form id="form-finalizar" onSubmit={salvarFinalizacao}>
              <section className={s.formSection}>
                <h3 className={s.formSectionTitle}>Fechamento</h3>
                <div className={s.formGrid}>
                  <div className={s.formGroup}>
                    <label className={s.formLabel}>Abertura</label>
                    <select className={s.formSelect} value={finalizar.loteId} onChange={(e) => setFinalizar({ ...finalizar, loteId: e.target.value })}>
                      {finalizar.lotes.map((lote) => (
                        <option key={lote.id} value={lote.id}>{lote.equipamento || "Equipamento"} · {formatDate(lote.abertura)}</option>
                      ))}
                    </select>
                  </div>
                  <div className={s.formGroup}>
                    <label className={s.formLabel}>Data de Fechamento</label>
                    <input
                      className={s.formInput}
                      type="date"
                      min={finalizar.lotes.find((lote) => lote.id === finalizar.loteId)?.abertura || undefined}
                      value={finalizar.fechamento}
                      onChange={(e) => setFinalizar({ ...finalizar, fechamento: e.target.value })} />
                  </div>
                  <div className={s.formGroup}>
                    <label className={s.formLabel}>Responsável Fechamento</label>
                    <input className={s.formInput} value={finalizar.responsavel} onChange={(e) => setFinalizar({ ...finalizar, responsavel: e.target.value })} />
                  </div>
                </div>
              </section>
            </form>
          </div>
        </div>
      )}

      {detalhe && (
        <div className={s.modalOverlay} onClick={() => setDetalhe(null)}>
          <div className={s.modalWide} onClick={(e) => e.stopPropagation()}>
            <ModalCabecalho titulo={`Detalhes — ${detalhe.codigo}`} onFechar={() => setDetalhe(null)} />
            <div className={s.formStack}>
              <section className={s.formSection}>
                <h3 className={s.formSectionTitle}>Identificação</h3>
                <div className={s.formGrid}>
                  <div className={s.formGroup}><span className={s.formLabel}>NTO</span><span>{detalhe.nto}</span></div>
                  <div className={s.formGroup}><span className={s.formLabel}>Setor</span><span>{detalhe.setor}</span></div>
                  <div className={s.formGroup}><span className={s.formLabel}>Material</span><span>{detalhe.tipoMaterial}</span></div>
                  <div className={s.formGroup}><span className={s.formLabel}>Fabricante</span><span>{detalhe.fabricante}</span></div>
                  <div className={s.formGroup}><span className={s.formLabel}>Analito</span><span>{detalhe.analito || "—"}</span></div>
                  <div className={s.formGroup}><span className={s.formLabel}>Lote</span><span>{detalhe.numero || detalhe.lotes[0]?.numero || "—"}</span></div>
                  <div className={s.formGroup}><span className={s.formLabel}>Validade</span><span>{formatDate(detalhe.validade || detalhe.lotes[0]?.validade)}</span></div>
                  <div className={s.formGroup}><span className={s.formLabel}>Criado por</span><span>{detalhe.criadoPor}</span></div>
                </div>
              </section>

              <section className={s.formSection}>
                <h3 className={s.formSectionTitle}>Aberturas ({detalhe.lotes.length})</h3>
                <div className={s.tableWrapper}>
                  <table className={s.table}>
                    <thead>
                      <tr>
                        <th>Equipamento</th>
                        <th>Abertura</th>
                        <th>Resp. Abertura</th>
                        <th>Fechamento</th>
                        <th>Resp. Fechamento</th>
                        <th>Situação</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detalhe.lotes.length === 0 && (
                        <tr>
                          <td colSpan={6} className={s.tableEmpty}>Nenhuma abertura</td>
                        </tr>
                      )}
                      {detalhe.lotes.map((lote) => {
                        const situacao = situacaoLote(lote);
                        return (
                          <tr key={lote.id}>
                            <td className={s.cellStrong}>{lote.equipamento || "—"}</td>
                            <td>{formatDate(lote.abertura)}</td>
                            <td>{lote.responsavelAbertura || "—"}</td>
                            <td>{lote.fechamento ? formatDate(lote.fechamento) : "—"}</td>
                            <td>{lote.responsavelFechamento || "—"}</td>
                            <td><span className={classeSituacao(situacao)}>{situacao}</span></td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className={s.formSection}>
                <h3 className={s.formSectionTitle}>Assinatura</h3>
                {detalhe.assinatura ? (
                  <div className={s.formGrid}>
                    <div className={s.formGroup}><span className={s.formLabel}>Nome</span><span>{detalhe.assinatura.nome}</span></div>
                    <div className={s.formGroup}><span className={s.formLabel}>Cargo</span><span>{cargoLabel(detalhe.assinatura.cargo)}</span></div>
                    <div className={s.formGroup}><span className={s.formLabel}>Usuário</span><span>{detalhe.assinatura.usuario}</span></div>
                    <div className={s.formGroup}><span className={s.formLabel}>Data</span><span>{formatDate(detalhe.assinatura.data)}</span></div>
                  </div>
                ) : (
                  <p className={s.formSectionText}>Sem assinatura</p>
                )}
              </section>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
