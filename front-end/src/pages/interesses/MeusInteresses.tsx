import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError } from '../../api/http';
import {
  adicionarInteresse,
  listarCategoriasDisponiveis,
  listarMeusInteresses,
  removerInteresse,
  salvarInteresses,
  type Interesses,
} from '../../api/interesses';
import { TopoUsuario } from '../../components/TopoUsuario';
import type { CategoriaMaterial } from '../../types/api';
import { CATEGORIAS } from '../../utils/acervo';
import '../../styles/interesses.css';

//Texto de apoio de cada categoria do acervo (domain.enums.CategoriaMaterial)
const DESCRICOES: Record<CategoriaMaterial, string> = {
  DIDATICO: 'Livros didáticos das disciplinas da sua série.',
  COMPLEMENTAR: 'Leituras de apoio que complementam as aulas.',
  LITERATURA: 'Romances, contos, poesia e clássicos da literatura.',
  CIENTIFICO: 'Divulgação científica e textos de pesquisa.',
  PERIODICO: 'Revistas e outras publicações periódicas.',
  TECNICO: 'Manuais e materiais técnicos e profissionalizantes.',
};

const mensagemDe = (err: unknown, padrao: string) => (err instanceof ApiError ? err.message : padrao);

//Meus Interesses: o usuário escolhe as categorias do acervo de que mais gosta (/api/interesses).
//Cada clique já salva (POST/DELETE da categoria); "Selecionar todas" e "Limpar" salvam tudo de uma vez (PUT).
export function MeusInteresses() {
  const [categorias, setCategorias] = useState<CategoriaMaterial[] | null>(null);
  const [selecionadas, setSelecionadas] = useState<Set<CategoriaMaterial>>(new Set());
  const [pendentes, setPendentes] = useState<Set<CategoriaMaterial>>(new Set());
  const [salvandoTudo, setSalvandoTudo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  useEffect(() => {
    let ativo = true;
    Promise.all([listarCategoriasDisponiveis(), listarMeusInteresses()])
      .then(([disponiveis, meus]) => {
        if (!ativo) return;
        setCategorias(disponiveis);
        setSelecionadas(new Set(meus.categorias));
      })
      .catch((err) => ativo && setErro(mensagemDe(err, 'Não foi possível carregar seus interesses.')));
    return () => {
      ativo = false;
    };
  }, []);

  //A resposta do back-end é sempre a lista completa e atualizada
  const aplicar = (resposta: Interesses) => setSelecionadas(new Set(resposta.categorias));

  async function alternar(categoria: CategoriaMaterial) {
    if (pendentes.has(categoria) || salvandoTudo) return;
    const marcada = selecionadas.has(categoria);
    setErro(null);
    setAviso(null);
    setPendentes((atual) => new Set(atual).add(categoria));
    try {
      aplicar(marcada ? await removerInteresse(categoria) : await adicionarInteresse(categoria));
      setAviso(`${rotulo(categoria)} ${marcada ? 'removida dos' : 'adicionada aos'} seus interesses.`);
    } catch (err) {
      setErro(mensagemDe(err, 'Não foi possível atualizar seus interesses.'));
      //Recarrega para a tela voltar a refletir o que está salvo
      listarMeusInteresses().then(aplicar).catch(() => undefined);
    } finally {
      setPendentes((atual) => {
        const proximo = new Set(atual);
        proximo.delete(categoria);
        return proximo;
      });
    }
  }

  async function salvarTodas(lista: CategoriaMaterial[], mensagem: string) {
    setErro(null);
    setAviso(null);
    setSalvandoTudo(true);
    try {
      aplicar(await salvarInteresses(lista));
      setAviso(mensagem);
    } catch (err) {
      setErro(mensagemDe(err, 'Não foi possível salvar seus interesses.'));
    } finally {
      setSalvandoTudo(false);
    }
  }

  const total = categorias?.length ?? 0;
  const ocupado = salvandoTudo || pendentes.size > 0;

  return (
    <div className="inicio">
      <TopoUsuario />

      <main className="acervo">
        <div className="acervo__titulo">
          <div>
            <h1>Meus Interesses</h1>
            <p>Escolha as categorias de que você mais gosta para receber recomendações de leitura personalizadas.</p>
          </div>
          <Link to="/acervo" className="botao botao--verde">📖 Explorar o acervo</Link>
        </div>

        {erro && <div className="alerta alerta--erro" role="alert">{erro}</div>}
        {!categorias && !erro && <p className="vazio">Carregando categorias...</p>}

        {categorias && (
          <section className="cartao interesses">
            <div className="interesses__cabecalho">
              <p className="interesses__contagem">
                <strong>{selecionadas.size}</strong> de {total} {total === 1 ? 'categoria selecionada' : 'categorias selecionadas'}
              </p>
              <div className="interesses__acoes">
                <button type="button" className="botao botao--secundario botao--pequeno" disabled={ocupado || selecionadas.size === total}
                  onClick={() => salvarTodas(categorias, 'Todas as categorias foram adicionadas aos seus interesses.')}>
                  Selecionar todas
                </button>
                <button type="button" className="botao botao--secundario botao--pequeno" disabled={ocupado || selecionadas.size === 0}
                  onClick={() => salvarTodas([], 'Seus interesses foram limpos.')}>
                  Limpar seleção
                </button>
              </div>
            </div>

            <ul className="interesses__grade">
              {categorias.map((categoria) => {
                const marcada = selecionadas.has(categoria);
                const info = CATEGORIAS.find((c) => c.valor === categoria);
                return (
                  <li key={categoria}>
                    <button
                      type="button"
                      className={`interesse ${marcada ? 'interesse--marcado' : ''}`}
                      aria-pressed={marcada}
                      disabled={pendentes.has(categoria) || salvandoTudo}
                      onClick={() => alternar(categoria)}
                    >
                      <span className="interesse__icone" aria-hidden="true">{info?.icone ?? '📚'}</span>
                      <span className="interesse__texto">
                        <strong>{rotulo(categoria)}</strong>
                        <small>{DESCRICOES[categoria] ?? ''}</small>
                      </span>
                      <span className="interesse__check" aria-hidden="true">{marcada ? '✓' : '+'}</span>
                    </button>
                    {marcada && (
                      <Link className="interesse__acervo" to={`/acervo?categoria=${categoria}`}>Ver no acervo →</Link>
                    )}
                  </li>
                );
              })}
            </ul>

            <small className="dica" role="status">{aviso ?? 'Cada escolha é salva automaticamente.'}</small>
          </section>
        )}
      </main>
    </div>
  );
}

const rotulo = (categoria: CategoriaMaterial) => CATEGORIAS.find((c) => c.valor === categoria)?.rotulo ?? categoria;
