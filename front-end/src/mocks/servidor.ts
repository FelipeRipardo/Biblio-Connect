import { encerrarSessao, obterSessao, salvarSessao } from '../api/sessao';
import type { CategoriaMaterial, Favorito, HistoricoLeitura, Material, Perfil } from '../types/api';
import { senhaForte, REGRA_SENHA } from '../utils/senha';
import { USUARIOS_MOCK, bancoInicial, diasAtrasIso, type BancoMock, type FavoritoMock, type HistoricoMock } from './dados';

//Modo de visualização: substitui o fetch de /api/* por respostas fictícias, para ver as telas sem back-end e sem login.
//Só existe em desenvolvimento (import.meta.env.DEV) e só fica ativo depois de abrir /preview.

const CHAVE_ATIVO = 'biblioconnect.preview';
const CHAVE_BANCO = 'biblioconnect.preview.banco';

let fetchOriginal: typeof window.fetch | null = null;

export const previewAtivo = () => import.meta.env.DEV && sessionStorage.getItem(CHAVE_ATIVO) === '1';

//Chamado no main.tsx: mantém o modo ativo depois de recarregar a página
export function instalarPreviewSeAtivo() {
  if (previewAtivo()) instalar();
}

//Liga as respostas fictícias sem criar sessão (ex.: para testar a tela de login)
export function ativarMocks() {
  if (!import.meta.env.DEV) return;
  sessionStorage.setItem(CHAVE_ATIVO, '1');
  instalar();
}

//Entra como o usuário fictício do perfil (sessão com token falso)
export function entrarComoMock(perfil: Perfil) {
  if (!import.meta.env.DEV) return;
  ativarMocks();
  salvarSessao(respostaLogin(perfil), false);
}

export function sairDoPreview() {
  sessionStorage.removeItem(CHAVE_ATIVO);
  sessionStorage.removeItem(CHAVE_BANCO);
  encerrarSessao();
  if (fetchOriginal) window.fetch = fetchOriginal;
  fetchOriginal = null;
}

export function reiniciarDadosMock() {
  sessionStorage.removeItem(CHAVE_BANCO);
}

function instalar() {
  if (fetchOriginal) return;
  const original = window.fetch.bind(window);
  fetchOriginal = original;
  window.fetch = async (entrada, init) => {
    const url = new URL(typeof entrada === 'string' ? entrada : entrada instanceof URL ? entrada.href : entrada.url, location.origin);
    if (!url.pathname.startsWith('/api/')) return original(entrada, init);

    await new Promise((r) => setTimeout(r, 250)); //Simula a latência da rede
    const metodo = (init?.method ?? 'GET').toUpperCase();
    const corpo = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
    const [status, dados] = responder(metodo, url.pathname.slice('/api'.length), url.searchParams, corpo);
    return new Response(JSON.stringify(dados), { status, headers: { 'Content-Type': 'application/json' } });
  };
}

function carregarBanco(): BancoMock {
  try {
    const salvo = sessionStorage.getItem(CHAVE_BANCO);
    //Bancos salvos por versões anteriores do preview ganham os campos novos com os valores iniciais
    if (salvo) return { ...bancoInicial(), ...(JSON.parse(salvo) as Partial<BancoMock>) };
  } catch {
    //Banco corrompido: recomeça com os dados iniciais
  }
  return bancoInicial();
}

function respostaLogin(perfil: Perfil) {
  return { mensagem: 'Login realizado (modo de visualização).', token: 'token-preview', tipo: 'Bearer' as const, perfil, ...USUARIOS_MOCK[perfil] };
}

type Resposta = [number, unknown];
const erro = (status: number, mensagem: string): Resposta => [status, { erro: mensagem }];
const contem = (valor: string | null | undefined, termo: string) => (valor ?? '').toLowerCase().includes(termo.toLowerCase());
const agora = () => diasAtrasIso(0);

//Rotas simuladas, com as mesmas mensagens dos controllers/services do back-end
function responder(metodo: string, caminho: string, params: URLSearchParams, corpo: any): Resposta {
  const banco = carregarBanco();
  const resposta = rotear(banco, metodo, caminho, params, corpo);
  if (metodo !== 'GET') sessionStorage.setItem(CHAVE_BANCO, JSON.stringify(banco));
  return resposta;
}

