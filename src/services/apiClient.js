const env = typeof process !== 'undefined' ? process.env : {};
const baseURL = env.EXPO_PUBLIC_API_URL?.trim() ?? '';

export const apiConfig = {
  baseURL,
  useMocks: env.EXPO_PUBLIC_USE_MOCKS !== 'false' || baseURL.length === 0,
};

export const endpoints = {
  login: '/auth/login',
  setores: '/setores',
  motivosVisita: '/motivos-visita',
  registrosAcesso: '/registros-acesso',
  finalizarRegistro: (id) => `/registros-acesso/${id}/saida`,
  cancelarRegistro: (id) => `/registros-acesso/${id}/cancelamento`,
};

export async function apiRequest(path, options = {}) {
  if (!apiConfig.baseURL) {
    throw new Error('Configure EXPO_PUBLIC_API_URL para usar a API Spring.');
  }

  const { method = 'GET', body, headers = {} } = options;
  const response = await fetch(`${apiConfig.baseURL}${path}`, {
    method,
    headers: {
      Accept: 'application/json',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || `Erro ${response.status} ao chamar ${path}.`);
  }

  if (response.status === 204) {
    return null;
  }

  return response.json();
}
