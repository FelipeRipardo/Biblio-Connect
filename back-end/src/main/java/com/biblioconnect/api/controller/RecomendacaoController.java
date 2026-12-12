package com.biblioconnect.api.controller;

import com.biblioconnect.api.domain.Usuario;
import com.biblioconnect.api.dto.RecomendacoesResponseDTO;
import com.biblioconnect.api.service.RecomendacaoService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/recomendacoes")
@CrossOrigin(origins = "*")
@RequiredArgsConstructor
public class RecomendacaoController {

    private final RecomendacaoService recomendacaoService;

    @GetMapping
    public ResponseEntity<RecomendacoesResponseDTO> listarRecomendacoes(
            @AuthenticationPrincipal Usuario usuarioLogado,
            @RequestParam(defaultValue = "10") int limite) {
        return ResponseEntity.ok(recomendacaoService.recomendarParaUsuario(usuarioLogado, limite));
    }
}