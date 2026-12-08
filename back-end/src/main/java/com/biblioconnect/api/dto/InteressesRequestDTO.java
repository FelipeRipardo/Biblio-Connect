package com.biblioconnect.api.dto;

import com.biblioconnect.api.domain.enums.CategoriaMaterial;
import jakarta.validation.constraints.NotNull;

import java.util.Set;

public record InteressesRequestDTO(
        @NotNull(message = "A lista de categorias não pode ser nula.")
        Set<CategoriaMaterial> categorias
) {}