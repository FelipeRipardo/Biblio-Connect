import type { CategoriaMaterial } from '../types/api';
import { del, get, post, put } from './http';

//InteressesResponseDTO: categorias escolhidas pelo usuário logado (identificado pelo JWT)
export interface Interesses {
  usuarioId: number;
  categorias: CategoriaMaterial[];
}

//Todas as categorias válidas do acervo, para montar as opções da tela
export function listarCategoriasDisponiveis(): Promise<CategoriaMaterial[]> {
  return get<CategoriaMaterial[]>('/interesses/categorias');
}

export function listarMeusInteresses(): Promise<Interesses> {
  return get<Interesses>('/interesses');
}

//Substitui todas as preferências de uma vez (o que não for enviado é removido)
export function salvarInteresses(categorias: CategoriaMaterial[]): Promise<Interesses> {
  return put<Interesses>('/interesses', { categorias });
}

//400 se a categoria já estiver nos interesses
export function adicionarInteresse(categoria: CategoriaMaterial): Promise<Interesses> {
  return post<Interesses>(`/interesses/${categoria}`, undefined);
}

//404 se a categoria não estiver nos interesses
export function removerInteresse(categoria: CategoriaMaterial): Promise<Interesses> {
  return del<Interesses>(`/interesses/${categoria}`);
}
