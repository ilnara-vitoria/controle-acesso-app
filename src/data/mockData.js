export const statusAcesso = {
  EM_ABERTO: 'EM_ABERTO',
  FINALIZADO: 'FINALIZADO',
  CANCELADO: 'CANCELADO',
};

export const usuarios = [
  {
    id: 1,
    nome: 'Nara Oliveira',
    email: 'portaria@sreparacatu.mg.gov.br',
    perfil: 'OPERADOR',
    ativo: true,
  },
];

export const setores = [
  { id: 1, nome: 'Gabinete', sigla: 'GAB', ativo: true },
  { id: 2, nome: 'Protocolo', sigla: 'PROT', ativo: true },
  { id: 3, nome: 'Recursos Humanos', sigla: 'RH', ativo: true },
  { id: 4, nome: 'Inspeção Escolar', sigla: 'INSP', ativo: true },
  { id: 5, nome: 'Financeiro', sigla: 'FIN', ativo: true },
  { id: 6, nome: 'Tecnologia da Informação', sigla: 'TI', ativo: true },
];

export const motivosVisita = [
  { id: 1, descricao: 'Atendimento agendado', ativo: true },
  { id: 2, descricao: 'Entrega de documentos', ativo: true },
  { id: 3, descricao: 'Reunião', ativo: true },
  { id: 4, descricao: 'Suporte ou manutenção', ativo: true },
  { id: 5, descricao: 'Solicitação no protocolo', ativo: true },
];

const minutesAgo = (minutes) => new Date(Date.now() - minutes * 60000).toISOString();

export const registrosAcesso = [
  {
    id: 101,
    visitante: {
      id: 201,
      nome: 'Joao Silva',
      documento: '123.456.789-00',
      telefone: '(38) 99991-1010',
      empresa: '',
      ativo: true,
    },
    setorDestino: setores[1],
    motivoVisita: motivosVisita[4],
    entrada: minutesAgo(36),
    saida: null,
    status: statusAcesso.EM_ABERTO,
    observacao: 'Aguardando atendimento no protocolo.',
    registradoPor: usuarios[0],
  },
  {
    id: 102,
    visitante: {
      id: 202,
      nome: 'Maria Souza',
      documento: 'MG-12.345.678',
      telefone: '(38) 98888-2020',
      empresa: 'Escola Estadual Dom Serafim',
      ativo: true,
    },
    setorDestino: setores[3],
    motivoVisita: motivosVisita[0],
    entrada: minutesAgo(124),
    saida: minutesAgo(71),
    status: statusAcesso.FINALIZADO,
    observacao: '',
    registradoPor: usuarios[0],
  },
  {
    id: 103,
    visitante: {
      id: 203,
      nome: 'Carlos Lima',
      documento: '987.654.321-00',
      telefone: '(38) 97777-3030',
      empresa: 'Lima Informática',
      ativo: true,
    },
    setorDestino: setores[5],
    motivoVisita: motivosVisita[3],
    entrada: minutesAgo(18),
    saida: null,
    status: statusAcesso.EM_ABERTO,
    observacao: 'Manutenção preventiva.',
    registradoPor: usuarios[0],
  },
  {
    id: 104,
    visitante: {
      id: 204,
      nome: 'Ana Pereira',
      documento: 'MG-10.222.333',
      telefone: '(38) 96666-4040',
      empresa: '',
      ativo: true,
    },
    setorDestino: setores[0],
    motivoVisita: motivosVisita[2],
    entrada: minutesAgo(246),
    saida: minutesAgo(201),
    status: statusAcesso.FINALIZADO,
    observacao: '',
    registradoPor: usuarios[0],
  },
];
