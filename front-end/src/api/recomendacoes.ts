import type { RecomendacoesResponse } from '../types/api';
import { get } from './http';

//Recomendações para o usuário logado. O back-end limita entre 1 e 50 (padrão 10).
//Com interesses: materiais dessas categorias, priorizando os ainda não lidos/concluídos (baseadoEmInteresses = true).
//Sem interesses: materiais mais recentes do acervo e um convite para configurar as preferências (baseadoEmInteresses = false).
export function listarRecomendacoes(limite?: number): Promise<RecomendacoesResponse> {
  return get<RecomendacoesResponse>(`/recomendacoes${limite ? `?limite=${limite}` : ''}`);
}
