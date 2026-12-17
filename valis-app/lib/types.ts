export const CARGOS = ["Técnico", "Bioquímico", "Coordenador", "Administrador"] as const;
export type Cargo = (typeof CARGOS)[number];

export const TIPOS_MATERIAL = ["Reagente"] as const;
export type TipoMaterial = (typeof TIPOS_MATERIAL)[number];

export const TIPOS_CRITERIO = [
  "Especificação analítica",
  "Concordância clínica",
  "Outro critério",
] as const;
export type TipoCriterio = (typeof TIPOS_CRITERIO)[number];

export const CRITERIO_CONCORDANCIA: TipoCriterio = "Concordância clínica";
// Valores de resultado de um analito de concordância clínica.
export const VALORES_CONCORDANCIA = ["Reagente", "Não Reagente"] as const;

// Setor não é cadastro: cada setor do sistema é separado pela rota do login.
export type CadastroTipo = "equipamentos" | "fabricantes" | "ntos" | "analitos";

export interface Usuario {
  id: string;
  codigo: string;
  nome: string;
  email: string;
  cargo: Cargo;
}

export interface UsuarioLista extends Usuario {
  criadoEm: string;
}

export interface CatalogoItem {
  id: string;
  codigo: string;
  nome: string;
  criadoEm: string;
  criadoPor: string;
  // Só analitos. Analito de concordância clínica não tem erro total permitido (null).
  erroTotalPermitido?: string | number | null;
  referencial?: string | null;
  concordanciaClinica?: boolean;
  // Só equipamentos.
  fabricanteId?: string | null;
  fabricante?: string | null;
}

export interface LoteRastreabilidade {
  id: string;
  equipamentoId: string;
  equipamento: string;
  numero: string;
  validade: string;
  abertura: string;
  responsavelAbertura: string;
  fechamento: string | null;
  responsavelFechamento: string | null;
}

export interface Assinatura {
  nome: string;
  cargo: string;
  usuario: string;
  data: string;
}

export interface RastreabilidadeLista {
  id: string;
  codigo: string;
  nto: string;
  setor: string;
  equipamento: string;
  tipoMaterial: string;
  fabricante: string;
  analito?: string;
  numero?: string;
  validade?: string;
  lotes: number;
  criadoEm: string;
  criadoPor: string;
}

export interface LoteGrupoRastreabilidade {
  equipamentoId?: string;
  equipamento: string;
  numero: string;
  abertura: string;
  validade: string;
  fechamento: string | null;
}

export interface RastreabilidadeNoGrupo {
  id: string;
  codigo: string;
  nto: string;
  setor: string;
  tipoMaterial: string;
  fabricante: string;
  numero?: string;
  validade?: string;
  lotes: LoteGrupoRastreabilidade[];
}

export interface RastreabilidadeGrupo {
  analitoId: string | null;
  analito: string;
  erroTotalPermitido: string | number;
  rastreabilidades: RastreabilidadeNoGrupo[];
}

export interface RastreabilidadeDetalhe {
  id: string;
  codigo: string;
  ntoId: string;
  nto: string;
  // Nome do setor do sistema (a rota do login).
  setor: string;
  tipoMaterial: TipoMaterial;
  fabricanteId: string;
  fabricante: string;
  analitoId?: string;
  analito?: string;
  erroTotalPermitido?: string | number;
  numero: string;
  validade: string;
  criadoEm: string;
  criadoPor: string;
  lotes: LoteRastreabilidade[];
  assinatura: Assinatura | null;
}

export interface ResultadoControle {
  ordem: 1 | 2 | 3;
  valorReferencia: string | number;
  erroPermitido: string | number | null;
  valorObtido: string | number;
  status?: "aprovado" | "rejeitado";
}

export interface LoteValidacao {
  id?: string;
  numero: string;
  validade: string;
  fechamento: [string, string, string] | null;
  preAnalise: [string, string, string] | null;
  posAnalise: [string, string, string] | null;
  situacao: "Em andamento" | "Aprovado" | "Rejeitado" | string;
  validado?: boolean;
  responsavelValidacao?: string | null;
  dataValidacao?: string | null;
}

export interface ControleAninhado {
  data: string;
  analitoId?: string;
  analito?: string;
  erroTotalPermitido?: string | number | null;
  resultados: ResultadoControle[];
  status?: "Aprovado" | "Com rejeição" | string;
}

export interface ValidacaoLista {
  id: string;
  codigo: string;
  equipamento: string;
  reagente: string;
  fabricante: string;
  tipoCriterio: string;
  erroTotal: string | number | null;
  situacao: "Em andamento" | "Aprovado" | "Rejeitado";
  statusControle?: "Aprovado" | "Com rejeição" | null;
  comOS?: boolean;
  osPre?: string | null;
  osPos?: string | null;
  criadoEm: string;
  criadoPor: string;
}

export interface ValidacaoDetalhe extends ValidacaoLista {
  equipamentoId?: string;
  fabricanteId?: string;
  referencia?: string;
  observacoes?: string | null;
  lotes: LoteValidacao[];
  controle?: ControleAninhado | null;
}

export interface ControleValidacao {
  id: string;
  codigo: string;
  data: string;
  equipamentoId: string;
  equipamento: string;
  analitoId: string;
  analito: string;
  erroTotalPermitido?: string | number | null;
  observacoes?: string | null;
  criadoEm: string;
  criadoPor: string;
  validacaoId?: string | null;
  status: "Aprovado" | "Com rejeição";
  resultados: ResultadoControle[];
}

export interface DashboardDados {
  totais: {
    rastreabilidades: number;
    validacoes: number;
    usuariosAtivos: number;
    lotesVencidos: number;
  };
  lotes: {
    abertos: number;
    fechados: number;
    vencidos: number;
    proximoVencimento: number;
  };
  ultimos7Dias: {
    dia: string;
    rastreabilidade: number;
    validacao: number;
    controleValidacao: number;
  }[];
  notificacoes: {
    tipo: "danger" | "warning" | "info";
    titulo: string;
    quando: string;
  }[];
  atividades: {
    id: string;
    tipo: "Rastreabilidade" | "Validação" | "Controle de Validação";
    usuario: string;
    data: string;
    status: string;
  }[];
}
