import type { HistoricoLeitura } from '../types/api';

type Progresso = Pick<HistoricoLeitura, 'paginaAtual' | 'totalPaginas'>;

//O back-end não guarda "concluída": a leitura está concluída quando a página atual chega ao total de páginas
//(mesma regra usada pelo RecomendacaoService para não recomendar livros já lidos)
export const leituraConcluida = ({ paginaAtual, totalPaginas }: Progresso) => !!totalPaginas && paginaAtual >= totalPaginas;

//Percentual lido; nulo enquanto o total de páginas não for conhecido
export function percentualLeitura({ paginaAtual, totalPaginas }: Progresso) {
  if (!totalPaginas) return null;
  return Math.min(100, Math.round((paginaAtual / totalPaginas) * 100));
}

export const situacaoLeitura = (leitura: Progresso) => (leituraConcluida(leitura) ? 'Concluída' : 'Em andamento');

//"2026-11-16T10:30:00" => "16/11/2026 às 10:30"
export function dataHoraBr(iso: string) {
  const data = new Date(iso);
  return `${data.toLocaleDateString('pt-BR')} às ${data.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
}
