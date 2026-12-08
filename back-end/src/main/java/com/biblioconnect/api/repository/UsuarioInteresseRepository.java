package com.biblioconnect.api.repository;

import com.biblioconnect.api.domain.UsuarioInteresse;
import com.biblioconnect.api.domain.enums.CategoriaMaterial;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface UsuarioInteresseRepository extends JpaRepository<UsuarioInteresse, Integer> {
    List<UsuarioInteresse> findByUsuarioId(Integer usuarioId);
    boolean existsByUsuarioIdAndCategoria(Integer usuarioId, CategoriaMaterial categoria);
    Optional<UsuarioInteresse> findByUsuarioIdAndCategoria(Integer usuarioId, CategoriaMaterial categoria);
}