function rotear(banco: BancoMock, metodo: string, caminho: string, params: URLSearchParams, corpo: any): Resposta {
  const [, recurso, idTexto] = caminho.split('/');
  const id = idTexto ? Number(idTexto) : null;

  if (caminho === '/auth/login' && metodo === 'POST') {
    return [200, respostaLogin(corpo.perfil as Perfil)];
  }

  //Recuperação de senha: qualquer e-mail ou matrícula é aceito; o token fictício vem na resposta, como no back-end
  if (caminho === '/auth/esqueci-senha' && metodo === 'POST') {
    const identificador = String(corpo.identificador ?? '');
    const email = identificador.includes('@') ? identificador : USUARIOS_MOCK.ALUNO.email;
    const validoAte = new Date(Date.now() + 30 * 60_000).toISOString().slice(0, 19);
    return [200, { mensagem: 'Instruções enviadas para o e-mail cadastrado.', emailDestino: email, tokenGeradoParaTeste: 'token-preview-123', validoAte }];
  }
  if (caminho === '/auth/redefinir-senha' && metodo === 'POST') {
    if (corpo.token !== 'token-preview-123') return erro(400, 'Token de recuperação inválido ou expirado.');
    const problema = validarNovaSenha(corpo);
    if (problema) return erro(400, problema);
    return [200, { mensagem: 'Senha redefinida com sucesso! Faça login com a nova senha.' }];
  }
  //No preview a senha atual de todos os usuários é "Senha@123"
  if (caminho === '/auth/alterar-senha' && metodo === 'POST') {
    if (corpo.senhaAtual !== 'Senha@123') return erro(400, 'A senha atual está incorreta.');
    if (corpo.novaSenha === corpo.senhaAtual) return erro(400, 'A nova senha deve ser diferente da senha atual.');
    const problema = validarNovaSenha(corpo);
    if (problema) return erro(400, problema);
    return [200, { mensagem: 'Senha alterada com sucesso!' }];
  }

  const usuarioId = obterSessao()?.id;
  const materialPorId = (materialId: number) => banco.materiais.find((m) => m.id === materialId);

  //Mesma regra do RecomendacaoService: prioriza materiais não concluídos e, entre eles, os ainda não abertos
  if (caminho === '/recomendacoes' && metodo === 'GET') {
    if (!usuarioId) return erro(401, 'Sua sessão não é válida. Faça login novamente.');
    const pedido = Number(params.get('limite') ?? 10);
    const limite = !Number.isFinite(pedido) || pedido < 1 ? 10 : Math.min(Math.trunc(pedido), 50);
    const categoriasBase = banco.interesses.filter((i) => i.usuarioId === usuarioId).map((i) => i.categoria).sort();
    const historico = banco.historico.filter((h) => h.usuarioId === usuarioId);
    const concluidos = new Set(historico.filter((h) => h.totalPaginas && h.paginaAtual >= h.totalPaginas).map((h) => h.materialId));
    const acessados = new Set(historico.map((h) => h.materialId));
    const acervo = [...banco.materiais].sort((a, b) => b.id - a.id); //Mais recentes primeiro
    const semConcluidos = (lista: Material[]) => {
      const filtrada = lista.filter((m) => !concluidos.has(m.id));
      return filtrada.length > 0 ? filtrada : lista;
    };

    const daCategoria = acervo.filter((m) => categoriasBase.includes(m.categoria));
    if (daCategoria.length > 0) {
      const materiais = semConcluidos(daCategoria)
        .sort((a, b) => Number(acessados.has(a.id)) - Number(acessados.has(b.id)) || b.id - a.id)
        .slice(0, limite);
      return [200, { baseadoEmInteresses: true, motivo: 'Recomendações personalizadas com base nas suas categorias de interesse.', categoriasBase, materiais }];
    }
    const motivo = categoriasBase.length === 0
      ? 'Sugestões recentes do acervo. Cadastre seus interesses para receber recomendações personalizadas.'
      : 'Ainda não há materiais disponíveis nas suas categorias de interesse. Exibindo sugestões recentes do acervo.';
    return [200, { baseadoEmInteresses: false, motivo, categoriasBase, materiais: semConcluidos(acervo).slice(0, limite) }];
  }

  //FavoritoController: POST /favoritos/{materialId}, GET /favoritos, DELETE /favoritos/{materialId}
  if (recurso === 'favoritos') {
    if (!usuarioId) return erro(401, 'Sua sessão não é válida. Faça login novamente.');
    const comMaterial = (f: FavoritoMock): Favorito | null => {
      const material = materialPorId(f.materialId);
      return material ? { id: f.id, usuarioId: f.usuarioId, material, favoritadoEm: f.favoritadoEm } : null;
    };
    if (metodo === 'GET' && id === null) {
      const lista = banco.favoritos
        .filter((f) => f.usuarioId === usuarioId)
        .sort((a, b) => b.favoritadoEm.localeCompare(a.favoritadoEm))
        .map(comMaterial)
        .filter(Boolean);
      return [200, lista];
    }
    if (metodo === 'POST' && id !== null) {
      if (banco.favoritos.some((f) => f.usuarioId === usuarioId && f.materialId === id)) return erro(400, 'Este material já está na sua lista de favoritos.');
      if (!materialPorId(id)) return erro(400, `Material educacional não encontrado com o ID: ${id}`);
      const novo: FavoritoMock = { id: banco.proximoId++, usuarioId, materialId: id, favoritadoEm: agora() };
      banco.favoritos.push(novo);
      return [201, comMaterial(novo)];
    }
    if (metodo === 'DELETE' && id !== null) {
      const indice = banco.favoritos.findIndex((f) => f.usuarioId === usuarioId && f.materialId === id);
      if (indice < 0) return erro(404, 'Este material não consta nos seus favoritos.');
      banco.favoritos.splice(indice, 1);
      return [200, { mensagem: 'Material removido dos favoritos com sucesso.' }];
    }
  }

  //HistoricoAcessoController: um registro por usuário e material, identificado pelo materialId
  if (recurso === 'historico') {
    if (!usuarioId) return erro(401, 'Sua sessão não é válida. Faça login novamente.');
    const usuario = Object.values(USUARIOS_MOCK).find((u) => u.id === usuarioId);
    const resposta = (h: HistoricoMock): HistoricoLeitura | null => {
      const material = materialPorId(h.materialId);
      if (!material) return null;
      const bruto = h.totalPaginas ? (h.paginaAtual / h.totalPaginas) * 100 : 0;
      return {
        id: h.id,
        usuarioId: h.usuarioId,
        nomeUsuario: usuario?.nome ?? '',
        material,
        paginaAtual: h.paginaAtual,
        totalPaginas: h.totalPaginas,
        percentualConcluido: Math.min(100, Math.round(bruto * 10) / 10),
        acessadoEm: h.acessadoEm,
      };
    };
    const registro = () => banco.historico.find((h) => h.usuarioId === usuarioId && h.materialId === id);

    if (metodo === 'GET' && id === null) {
      const lista = banco.historico
        .filter((h) => h.usuarioId === usuarioId)
        .sort((a, b) => b.acessadoEm.localeCompare(a.acessadoEm))
        .map(resposta)
        .filter(Boolean);
      return [200, lista];
    }
    if (metodo === 'GET') {
      const h = registro();
      return h ? [200, resposta(h)] : erro(404, 'Nenhum progresso de leitura encontrado para este material.');
    }
    //POST registra o acesso (cria com página 1 se não existir); PUT grava o progresso. Campos nulos são ignorados.
    if ((metodo === 'POST' || metodo === 'PUT') && id !== null) {
      if (!materialPorId(id)) return erro(400, `Material educacional não encontrado com o ID: ${id}`);
      const pagina = corpo?.paginaAtual ?? null;
      const total = corpo?.totalPaginas ?? null;
      if (pagina !== null && (!Number.isInteger(pagina) || pagina < 1)) return erro(400, 'Dados inválidos. A página atual deve ser no mínimo 1.');
      if (total !== null && (!Number.isInteger(total) || total < 1)) return erro(400, 'Dados inválidos. O total de páginas deve ser no mínimo 1.');
      let h = registro();
      if (!h) {
        h = { id: banco.proximoId++, usuarioId, materialId: id, paginaAtual: 1, totalPaginas: null, acessadoEm: agora() };
        banco.historico.push(h);
      }
      if (total !== null) h.totalPaginas = total;
      if (pagina !== null) h.paginaAtual = h.totalPaginas !== null ? Math.min(pagina, h.totalPaginas) : pagina;
      h.acessadoEm = agora();
      return [metodo === 'POST' ? 201 : 200, resposta(h)];
    }
    if (metodo === 'DELETE' && id !== null) {
      const indice = banco.historico.findIndex((h) => h.usuarioId === usuarioId && h.materialId === id);
      if (indice < 0) return erro(404, 'Este material não consta no seu histórico de leitura.');
      banco.historico.splice(indice, 1);
      return [200, { mensagem: 'Material removido do histórico de leitura com sucesso.' }];
    }
  }

  if (recurso === 'materiais') {
    const indice = id !== null ? banco.materiais.findIndex((m) => m.id === id) : -1;
    const naoEncontrado = erro(404, `Material educacional não encontrado com o ID: ${id}`);
    const isbnRepetido = (isbn: string | undefined, ignorar?: number) =>
      !!isbn && banco.materiais.some((m) => m.isbn === isbn && m.id !== ignorar);

    if (metodo === 'GET' && id === null) {
      const termo = params.get('termo') ?? '';
      const categoria = params.get('categoria') as CategoriaMaterial | null;
      const serie = params.get('serie') ?? '';
      const disciplina = params.get('disciplina') ?? '';
      const lista = banco.materiais
        .filter((m) => !termo || contem(m.titulo, termo) || contem(m.autor, termo))
        .filter((m) => !categoria || m.categoria === categoria)
        .filter((m) => !serie || (m.serie ?? '').toLowerCase() === serie.toLowerCase())
        .filter((m) => !disciplina || contem(m.disciplina, disciplina))
        .sort((a, b) => a.titulo.localeCompare(b.titulo, 'pt-BR'));
      return [200, lista];
    }
    if (metodo === 'GET') return indice < 0 ? naoEncontrado : [200, banco.materiais[indice]];
    if (metodo === 'POST') {
      if (isbnRepetido(corpo.isbn)) return erro(400, 'Já existe um material cadastrado com este ISBN.');
      const novo: Material = { ...vazio(), ...corpo, id: banco.proximoId++, criadoEm: agora(), atualizadoEm: null };
      banco.materiais.push(novo);
      return [201, novo];
    }
    if (metodo === 'PUT') {
      if (indice < 0) return erro(400, `Material educacional não encontrado com o ID: ${id}`);
      if (isbnRepetido(corpo.isbn, id!)) return erro(400, 'Já existe outro material cadastrado com este ISBN.');
      const atual = banco.materiais[indice];
      banco.materiais[indice] = { ...vazio(), ...corpo, id: atual.id, criadoEm: atual.criadoEm, atualizadoEm: agora() };
      return [200, banco.materiais[indice]];
    }
    if (metodo === 'DELETE') {
      if (indice < 0) return naoEncontrado;
      banco.materiais.splice(indice, 1);
      banco.favoritos = banco.favoritos.filter((f) => f.materialId !== id);
      banco.historico = banco.historico.filter((h) => h.materialId !== id);
      return [200, { mensagem: 'Material removido do acervo com sucesso.' }];
    }
  }

  if (recurso === 'gestores') {
    if (metodo === 'GET') return [200, banco.gestores];
    if (metodo === 'POST') {
      if (emailEmUso(banco, corpo.email)) return erro(400, 'Este e-mail já está cadastrado.');
      const novo = { id: banco.proximoId++, nome: corpo.nome, email: corpo.email, perfil: 'GESTOR' as const };
      banco.gestores.push(novo);
      return [201, { mensagem: 'Servidor/Gestor provisionado pelo Administrador com sucesso!', ...novo }];
    }
  }

  //Alunos e professores: o suficiente para o Dashboard, as listas e os painéis funcionarem
  if (recurso === 'alunos' || recurso === 'professores') {
    const lista: { id: number; nome: string; email: string }[] = banco[recurso];
    const indice = id !== null ? lista.findIndex((u) => u.id === id) : -1;
    const rotulo = recurso === 'alunos' ? 'Aluno' : 'Professor';

    if (metodo === 'GET' && id === null) {
      const nome = params.get('nome') ?? '';
      return [200, lista.filter((u) => !nome || contem(u.nome, nome))];
    }
    if (indice < 0 && id !== null) return erro(404, `${rotulo} não encontrado.`);
    if (metodo === 'GET') return [200, lista[indice]];
    if (metodo === 'PUT') {
      lista[indice] = { ...lista[indice], ...corpo };
      return [200, lista[indice]];
    }
    if (metodo === 'DELETE') {
      lista.splice(indice, 1);
      return [200, { mensagem: `${rotulo} excluído com sucesso.` }];
    }
    if (metodo === 'POST') {
      if (emailEmUso(banco, corpo.email)) return erro(400, 'Este e-mail já está cadastrado.');
      const { senha: _, ...dados } = corpo;
      const novo = { ...dados, id: banco.proximoId++, perfil: recurso === 'alunos' ? 'ALUNO' : 'PROFESSOR' };
      lista.push(novo);
      return [201, { mensagem: `${rotulo} cadastrado com sucesso!`, id: novo.id, nome: novo.nome, email: novo.email, matricula: novo.matricula }];
    }
  }

  return erro(501, `Rota ${metodo} /api${caminho} não está disponível no modo de visualização.`);
}

function validarNovaSenha(corpo: { novaSenha?: string; confirmarNovaSenha?: string }): string | null {
  if (!corpo.novaSenha || !senhaForte(corpo.novaSenha)) return REGRA_SENHA;
  if (corpo.novaSenha !== corpo.confirmarNovaSenha) return 'A nova senha e a confirmação de senha não coincidem.';
  return null;
}

const vazio = (): Omit<Material, 'id' | 'criadoEm' | 'atualizadoEm' | 'titulo' | 'autor' | 'categoria' | 'tipoMaterial'> => ({
  ano: null,
  serie: null,
  disciplina: null,
  descricao: null,
  isbn: null,
  editora: null,
  urlArquivo: null,
  capaUrl: null,
  visibilidade: 'INTERNO',
});

const emailEmUso = (banco: BancoMock, email: string) =>
  [...banco.gestores, ...banco.alunos, ...banco.professores].some((u) => u.email.toLowerCase() === String(email).toLowerCase());
