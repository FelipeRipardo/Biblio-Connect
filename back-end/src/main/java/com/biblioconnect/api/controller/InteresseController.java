package com.biblioconnect.api.controller;

import com.biblioconnect.api.domain.Usuario;
import com.biblioconnect.api.domain.enums.CategoriaMaterial;
import com.biblioconnect.api.dto.InteressesRequestDTO;
import com.biblioconnect.api.dto.InteressesResponseDTO;
import com.biblioconnect.api.service.InteresseService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Arrays;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/interesses")
@CrossOrigin(origins = "*")
@RequiredArgsConstructor
public class InteresseController {

    private final InteresseService interesseService;

    @GetMapping("/categorias")
    public ResponseEntity<List<CategoriaMaterial>> listarCategoriasDisponiveis() {
        return ResponseEntity.ok(Arrays.asList(CategoriaMaterial.values()));
    }

    @GetMapping
    public ResponseEntity<InteressesResponseDTO> listarMeusInteresses(
            @AuthenticationPrincipal Usuario usuarioLogado) {
        return ResponseEntity.ok(interesseService.listarMeusInteresses(usuarioLogado));
    }

    @PutMapping
    public ResponseEntity<InteressesResponseDTO> sincronizarInteresses(
            @AuthenticationPrincipal Usuario usuarioLogado,
            @RequestBody @Valid InteressesRequestDTO dto) {
        return ResponseEntity.ok(interesseService.sincronizarInteresses(usuarioLogado, dto));
    }

    @PostMapping("/{categoria}")
    public ResponseEntity<?> adicionarInteresse(
            @AuthenticationPrincipal Usuario usuarioLogado,
            @PathVariable CategoriaMaterial categoria) {
        try {
            return ResponseEntity.status(HttpStatus.CREATED)
                    .body(interesseService.adicionarInteresse(usuarioLogado, categoria));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("erro", e.getMessage()));
        }
    }

    @DeleteMapping("/{categoria}")
    public ResponseEntity<?> removerInteresse(
            @AuthenticationPrincipal Usuario usuarioLogado,
            @PathVariable CategoriaMaterial categoria) {
        try {
            return ResponseEntity.ok(interesseService.removerInteresse(usuarioLogado, categoria));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("erro", e.getMessage()));
        }
    }
}