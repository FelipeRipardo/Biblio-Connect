package com.biblioconnect.api.dto;

import com.biblioconnect.api.domain.enums.CategoriaMaterial;

import java.util.List;

public record InteressesResponseDTO(
        Integer usuarioId,
        List<CategoriaMaterial> categorias
) {}