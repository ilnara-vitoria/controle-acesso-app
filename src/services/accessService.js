import {
  motivosVisita,
  registrosAcesso,
  setores,
  statusAcesso,
  usuarios,
} from '../data/mockData';
import { apiConfig, apiRequest, endpoints } from './apiClient';

const wait = (milliseconds = 220) =>
  new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });

const clone = (data) => JSON.parse(JSON.stringify(data));

const toApiAccessPayload = (payload) => ({
  visitante: payload.visitante,
  setorDestinoId: payload.setorDestino.id,
  motivoVisitaId: payload.motivoVisita.id,
  observacao: payload.observacao,
});

export const isUsingMockApi = () => apiConfig.useMocks;

export async function authenticate(credentials) {
  if (!apiConfig.useMocks) {
    return apiRequest(endpoints.login, {
      method: 'POST',
      body: credentials,
    });
  }

  await wait();
  return {
    token: 'mock-token',
    usuario: clone(usuarios[0]),
  };
}

export async function loadReferenceData() {
  if (!apiConfig.useMocks) {
    const [apiSetores, apiMotivosVisita] = await Promise.all([
      apiRequest(endpoints.setores),
      apiRequest(endpoints.motivosVisita),
    ]);

    return {
      setores: apiSetores,
      motivosVisita: apiMotivosVisita,
    };
  }

  await wait(160);
  return {
    setores: clone(setores),
    motivosVisita: clone(motivosVisita),
  };
}

export async function loadAccessRecords() {
  if (!apiConfig.useMocks) {
    return apiRequest(endpoints.registrosAcesso);
  }

  await wait(180);
  return clone(registrosAcesso);
}

export async function createAccessRecord(payload, usuario) {
  if (!apiConfig.useMocks) {
    return apiRequest(endpoints.registrosAcesso, {
      method: 'POST',
      body: toApiAccessPayload(payload),
    });
  }

  await wait();
  return {
    id: Date.now(),
    visitante: {
      id: Date.now() + 1,
      ...payload.visitante,
      ativo: true,
    },
    setorDestino: payload.setorDestino,
    motivoVisita: payload.motivoVisita,
    entrada: new Date().toISOString(),
    saida: null,
    status: statusAcesso.EM_ABERTO,
    observacao: payload.observacao,
    registradoPor: usuario,
  };
}

export async function finishAccessRecord(id) {
  if (!apiConfig.useMocks) {
    return apiRequest(endpoints.finalizarRegistro(id), {
      method: 'PATCH',
    });
  }

  await wait();
  return {
    id,
    saida: new Date().toISOString(),
    status: statusAcesso.FINALIZADO,
  };
}

export async function cancelAccessRecord(id) {
  if (!apiConfig.useMocks) {
    return apiRequest(endpoints.cancelarRegistro(id), {
      method: 'PATCH',
    });
  }

  await wait();
  return {
    id,
    saida: new Date().toISOString(),
    status: statusAcesso.CANCELADO,
  };
}
