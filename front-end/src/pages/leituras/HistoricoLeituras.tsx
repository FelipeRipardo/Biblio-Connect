import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError } from '../../api/http';
import { listarHistorico, removerDoHistorico } from '../../api/leituras';
import { SeloVisibilidade } from '../../components/SeloVisibilidade';
import { TopoUsuario } from '../../components/TopoUsuario';
import type { HistoricoLeitura } from '../../types/api';
import { rotaLeitura, serieCurta, visualDisciplina } from '../../utils/acervo';
import { dataHoraBr, leituraConcluida, percentualLeitura } from '../../utils/leitura';

type Filtro = 'TODAS' | 'ANDAMENTO' | 'CONCLUIDAS';

const FILTROS: { valor: Filtro; rotulo: string; aceita: (l: HistoricoLeitura) => boolean }[] = [
  { valor: 'TODAS', rotulo: 'Todas', aceita: () => true },
  { valor: 'ANDAMENTO', rotulo: 'Em andamento', aceita: (l) => !leituraConcluida(l) },
  { valor: 'CONCLUIDAS', rotulo: 'Concluídas', aceita: (l) => leituraConcluida(l) },
];

//Histórico de leituras do usuário logado: cada material aberto no leitor gera uma leitura,
//que guarda a página onde ele parou para continuar depois (GET /api/historico)
export function HistoricoLeituras() {
  const [leituras, setLeituras] = useState<HistoricoLeitura[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<Filtro>('TODAS');

  useEffect(() => {
    listarHistorico()
      .then((lista) => setLeituras([...lista].sort((a, b) => b.acessadoEm.localeCompare(a.acessadoEm))))
      .catch((err) => setErro(err instanceof ApiError ? err.message : 'Não foi possível carregar seu histórico.'));
  }, []);

  const [removendo, setRemovendo] = useState<number | null>(null);

  //DELETE /api/historico/{materialId}: apaga o progresso salvo daquele material
  async function remover(leitura: HistoricoLeitura) {
    if (!window.confirm(`Remover "${leitura.material.titulo}" do seu histórico? A página onde você parou será perdida.`)) return;
    setRemovendo(leitura.material.id);
    setErro(null);
    try {
      await removerDoHistorico(leitura.material.id);
      setLeituras((atual) => atual?.filter((l) => l.id !== leitura.id) ?? null);
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : 'Não foi possível remover do histórico.');
    } finally {
      setRemovendo(null);
    }
  }

  const lista = leituras ?? [];
  const visiveis = lista.filter(FILTROS.find((f) => f.valor === filtro)!.aceita);
  const contagem = (f: (typeof FILTROS)[number]) => (leituras ? ` (${lista.filter(f.aceita).length})` : '');

  return (
    <div className="inicio">
      <TopoUsuario />

      <main className="acervo">
        <div className="acervo__titulo">
          <div>
            <h1>Histórico de Leituras</h1>
            <p>Continue de onde parou ou reveja o que você já leu na biblioteca</p>
          </div>
          <Link to="/acervo" className="botao botao--verde">📖 Explorar o acervo</Link>
        </div>

        <nav className="acervo__pilulas" aria-label="Situação da leitura">
          {FILTROS.map((f) => (
            <button key={f.valor} type="button" className={`pilula ${filtro === f.valor ? 'pilula--ativa' : ''}`}
              aria-pressed={filtro === f.valor} onClick={() => setFiltro(f.valor)}>
              {f.rotulo}{contagem(f)}
            </button>
          ))}
        </nav>

        {erro && <div className="alerta alerta--erro" role="alert">{erro}</div>}
        {!erro && !leituras && <p className="vazio">Carregando histórico...</p>}

        {leituras && visiveis.length === 0 && (
          <div className="cartao historico__vazio">
            <p className="vazio">
              {lista.length === 0
                ? 'Você ainda não leu nenhum material. Ao abrir um material no leitor, ele aparece aqui.'
                : 'Nenhuma leitura nesta situação.'}
            </p>
          </div>
        )}

        {visiveis.length > 0 && (
          <ul className="historico">
            {visiveis.map((l) => (
              <ItemHistorico key={l.id} leitura={l} removendo={removendo === l.material.id} onRemover={() => remover(l)} />
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}

interface ItemHistoricoProps {
  leitura: HistoricoLeitura;
  removendo: boolean;
  onRemover: () => void;
}

function ItemHistorico({ leitura, removendo, onRemover }: ItemHistoricoProps) {
  const { material } = leitura;
  const concluida = leituraConcluida(leitura);
  const { cor, icone } = visualDisciplina(material.disciplina ?? '');
  const percentual = percentualLeitura(leitura);

  return (
    <li className="cartao historico__item">
      <Link to={`/acervo/${material.id}`} className="historico__capa" style={{ background: cor }} aria-label={`Ver detalhes de ${material.titulo}`}>
        <span aria-hidden="true">{icone}</span>
        {material.serie && <small>{serieCurta(material.serie)}</small>}
      </Link>

      <div className="historico__info">
        <h2><Link to={`/acervo/${material.id}`}>{material.titulo}</Link></h2>
        <span className="historico__autor">{material.autor}</span>
        <div className="etiquetas">
          {material.disciplina && <span className="etiqueta etiqueta--azul">{material.disciplina}</span>}
          <SeloVisibilidade visibilidade={material.visibilidade} />
          <span className={`etiqueta ${concluida ? 'etiqueta--verde' : 'etiqueta--roxo'}`}>
            {concluida ? '✓ Concluída' : '⏳ Em andamento'}
          </span>
        </div>

        <div className="historico__progresso">
          <div className="progresso" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percentual ?? undefined}
            aria-label={`Progresso de ${material.titulo}`}>
            <span style={{ width: `${percentual ?? 0}%` }} />
          </div>
          <small>
            Página {leitura.paginaAtual}{leitura.totalPaginas ? ` de ${leitura.totalPaginas}` : ''}
            {percentual !== null && ` · ${percentual}%`}
          </small>
        </div>

        <small className="dica">
          Último acesso em {dataHoraBr(leitura.acessadoEm)}
        </small>
      </div>

      <div className="historico__acao">
        <Link className={`botao botao--pequeno ${concluida ? 'botao--secundario' : 'botao--verde'}`} to={rotaLeitura(material.id)}>
          {concluida ? '📖 Ler novamente' : '▶ Continuar leitura'}
        </Link>
        <button type="button" className="botao botao--secundario botao--pequeno historico__remover" onClick={onRemover} disabled={removendo}>
          {removendo ? 'Removendo...' : '🗑 Remover'}
        </button>
      </div>
    </li>
  );
}
