CREATE TABLE usuario_interesses (
    id SERIAL PRIMARY KEY,
    usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    categoria VARCHAR(50) NOT NULL,
    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_usuario_interesse_categoria UNIQUE (usuario_id, categoria)
);

CREATE INDEX idx_usuario_interesses_usuario ON usuario_interesses(usuario_id);