import type { HistoricoLeitura, HistoricoProgressoRequest, MensagemResponse } from '../types/api';
import { ApiError, del, get, post, put } from './http';

//Histórico de leitura do usuário logado (/api/historico), do acesso mais recente para o mais antigo
export function listarHistorico(): Promise<HistoricoLeitura[]> {
  return get<HistoricoLeitura[]>('/historico');
}

//Progresso do usuário em um material; nulo se ele ainda não abriu o material (404 no back-end)
export async function buscarProgresso(materialId: number): Promise<HistoricoLeitura | null> {
  try {
    return await get<HistoricoLeitura>(`/historico/${materialId}`);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null;
    throw err;
  }
}

//Abre um material no leitor: cria o registro (página 1) se for a primeira vez ou devolve o existente
//com a página onde o usuário parou, atualizando a data do último acesso
export function registrarAcesso(materialId: number): Promise<HistoricoLeitura> {
  //Na primeira leitura, duas chamadas ao mesmo tempo (o React em desenvolvimento roda o efeito duas vezes, ou duas abas)
  //tentam criar o mesmo registro e uma delas falha. Tentar de novo uma vez encontra o registro já criado.
  const registrar = () => post<HistoricoLeitura>(`/historico/${materialId}`, undefined);
  return registrar().catch(() => registrar());
}

//Grava a página atual e o total de páginas (o back-end limita a página ao total)
export function salvarProgresso(materialId: number, dados: HistoricoProgressoRequest): Promise<HistoricoLeitura> {
  return put<HistoricoLeitura>(`/historico/${materialId}`, dados);
}

export function removerDoHistorico(materialId: number): Promise<MensagemResponse> {
  return del<MensagemResponse>(`/historico/${materialId}`);
}
