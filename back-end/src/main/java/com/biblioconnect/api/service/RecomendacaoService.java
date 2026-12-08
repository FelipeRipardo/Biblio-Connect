package com.biblioconnect.api.service;

import com.biblioconnect.api.domain.HistoricoAcesso;
import com.biblioconnect.api.domain.Material;
import com.biblioconnect.api.domain.Usuario;
import com.biblioconnect.api.domain.UsuarioInteresse;
import com.biblioconnect.api.domain.enums.CategoriaMaterial;
import com.biblioconnect.api.dto.MaterialResponseDTO;
import com.biblioconnect.api.dto.RecomendacoesResponseDTO;
import com.biblioconnect.api.repository.HistoricoAcessoRepository;
import com.biblioconnect.api.repository.MaterialRepository;
import com.biblioconnect.api.repository.UsuarioInteresseRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class RecomendacaoService {

    private final UsuarioInteresseRepository interesseRepository;
    private final MaterialRepository materialRepository;
    private final HistoricoAcessoRepository historicoRepository;

    @Transactional(readOnly = true)
    public RecomendacoesResponseDTO recomendarParaUsuario(Usuario usuarioLogado, int limite) {
        int limiteEfetivo = limite < 1 ? 10 : Math.min(limite, 50);

        List<CategoriaMaterial> categoriasInteresse = interesseRepository.findByUsuarioId(usuarioLogado.getId())
                .stream()
                .map(UsuarioInteresse::getCategoria)
                .sorted(Comparator.comparing(Enum::name))
                .toList();

        List<HistoricoAcesso> historico = historicoRepository.findByUsuarioIdOrderByAcessadoEmDesc(usuarioLogado.getId());

        Set<Integer> materiaisConcluidosIds = historico.stream()
                .filter(h -> h.getTotalPaginas() != null
                        && h.getTotalPaginas() > 0
                        && h.getPaginaAtual() != null
                        && h.getPaginaAtual() >= h.getTotalPaginas())
                .map(h -> h.getMaterial().getId())
                .collect(Collectors.toSet());

        Set<Integer> materiaisAcessadosIds = historico.stream()
                .map(h -> h.getMaterial().getId())
                .collect(Collectors.toSet());

        List<Material> acervoOrdenado = materialRepository.findAll(Sort.by(Sort.Direction.DESC, "id"));

        //Caso 1: Usuário possui interesses cadastrados
        if (!categoriasInteresse.isEmpty()) {
            Set<CategoriaMaterial> interessesSet = Set.copyOf(categoriasInteresse);

            List<Material> daCategoria = acervoOrdenado.stream()
                    .filter(m -> interessesSet.contains(m.getCategoria()))
                    .toList();

            if (!daCategoria.isEmpty()) {
                List<Material> naoConcluidos = daCategoria.stream()
                        .filter(m -> !materiaisConcluidosIds.contains(m.getId()))
                        .toList();

                List<Material> baseSelecao = naoConcluidos.isEmpty() ? daCategoria : naoConcluidos;

                //Prioriza materiais ainda não abertos pelo usuário; em seguida, os mais recentes
                List<MaterialResponseDTO> recomendados = baseSelecao.stream()
                        .sorted(Comparator
                                .comparing((Material m) -> materiaisAcessadosIds.contains(m.getId()))
                                .thenComparing(Material::getId, Comparator.reverseOrder()))
                        .limit(limiteEfetivo)
                        .map(MaterialResponseDTO::fromEntity)
                        .toList();

                return new RecomendacoesResponseDTO(
                        true,
                        "Recomendações personalizadas com base nas suas categorias de interesse.",
                        categoriasInteresse,
                        recomendados
                );
            }
        }

        //Caso 2: Fallback (usuário sem interesses ou nenhum material disponível nas categorias escolhidas)
        List<Material> fallbackNaoConcluidos = acervoOrdenado.stream()
                .filter(m -> !materiaisConcluidosIds.contains(m.getId()))
                .toList();

        List<Material> baseFallback = fallbackNaoConcluidos.isEmpty() ? acervoOrdenado : fallbackNaoConcluidos;

        List<MaterialResponseDTO> sugestoesRecentes = baseFallback.stream()
                .limit(limiteEfetivo)
                .map(MaterialResponseDTO::fromEntity)
                .toList();

        String motivoFallback = categoriasInteresse.isEmpty()
                ? "Sugestões recentes do acervo. Cadastre seus interesses para receber recomendações personalizadas."
                : "Ainda não há materiais disponíveis nas suas categorias de interesse. Exibindo sugestões recentes do acervo.";

        return new RecomendacoesResponseDTO(
                false,
                motivoFallback,
                categoriasInteresse,
                sugestoesRecentes
        );
    }
}