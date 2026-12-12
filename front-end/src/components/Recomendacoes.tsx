import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError } from '../api/http';
import { listarRecomendacoes } from '../api/recomendacoes';
import { useFavoritos } from '../hooks/useFavoritos';
import { CartaoMaterial } from '../pages/acervo/Acervo';
import type { CategoriaMaterial, RecomendacoesResponse } from '../types/api';
import { CATEGORIAS, rotuloCategoria } from '../utils/acervo';

const iconeCategoria = (categoria: CategoriaMaterial) => CATEGORIAS.find((c) => c.valor === categoria)?.icone ?? '📚';

//GET /api/recomendacoes do usuário logado
export function useRecomendacoes(limite?: number) {
  const [dados, setDados] = useState<RecomendacoesResponse | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let ativo = true;
    setErro(null);
    listarRecomendacoes(limite)
      .then((resposta) => ativo && setDados(resposta))
      .catch((err) => ativo && setErro(err instanceof ApiError ? err.message : 'Não foi possível carregar as recomendações.'));
    return () => {
      ativo = false;
    };
  }, [limite]);

  return { dados, erro };
}

interface SecaoRecomendacoesProps {
  limite?: number;
  compacta?: boolean; //Versão resumida para os painéis, com link para a tela completa
}

//Recomendações personalizadas: por interesses (baseadoEmInteresses) ou, sem eles, as novidades do acervo.
//A escolha dos interesses (/api/interesses) fica na tela Meus Interesses, que não faz parte deste componente.
export function SecaoRecomendacoes({ limite, compacta }: SecaoRecomendacoesProps) {
  const { dados, erro } = useRecomendacoes(limite);
  const favoritos = useFavoritos();

  const semInteresses = !!dados && dados.categoriasBase.length === 0;

  return (
    <section className={`cartao recomendacoes ${compacta ? 'recomendacoes--compacta' : ''}`}>
      <div className="recomendacoes__cabecalho">
        <div>
          <h2 className="cartao__titulo">✨ Recomendados para você</h2>
          {dados && !semInteresses && <p className="recomendacoes__motivo">{dados.motivo}</p>}
        </div>
      </div>

      {dados && dados.categoriasBase.length > 0 && (
        <div className="etiquetas" aria-label="Seus interesses">
          {dados.categoriasBase.map((c) => (
            <span key={c} className="etiqueta etiqueta--azul">{iconeCategoria(c)} {rotuloCategoria(c)}</span>
          ))}
        </div>
      )}

      {erro && <div className="alerta alerta--erro" role="alert">{erro}</div>}
      {favoritos.erro && <div className="alerta alerta--erro" role="alert">{favoritos.erro}</div>}
      {!dados && !erro && <p className="vazio">Carregando recomendações...</p>}

      {/* Usuário ainda não escolheu interesses: o back-end envia a mensagem convidando a configurar as preferências */}
      {dados && semInteresses && (
        <div className="recomendacoes__convite" role="note">
          <div>
            <strong>Personalize suas recomendações</strong>
            <span>{dados.motivo}</span>
          </div>
        </div>
      )}

      {dados && dados.materiais.length === 0 && (
        <p className="vazio">Ainda não há materiais no acervo para recomendar.</p>
      )}

      {dados && dados.materiais.length > 0 && (
        <>
          {!dados.baseadoEmInteresses && <p className="acervo__contagem">Novidades do acervo</p>}
          <div className="acervo__grade">
            {dados.materiais.map((material) => (
              <CartaoMaterial
                key={material.id}
                material={material}
                favorito={favoritos.ehFavorito(material.id)}
                favoritando={favoritos.pendente(material.id)}
                onFavoritar={() => favoritos.alternar(material.id)}
              />
            ))}
          </div>
        </>
      )}

      {compacta && dados && dados.materiais.length > 0 && (
        <div className="faixa__acoes">
          <Link to="/recomendacoes" className="botao botao--secundario botao--pequeno">Ver todas as recomendações</Link>
        </div>
      )}
    </section>
  );
}
