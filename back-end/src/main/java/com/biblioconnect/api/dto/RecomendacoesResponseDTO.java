package com.biblioconnect.api.dto;

import com.biblioconnect.api.domain.enums.CategoriaMaterial;

import java.util.List;

public record RecomendacoesResponseDTO(
        boolean baseadoEmInteresses,
        String motivo,
        List<CategoriaMaterial> categoriasBase,
        List<MaterialResponseDTO> materiais
) {}