# Pórtico 3D — Análise Estrutural de Pórticos Espaciais

Aplicação web (React + TypeScript + Vite) para análise linear elástica de pórticos espaciais 3D
pelo **Método da Rigidez Direta**.

## Link de acesso
https://athy2003.github.io/resit-ncia-estrutural-1-2026/

## Como rodar

```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # verificação de tipos + build de produção
npm run test:solver  # verifica o solver contra soluções analíticas
```

## Estrutura de pastas

```
src/
├── types/model.ts              Tipos do modelo e dos resultados (SI interno: N, m, Pa)
├── solver/                     Motor de cálculo (TypeScript puro, sem dependências)
│   ├── linalg.ts               Eliminação de Gauss com pivotamento, inversa
│   ├── sectionProps.ts         A, Iy, Iz, J, áreas de cisalhamento, módulos resistentes, contornos
│   ├── element.ts              Eixos locais, k local 12×12 (EB/Timoshenko), transformação,
│   │                           esforços de engastamento perfeito, condensação estática (rótulas)
│   └── solver.ts               Montagem, contorno, solução, reações, esforços e deformada
├── data/                       Biblioteca de perfis/materiais e modelo de exemplo
├── store/                      Estado global (Zustand) + hook de análise memoizada
├── utils/                      Unidades, formatação pt-BR, escala de cores
└── components/
    ├── layout/TopBar.tsx       Modos, vistas de câmera, ferramentas, unidades
    ├── left/                   Seções e materiais · Estrutura (nós/apoios) · Carregamentos
    ├── viewport/               Cena 3D (perfis extrudados, deformada, mapa de tensões, apoios, cargas)
    ├── right/RightPanel.tsx    Resumo da análise, controles de visualização, inspetor da barra
    └── bottom/                 Diagramas N, Vy, Vz, T, My, Mz · Reações · Deslocamentos nodais
scripts/verificar-solver.ts     Testes de verificação (balanço, biapoiada, bi-engastada, rótula, pilar, equilíbrio)
```

## Convenções

- Eixo global **Z vertical** (para cima). 6 GL por nó: uₓ, uᵧ, u_z, rₓ, rᵧ, r_z.
- Eixo local x: do nó inicial ao final. Para barras não verticais, y local aponta "para cima" e
  z local é horizontal; para barras verticais, y local = X global. O ângulo β gira a seção em torno de x.
- A altura do perfil (d, h) fica alinhada a y local → **I_z é a inércia de maior rigidez**.
- Força axial positiva = tração.
- Tensão de von Mises: estimativa conservadora σ = |N|/A + |M_z|/W_z + |M_y|/W_y,
  τ = |V_y|/A_sy + |V_z|/A_sz + |T|/W_t, σ_vm = √(σ² + 3τ²).
- Verificações: utilização σ_vm / f_y ≤ 1 e flecha relativa ≤ L/250.
