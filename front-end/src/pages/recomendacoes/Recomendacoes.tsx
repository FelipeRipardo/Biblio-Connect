import { Link } from 'react-router-dom';
import { SecaoRecomendacoes } from '../../components/Recomendacoes';
import { TopoUsuario } from '../../components/TopoUsuario';

//Recomendações personalizadas do usuário logado (GET /api/recomendacoes)
export function Recomendacoes() {
  return (
    <div className="inicio">
      <TopoUsuario />

      <main className="acervo">
        <div className="acervo__titulo">
          <div>
            <h1>Recomendações</h1>
            <p>Sugestões de leitura a partir das categorias que você escolheu</p>
          </div>
          <Link to="/acervo" className="botao botao--verde">📖 Explorar o acervo</Link>
        </div>

        <SecaoRecomendacoes limite={20} />
      </main>
    </div>
  );
}
