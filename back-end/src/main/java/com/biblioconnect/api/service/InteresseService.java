package com.biblioconnect.api.service;

import com.biblioconnect.api.domain.Usuario;
import com.biblioconnect.api.domain.UsuarioInteresse;
import com.biblioconnect.api.domain.enums.CategoriaMaterial;
import com.biblioconnect.api.dto.InteressesRequestDTO;
import com.biblioconnect.api.dto.InteressesResponseDTO;
import com.biblioconnect.api.repository.UsuarioInteresseRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class InteresseService {

    private final UsuarioInteresseRepository interesseRepository;

    @Transactional(readOnly = true)
    public InteressesResponseDTO listarMeusInteresses(Usuario usuarioLogado) {
        List<CategoriaMaterial> categorias = interesseRepository.findByUsuarioId(usuarioLogado.getId())
                .stream()
                .map(UsuarioInteresse::getCategoria)
                .sorted(Comparator.comparing(Enum::name))
                .toList();

        return new InteressesResponseDTO(usuarioLogado.getId(), categorias);
    }

    @Transactional
    public InteressesResponseDTO sincronizarInteresses(Usuario usuarioLogado, InteressesRequestDTO dto) {
        Set<CategoriaMaterial> novasCategorias = dto.categorias().stream()
                .filter(c -> c != null)
                .collect(Collectors.toSet());

        List<UsuarioInteresse> atuais = interesseRepository.findByUsuarioId(usuarioLogado.getId());

        //Remove categorias que não estão mais na seleção enviada
        List<UsuarioInteresse> paraRemover = atuais.stream()
                .filter(i -> !novasCategorias.contains(i.getCategoria()))
                .toList();
        if (!paraRemover.isEmpty()) {
            interesseRepository.deleteAll(paraRemover);
        }

        //Insere apenas categorias que ainda não existiam para o usuário
        Set<CategoriaMaterial> categoriasExistentes = atuais.stream()
                .map(UsuarioInteresse::getCategoria)
                .collect(Collectors.toSet());

        List<UsuarioInteresse> paraInserir = novasCategorias.stream()
                .filter(c -> !categoriasExistentes.contains(c))
                .map(categoria -> {
                    UsuarioInteresse interesse = new UsuarioInteresse();
                    interesse.setUsuario(usuarioLogado);
                    interesse.setCategoria(categoria);
                    return interesse;
                })
                .toList();

        if (!paraInserir.isEmpty()) {
            interesseRepository.saveAll(paraInserir);
        }

        List<CategoriaMaterial> resultadoOrdenado = novasCategorias.stream()
                .sorted(Comparator.comparing(Enum::name))
                .toList();

        return new InteressesResponseDTO(usuarioLogado.getId(), resultadoOrdenado);
    }

    @Transactional
    public InteressesResponseDTO adicionarInteresse(Usuario usuarioLogado, CategoriaMaterial categoria) {
        if (interesseRepository.existsByUsuarioIdAndCategoria(usuarioLogado.getId(), categoria)) {
            throw new IllegalArgumentException("A categoria " + categoria + " já está nos seus interesses.");
        }

        UsuarioInteresse interesse = new UsuarioInteresse();
        interesse.setUsuario(usuarioLogado);
        interesse.setCategoria(categoria);
        interesseRepository.save(interesse);

        return listarMeusInteresses(usuarioLogado);
    }

    @Transactional
    public InteressesResponseDTO removerInteresse(Usuario usuarioLogado, CategoriaMaterial categoria) {
        UsuarioInteresse interesse = interesseRepository
                .findByUsuarioIdAndCategoria(usuarioLogado.getId(), categoria)
                .orElseThrow(() -> new IllegalArgumentException("A categoria " + categoria + " não está nos seus interesses."));

        interesseRepository.delete(interesse);
        return listarMeusInteresses(usuarioLogado);
    }
}